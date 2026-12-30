import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { ShoppingShell } from "@/components/shopping/shopping-shell";
import { getDictionary } from "@/lib/i18n";
import { isValidUuid } from "@/lib/plan-validation";
import { loadUserPlansAndDeals } from "@/lib/plans/load-user-plans";
import { SELECTED_PLAN_COOKIE_NAME } from "@/lib/selected-plan";
import { createClient } from "@/lib/supabase/server";
import type { StoreSlug } from "@/types/database";
import type { DealSummary, SavedPlanBundle } from "@/types/plan-view";

const dict = getDictionary("pl");

export const metadata: Metadata = {
  title: dict.nav.shopping,
};

function getWarsawTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function ShoppingContent({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[] }>;
}) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const rawPlanParam = Array.isArray(params.plan)
    ? params.plan[0]
    : params.plan;
  const rawCookiePlanId = cookieStore.get(SELECTED_PLAN_COOKIE_NAME)?.value;
  const planParam = isValidUuid(rawPlanParam) ? rawPlanParam : undefined;
  const cookiePlanId = isValidUuid(rawCookiePlanId)
    ? rawCookiePlanId
    : undefined;

  let isAuthenticated = false;
  let initialPlans: SavedPlanBundle[] = [];
  let initialDealsById: Record<string, DealSummary> = {};
  let initialActiveDeals: DealSummary[] = [];

  const supabase = await createClient();
  if (supabase) {
    const today = getWarsawTodayIso();

    const [{ data: activeFlyers }, { data: authData }] = await Promise.all([
      supabase
        .from("flyers")
        .select("id, store")
        .in("status", ["active", "published"])
        .lte("valid_from", today)
        .gte("valid_to", today),
      supabase.auth.getUser(),
    ]);

    const user = authData.user;
    if (user) {
      isAuthenticated = true;

      const flyerStoreById = new Map<string, StoreSlug>();
      const activeFlyerIds: string[] = [];
      for (const flyer of activeFlyers ?? []) {
        flyerStoreById.set(flyer.id, flyer.store);
        activeFlyerIds.push(flyer.id);
      }

      const [loaded, activeDealsRes] = await Promise.all([
        loadUserPlansAndDeals(supabase, user.id, flyerStoreById),
        activeFlyerIds.length > 0
          ? supabase
              .from("deals")
              .select(
                "id, flyer_id, name, category, package_weight_g, promo_price_pln, regular_price_pln, promo_condition"
              )
              .in("flyer_id", activeFlyerIds)
          : Promise.resolve({ data: [] as never[] }),
      ]);

      initialPlans = loaded.plans;
      initialDealsById = loaded.dealsById;

      const mappedActiveDeals: DealSummary[] = (
        activeDealsRes.data ?? []
      ).map((deal) => ({
        id: deal.id,
        name: deal.name,
        category: deal.category,
        package_weight_g: deal.package_weight_g,
        promo_price_pln: Number(deal.promo_price_pln),
        regular_price_pln:
          deal.regular_price_pln === null
            ? null
            : Number(deal.regular_price_pln),
        promo_condition: deal.promo_condition,
        store: flyerStoreById.get(deal.flyer_id) ?? "biedronka",
      }));

      initialActiveDeals = mappedActiveDeals.sort((a, b) =>
        a.name.localeCompare(b.name, "pl")
      );
    }
  }

  return (
    <ShoppingShell
      isAuthenticated={isAuthenticated}
      initialPlans={initialPlans}
      initialDealsById={initialDealsById}
      initialActiveDeals={initialActiveDeals}
      initialSelectedPlanId={planParam || cookiePlanId}
    />
  );
}

export default function ShoppingPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-20 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <ShoppingContent searchParams={searchParams} />
    </Suspense>
  );
}
