import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, FlyerStatus, StoreSlug } from "@/types/database";

export type ManagedFlyerSummary = {
  id: string;
  store: StoreSlug;
  valid_from: string;
  valid_to: string;
  status: FlyerStatus;
  created_at: string;
  deals_count: number;
  is_expired: boolean;
};

export type DeleteOrArchiveResult =
  | { ok: true; action: "deleted" | "archived"; flyerId: string }
  | { ok: false; reason: "not_found" | "db_error" };

export type CleanupExpiredResult = {
  today: string;
  deletedCount: number;
  archivedCount: number;
  skippedArchivedCount: number;
  deletedIds: string[];
  archivedIds: string[];
};

/**
 * Returns today's date in Poland (Europe/Warsaw) formatted as YYYY-MM-DD.
 */
export function getWarsawTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Fetches all flyers ordered by valid_to DESC with deal counts and expiry flags.
 */
export async function listManagedFlyers(
  admin: SupabaseClient<Database>,
  todayIso: string = getWarsawTodayIso()
): Promise<ManagedFlyerSummary[]> {
  const { data: flyers, error: flyersError } = await admin
    .from("flyers")
    .select("id, store, valid_from, valid_to, status, created_at")
    .order("valid_to", { ascending: false })
    .order("created_at", { ascending: false });

  if (flyersError) {
    console.error("[flyers/lifecycle] Failed to list flyers:", flyersError);
    return [];
  }

  if (!flyers || flyers.length === 0) {
    return [];
  }

  const flyerIds = flyers.map((f) => f.id);
  const { data: deals, error: dealsError } = await admin
    .from("deals")
    .select("flyer_id")
    .in("flyer_id", flyerIds);

  if (dealsError) {
    console.error(
      "[flyers/lifecycle] Failed to count deals per flyer:",
      dealsError
    );
  }

  const countsByFlyer = new Map<string, number>();
  for (const deal of deals ?? []) {
    countsByFlyer.set(
      deal.flyer_id,
      (countsByFlyer.get(deal.flyer_id) ?? 0) + 1
    );
  }

  return flyers.map((flyer) => ({
    id: flyer.id,
    store: flyer.store,
    valid_from: flyer.valid_from,
    valid_to: flyer.valid_to,
    status: flyer.status,
    created_at: flyer.created_at,
    deals_count: countsByFlyer.get(flyer.id) ?? 0,
    is_expired: flyer.valid_to < todayIso,
  }));
}

async function flyerHasReferencedDeals(
  admin: SupabaseClient<Database>,
  flyerId: string
): Promise<boolean> {
  const { data: deals, error: dealsError } = await admin
    .from("deals")
    .select("id")
    .eq("flyer_id", flyerId);

  if (dealsError) {
    throw new Error(`Failed to inspect flyer deals: ${dealsError.message}`);
  }

  if (!deals || deals.length === 0) {
    return false;
  }

  const dealIds = deals.map((d) => d.id);
  const { data: refs, error: refsError } = await admin
    .from("shopping_items")
    .select("id")
    .in("deal_id", dealIds)
    .limit(1);

  if (refsError) {
    throw new Error(
      `Failed to inspect shopping_items references: ${refsError.message}`
    );
  }

  return (refs?.length ?? 0) > 0;
}

async function archiveFlyer(
  admin: SupabaseClient<Database>,
  flyerId: string
): Promise<boolean> {
  const { error } = await admin
    .from("flyers")
    .update({ status: "archived" })
    .eq("id", flyerId);

  if (error) {
    console.error("[flyers/lifecycle] Failed to archive flyer:", error);
    return false;
  }

  return true;
}

/**
 * Safely deletes a flyer (cascading child deals) if unreferenced by any user's
 * shopping_items. If deals are referenced (ON DELETE RESTRICT), archives the
 * flyer instead so existing shopping lists stay intact.
 */
export async function deleteOrArchiveFlyer(
  admin: SupabaseClient<Database>,
  flyerId: string
): Promise<DeleteOrArchiveResult> {
  const { data: existing, error: fetchError } = await admin
    .from("flyers")
    .select("id, status")
    .eq("id", flyerId)
    .maybeSingle();

  if (fetchError) {
    console.error("[flyers/lifecycle] Failed to fetch flyer:", fetchError);
    return { ok: false, reason: "db_error" };
  }

  if (!existing) {
    return { ok: false, reason: "not_found" };
  }

  let isReferenced = false;
  try {
    isReferenced = await flyerHasReferencedDeals(admin, flyerId);
  } catch (err) {
    console.error("[flyers/lifecycle] Reference check error:", err);
    return { ok: false, reason: "db_error" };
  }

  if (isReferenced) {
    const archived = await archiveFlyer(admin, flyerId);
    return archived
      ? { ok: true, action: "archived", flyerId }
      : { ok: false, reason: "db_error" };
  }

  const { error: deleteError } = await admin
    .from("flyers")
    .delete()
    .eq("id", flyerId);

  if (!deleteError) {
    return { ok: true, action: "deleted", flyerId };
  }

  // Handle race condition where a shopping_item linked a deal right before delete.
  if (deleteError.code === "23503") {
    const archived = await archiveFlyer(admin, flyerId);
    return archived
      ? { ok: true, action: "archived", flyerId }
      : { ok: false, reason: "db_error" };
  }

  console.error("[flyers/lifecycle] Failed to delete flyer:", deleteError);
  return { ok: false, reason: "db_error" };
}

/**
 * Deletes all expired flyers (valid_to < todayIso) that are not referenced by
 * shopping_items, and archives referenced expired flyers so user lists survive.
 */
export async function cleanupExpiredFlyers(
  admin: SupabaseClient<Database>,
  todayIso: string = getWarsawTodayIso()
): Promise<CleanupExpiredResult> {
  const { data: expiredFlyers, error: queryError } = await admin
    .from("flyers")
    .select("id, status")
    .lt("valid_to", todayIso);

  if (queryError) {
    throw new Error(`Failed to query expired flyers: ${queryError.message}`);
  }

  const deletedIds: string[] = [];
  const archivedIds: string[] = [];
  let skippedArchivedCount = 0;

  for (const flyer of expiredFlyers ?? []) {
    const isReferenced = await flyerHasReferencedDeals(admin, flyer.id);

    if (isReferenced) {
      if (flyer.status === "archived") {
        skippedArchivedCount += 1;
        continue;
      }

      const ok = await archiveFlyer(admin, flyer.id);
      if (ok) {
        archivedIds.push(flyer.id);
      }
      continue;
    }

    const { error: deleteError } = await admin
      .from("flyers")
      .delete()
      .eq("id", flyer.id);

    if (!deleteError) {
      deletedIds.push(flyer.id);
      continue;
    }

    if (deleteError.code === "23503") {
      if (flyer.status === "archived") {
        skippedArchivedCount += 1;
        continue;
      }
      const ok = await archiveFlyer(admin, flyer.id);
      if (ok) {
        archivedIds.push(flyer.id);
      }
      continue;
    }

    console.error(
      "[flyers/lifecycle] Failed to delete expired flyer:",
      flyer.id,
      deleteError
    );
  }

  return {
    today: todayIso,
    deletedCount: deletedIds.length,
    archivedCount: archivedIds.length,
    skippedArchivedCount,
    deletedIds,
    archivedIds,
  };
}
