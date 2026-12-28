import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanShell } from "@/components/plan/plan-shell";
import { getDictionary } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type {
  MealRow,
  ShoppingItemRow,
  StoreSlug,
  UserProfileRow,
} from "@/types/database";
import type {
  ActiveFlyerCounts,
  DealSummary,
  SavedPlanBundle,
} from "@/types/plan-view";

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
  const activeFlyerCounts: ActiveFlyerCounts = { biedronka: 0, lidl: 0 };
  const initialPlans: SavedPlanBundle[] = [];
  const initialDealsById: Record<string, DealSummary> = {};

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
    for (const flyer of activeFlyers ?? []) {
      flyerStoreById.set(flyer.id, flyer.store);
      activeFlyerCounts[flyer.store] =
        (activeFlyerCounts[flyer.store] ?? 0) + 1;
    }

    const user = authData.user;
    if (user) {
      isAuthenticated = true;

      const [{ data: profileData }, { data: planRows }] = await Promise.all([
        supabase
          .from("user_profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("meal_plans")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      initialProfile = profileData ?? null;

      if (planRows && planRows.length > 0) {
        const planIds = planRows.map((p) => p.id);

        const [{ data: mealRows }, { data: shoppingRows }] = await Promise.all([
          supabase.from("meals").select("*").in("plan_id", planIds),
          supabase.from("shopping_items").select("*").in("plan_id", planIds),
        ]);

        const mealsByPlan = new Map<string, MealRow[]>();
        const referencedDealIds = new Set<string>();

        for (const meal of mealRows ?? []) {
          const list = mealsByPlan.get(meal.plan_id) ?? [];
          list.push(meal);
          mealsByPlan.set(meal.plan_id, list);

          for (const ing of meal.ingredients_used) {
            if (ing.deal_id) {
              referencedDealIds.add(ing.deal_id);
            }
          }
        }

        const shoppingByPlan = new Map<string, ShoppingItemRow[]>();
        for (const item of shoppingRows ?? []) {
          const list = shoppingByPlan.get(item.plan_id) ?? [];
          list.push(item);
          shoppingByPlan.set(item.plan_id, list);
          if (item.deal_id) {
            referencedDealIds.add(item.deal_id);
          }
        }

        if (referencedDealIds.size > 0) {
          const { data: dealRows } = await supabase
            .from("deals")
            .select(
              "id, flyer_id, name, category, package_weight_g, promo_price_pln, regular_price_pln, promo_condition"
            )
            .in("id", Array.from(referencedDealIds));

          const missingFlyerIds = new Set<string>();
          for (const deal of dealRows ?? []) {
            if (!flyerStoreById.has(deal.flyer_id)) {
              missingFlyerIds.add(deal.flyer_id);
            }
          }

          if (missingFlyerIds.size > 0) {
            const { data: extraFlyers } = await supabase
              .from("flyers")
              .select("id, store")
              .in("id", Array.from(missingFlyerIds));

            for (const flyer of extraFlyers ?? []) {
              flyerStoreById.set(flyer.id, flyer.store);
            }
          }

          for (const deal of dealRows ?? []) {
            initialDealsById[deal.id] = {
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
            };
          }
        }

        for (const plan of planRows) {
          initialPlans.push({
            plan,
            meals: mealsByPlan.get(plan.id) ?? [],
            shoppingItems: shoppingByPlan.get(plan.id) ?? [],
          });
        }
      }
    }
  }

  return (
    <PlanShell
      isAuthenticated={isAuthenticated}
      initialProfile={initialProfile}
      activeFlyerCounts={activeFlyerCounts}
      initialPlans={initialPlans}
      initialDealsById={initialDealsById}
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
