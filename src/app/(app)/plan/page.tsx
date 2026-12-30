import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { PlanShell } from "@/components/plan/plan-shell";
import { getDictionary } from "@/lib/i18n";
import { isValidUuid } from "@/lib/plan-validation";
import { loadUserPlansAndDeals } from "@/lib/plans/load-user-plans";
import { SELECTED_PLAN_COOKIE_NAME } from "@/lib/selected-plan";
import { createClient } from "@/lib/supabase/server";
import { getUserAiQuota } from "@/lib/user-quota";
import type { StoreSlug, UserProfileRow } from "@/types/database";
import type {
  ActiveDealCounts,
  ActiveFlyerCounts,
  DealSummary,
  SavedPlanBundle,
} from "@/types/plan-view";
import type { UserAiQuota } from "@/types/quota";

const dict = getDictionary("pl");

export const metadata: Metadata = {
  title: dict.nav.plan,
};

function getWarsawTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function PlanContent() {
  let isAuthenticated = false;
  let initialProfile: UserProfileRow | null = null;
  let initialQuota: UserAiQuota | null = null;
  const activeFlyerCounts: ActiveFlyerCounts = { biedronka: 0, lidl: 0 };
  const activeDealCounts: ActiveDealCounts = { biedronka: 0, lidl: 0 };
  let initialPlans: SavedPlanBundle[] = [];
  let initialDealsById: Record<string, DealSummary> = {};

  const cookieStore = await cookies();
  const rawCookiePlanId = cookieStore.get(SELECTED_PLAN_COOKIE_NAME)?.value;
  const initialSelectedPlanId = isValidUuid(rawCookiePlanId)
    ? rawCookiePlanId
    : undefined;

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

    const flyerStoreById = new Map<string, StoreSlug>();
    const activeFlyerIds: string[] = [];
    for (const flyer of activeFlyers ?? []) {
      flyerStoreById.set(flyer.id, flyer.store);
      activeFlyerIds.push(flyer.id);
      activeFlyerCounts[flyer.store] =
        (activeFlyerCounts[flyer.store] ?? 0) + 1;
    }

    if (activeFlyerIds.length > 0) {
      const { data: activeDeals } = await supabase
        .from("deals")
        .select("flyer_id")
        .in("flyer_id", activeFlyerIds);

      for (const deal of activeDeals ?? []) {
        const store = flyerStoreById.get(deal.flyer_id);
        if (store) {
          activeDealCounts[store] = (activeDealCounts[store] ?? 0) + 1;
        }
      }
    }

    const user = authData.user;
    if (user) {
      isAuthenticated = true;

      const [{ data: profileData }, loaded, fetchedQuota] = await Promise.all([
        supabase
          .from("user_profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        loadUserPlansAndDeals(supabase, user.id, flyerStoreById),
        getUserAiQuota(
          user.id,
          user.email,
          Boolean(user.email_confirmed_at),
          supabase
        ),
      ]);

      initialProfile = profileData ?? null;
      initialPlans = loaded.plans;
      initialDealsById = loaded.dealsById;
      initialQuota = fetchedQuota;
    }
  }

  return (
    <PlanShell
      isAuthenticated={isAuthenticated}
      initialProfile={initialProfile}
      initialQuota={initialQuota}
      activeFlyerCounts={activeFlyerCounts}
      activeDealCounts={activeDealCounts}
      initialPlans={initialPlans}
      initialDealsById={initialDealsById}
      initialSelectedPlanId={initialSelectedPlanId}
    />
  );
}

export default function PlanPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <PlanContent />
    </Suspense>
  );
}
