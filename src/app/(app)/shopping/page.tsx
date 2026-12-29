import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { ShoppingShell } from "@/components/shopping/shopping-shell";
import { getDictionary } from "@/lib/i18n";
import { loadUserPlansAndDeals } from "@/lib/plans/load-user-plans";
import { SELECTED_PLAN_COOKIE_NAME } from "@/lib/selected-plan";
import { createClient } from "@/lib/supabase/server";
import type { DealSummary, SavedPlanBundle } from "@/types/plan-view";

const dict = getDictionary("pl");

export const metadata: Metadata = {
  title: dict.nav.shopping,
};

async function ShoppingContent({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[] }>;
}) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const planParam = Array.isArray(params.plan) ? params.plan[0] : params.plan;
  const cookiePlanId = cookieStore.get(SELECTED_PLAN_COOKIE_NAME)?.value;

  let isAuthenticated = false;
  let initialPlans: SavedPlanBundle[] = [];
  let initialDealsById: Record<string, DealSummary> = {};

  const supabase = await createClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      isAuthenticated = true;
      const loaded = await loadUserPlansAndDeals(supabase, user.id);
      initialPlans = loaded.plans;
      initialDealsById = loaded.dealsById;
    }
  }

  return (
    <ShoppingShell
      isAuthenticated={isAuthenticated}
      initialPlans={initialPlans}
      initialDealsById={initialDealsById}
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
