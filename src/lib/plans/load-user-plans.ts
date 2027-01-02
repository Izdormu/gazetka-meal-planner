import type { SupabaseClient } from "@supabase/supabase-js";
import { shouldShowCommunityHitBadge } from "@/lib/recipes/scoring";
import type {
  Database,
  MealRow,
  RecipeVoteValue,
  ShoppingItemRow,
  StoreSlug,
} from "@/types/database";
import type {
  DealSummary,
  MealView,
  SavedPlanBundle,
} from "@/types/plan-view";

/**
 * Loads the authenticated user's latest meal plans along with their meals
 * (enriched with user_vote and is_community_hit), shopping items, and
 * referenced flyer deal summaries using the RLS-scoped client.
 */
export async function loadUserPlansAndDeals(
  supabase: SupabaseClient<Database>,
  userId: string,
  initialFlyerStoreById?: Map<string, StoreSlug>
): Promise<{
  plans: SavedPlanBundle[];
  dealsById: Record<string, DealSummary>;
}> {
  const plans: SavedPlanBundle[] = [];
  const dealsById: Record<string, DealSummary> = {};
  const flyerStoreById = new Map<string, StoreSlug>(initialFlyerStoreById);

  const { data: planRows } = await supabase
    .from("meal_plans")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (!planRows || planRows.length === 0) {
    return { plans, dealsById };
  }

  const planIds = planRows.map((p) => p.id);

  const [{ data: mealRows }, { data: shoppingRows }] = await Promise.all([
    supabase.from("meals").select("*").in("plan_id", planIds),
    supabase.from("shopping_items").select("*").in("plan_id", planIds),
  ]);

  const mealsByPlan = new Map<string, MealRow[]>();
  const referencedDealIds = new Set<string>();
  const referencedRecipeIds = new Set<string>();

  for (const meal of mealRows ?? []) {
    const list = mealsByPlan.get(meal.plan_id) ?? [];
    list.push(meal);
    mealsByPlan.set(meal.plan_id, list);

    if (meal.recipe_id) {
      referencedRecipeIds.add(meal.recipe_id);
    }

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

  const userVoteByRecipeId = new Map<string, RecipeVoteValue>();
  const communityHitByRecipeId = new Map<string, boolean>();

  const recipeIds = Array.from(referencedRecipeIds);
  if (recipeIds.length > 0) {
    const [feedbackRes, recipesRes] = await Promise.all([
      supabase
        .from("recipe_feedback")
        .select("recipe_id, vote")
        .eq("user_id", userId)
        .in("recipe_id", recipeIds),
      supabase
        .from("recipes")
        .select("id, likes_count, dislikes_count, quality_score")
        .in("id", recipeIds),
    ]);

    for (const row of feedbackRes.data ?? []) {
      if (row.vote === 1 || row.vote === -1) {
        userVoteByRecipeId.set(row.recipe_id, row.vote);
      }
    }

    for (const recipe of recipesRes.data ?? []) {
      communityHitByRecipeId.set(
        recipe.id,
        shouldShowCommunityHitBadge(recipe.likes_count, recipe.dislikes_count)
      );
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
      dealsById[deal.id] = {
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
    const enrichedMeals: MealView[] = (mealsByPlan.get(plan.id) ?? []).map(
      (meal) => ({
        ...meal,
        user_vote: meal.recipe_id
          ? (userVoteByRecipeId.get(meal.recipe_id) ?? null)
          : null,
        is_community_hit: meal.recipe_id
          ? Boolean(communityHitByRecipeId.get(meal.recipe_id))
          : false,
      })
    );

    plans.push({
      plan,
      meals: enrichedMeals,
      shoppingItems: shoppingByPlan.get(plan.id) ?? [],
    });
  }

  return { plans, dealsById };
}
