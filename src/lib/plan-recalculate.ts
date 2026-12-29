import type { SupabaseClient } from "@supabase/supabase-js";
import {
  calculateWholePackageShopping,
  type AggregatedShoppingItem,
  type DealForCalculation,
} from "@/lib/meal-plan-calculator";
import type { GeneratedMeal } from "@/lib/schemas";
import type { StoreStaple } from "@/lib/store-staples";
import type {
  Database,
  MealPlanRow,
  MealRow,
  ShoppingItemRow,
} from "@/types/database";

function shoppingItemKey(item: {
  deal_id: string | null;
  staple_id: string | null;
}): string | null {
  if (item.deal_id) {
    return `deal:${item.deal_id}`;
  }
  if (item.staple_id) {
    return `staple:${item.staple_id}`;
  }
  return null;
}

export type RecalculateResult =
  | {
      ok: true;
      plan: MealPlanRow;
      shoppingItems: ShoppingItemRow[];
    }
  | {
      ok: false;
      error: string;
      status: number;
    };

export type SyncTotalsResult =
  | {
      ok: true;
      plan: MealPlanRow;
      items: ShoppingItemRow[];
    }
  | {
      ok: false;
      error: string;
      status: number;
    };

/**
 * Recomputes meal_plans.total_estimated_pln and total_saved_pln across ALL
 * shopping_items (recipe-generated and manually added) via the RLS SSR client.
 */
export async function syncMealPlanTotals(
  supabase: SupabaseClient<Database>,
  planId: string
): Promise<SyncTotalsResult> {
  const { data: items, error: itemsError } = await supabase
    .from("shopping_items")
    .select("*")
    .eq("plan_id", planId);

  if (itemsError || !items) {
    console.error(
      "[plan-recalculate] Failed to load shopping_items for totals:",
      itemsError
    );
    return {
      ok: false,
      error: "Failed to reload shopping list totals.",
      status: 500,
    };
  }

  const dealIds = Array.from(
    new Set(
      items
        .map((row) => row.deal_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    )
  );

  const dealPrices = new Map<
    string,
    { promo: number; regular: number | null }
  >();

  if (dealIds.length > 0) {
    const { data: dealRows, error: dealsError } = await supabase
      .from("deals")
      .select("id, promo_price_pln, regular_price_pln")
      .in("id", dealIds);

    if (dealsError) {
      console.error(
        "[plan-recalculate] Failed to load deal prices for totals:",
        dealsError
      );
      return {
        ok: false,
        error: "Failed to load promotional deal prices.",
        status: 500,
      };
    }

    for (const deal of dealRows ?? []) {
      dealPrices.set(deal.id, {
        promo: Number(deal.promo_price_pln),
        regular:
          deal.regular_price_pln === null
            ? null
            : Number(deal.regular_price_pln),
      });
    }
  }

  let totalEstimated = 0;
  let totalSaved = 0;

  for (const row of items) {
    const qty = Math.max(1, row.packages_count);
    const dealPrice = row.deal_id ? dealPrices.get(row.deal_id) : undefined;
    if (dealPrice) {
      totalEstimated += dealPrice.promo * qty;
      if (dealPrice.regular !== null && dealPrice.regular > dealPrice.promo) {
        totalSaved += (dealPrice.regular - dealPrice.promo) * qty;
      }
    } else if (row.estimated_price_pln !== null) {
      totalEstimated += Number(row.estimated_price_pln) * qty;
    }
  }

  const roundedEstimated = Math.round(totalEstimated * 100) / 100;
  const roundedSaved = Math.round(totalSaved * 100) / 100;

  const { data: updatedPlan, error: planUpdateError } = await supabase
    .from("meal_plans")
    .update({
      total_estimated_pln: roundedEstimated,
      total_saved_pln: roundedSaved,
    })
    .eq("id", planId)
    .select("*")
    .single();

  if (planUpdateError || !updatedPlan) {
    console.error(
      "[plan-recalculate] Failed to update meal_plan totals:",
      planUpdateError
    );
    return {
      ok: false,
      error: "Failed to update meal plan totals.",
      status: 500,
    };
  }

  return {
    ok: true,
    plan: updatedPlan,
    items,
  };
}

/**
 * Recomputes whole-package shopping_items and meal_plans totals after a meal
 * change (Smart Swap or Cook for 2 Days), preserving existing is_bought and
 * already_at_home flags for unchanged items and never deleting/overwriting
 * manually added standalone promo items (is_manual = true).
 * Uses the authenticated SSR client.
 */
export async function recalculateAndSyncShoppingItems(params: {
  supabase: SupabaseClient<Database>;
  planId: string;
  meals: readonly MealRow[];
  dealsById: ReadonlyMap<string, DealForCalculation>;
  staplesById?: ReadonlyMap<string, StoreStaple>;
}): Promise<RecalculateResult> {
  const { supabase, planId, meals, dealsById, staplesById } = params;

  const mealsForCalc: GeneratedMeal[] = meals.map((meal) => ({
    day_number: meal.day_number,
    meal_type: meal.meal_type,
    title: meal.title,
    prep_time_min: meal.prep_time_min,
    recipe_steps: meal.recipe_steps,
    ingredients_used: meal.ingredients_used.map((item) => ({
      deal_id: item.deal_id,
      ...(item.pantry_staple ? { pantry_staple: item.pantry_staple } : {}),
      ...(item.staple_id ? { staple_id: item.staple_id } : {}),
      name: item.name,
      amount_g: item.amount_g,
    })),
    macros: meal.macros,
  }));

  const calculation = calculateWholePackageShopping(
    mealsForCalc,
    dealsById,
    staplesById
  );

  if (!calculation.ok) {
    console.error("[plan-recalculate] Calculation failed:", calculation);
    return {
      ok: false,
      error: "Failed to recalculate shopping items from updated meals.",
      status: 422,
    };
  }

  const { data: existingRows, error: fetchError } = await supabase
    .from("shopping_items")
    .select("*")
    .eq("plan_id", planId);

  if (fetchError) {
    console.error(
      "[plan-recalculate] Failed to load existing shopping_items:",
      fetchError
    );
    return {
      ok: false,
      error: "Failed to load existing shopping list.",
      status: 500,
    };
  }

  // Strictly protect standalone manual items (is_manual = true): never delete or overwrite them.
  const manualRows = (existingRows ?? []).filter(
    (row) => row.is_manual === true
  );
  const autoRows = (existingRows ?? []).filter((row) => row.is_manual !== true);

  const manualKeys = new Set<string>();
  for (const row of manualRows) {
    const key = shoppingItemKey(row);
    if (key) {
      manualKeys.add(key);
    }
  }

  const existingByKey = new Map<string, ShoppingItemRow>();
  const duplicateIdsToDelete: string[] = [];
  for (const row of autoRows) {
    const key = shoppingItemKey(row);
    if (!key) {
      duplicateIdsToDelete.push(row.id);
      continue;
    }
    if (existingByKey.has(key) || manualKeys.has(key)) {
      duplicateIdsToDelete.push(row.id);
      continue;
    }
    existingByKey.set(key, row);
  }

  const desiredByKey = new Map<string, AggregatedShoppingItem>();
  for (const item of calculation.shoppingItems) {
    const key = shoppingItemKey(item);
    if (key) {
      desiredByKey.set(key, item);
    }
  }

  const idsToDelete: string[] = [...duplicateIdsToDelete];
  const updates: Array<{ id: string; item: AggregatedShoppingItem }> = [];
  const inserts: AggregatedShoppingItem[] = [];

  for (const [key, existing] of existingByKey.entries()) {
    const desired = desiredByKey.get(key);
    if (!desired) {
      idsToDelete.push(existing.id);
    } else if (
      existing.packages_count !== desired.packages_count ||
      existing.aisle_category !== desired.aisle_category ||
      existing.custom_name !== desired.custom_name ||
      existing.custom_package_weight_g !== desired.custom_package_weight_g ||
      (existing.estimated_price_pln === null
        ? null
        : Number(existing.estimated_price_pln)) !== desired.estimated_price_pln
    ) {
      updates.push({ id: existing.id, item: desired });
    }
  }

  for (const [key, desired] of desiredByKey.entries()) {
    // Skip inserting if an auto row or protected manual row already owns this (plan_id, deal_id).
    if (!existingByKey.has(key) && !manualKeys.has(key)) {
      inserts.push(desired);
    }
  }

  if (idsToDelete.length > 0) {
    const { error: deleteError } = await supabase
      .from("shopping_items")
      .delete()
      .in("id", idsToDelete)
      .eq("is_manual", false);

    if (deleteError) {
      console.error(
        "[plan-recalculate] Failed to delete stale shopping_items:",
        deleteError
      );
      return {
        ok: false,
        error: "Failed to remove obsolete shopping items.",
        status: 500,
      };
    }
  }

  for (const { id, item } of updates) {
    const { error: updateError } = await supabase
      .from("shopping_items")
      .update({
        packages_count: item.packages_count,
        aisle_category: item.aisle_category,
        custom_name: item.custom_name,
        custom_package_weight_g: item.custom_package_weight_g,
        estimated_price_pln: item.estimated_price_pln,
      })
      .eq("id", id)
      .eq("is_manual", false);

    if (updateError) {
      console.error(
        "[plan-recalculate] Failed to update shopping_item:",
        id,
        updateError
      );
      return {
        ok: false,
        error: "Failed to update shopping item quantities.",
        status: 500,
      };
    }
  }

  if (inserts.length > 0) {
    const insertPayload = inserts.map((item) => ({
      plan_id: planId,
      deal_id: item.deal_id,
      staple_id: item.staple_id,
      custom_name: item.custom_name,
      custom_package_weight_g: item.custom_package_weight_g,
      estimated_price_pln: item.estimated_price_pln,
      packages_count: item.packages_count,
      aisle_category: item.aisle_category,
      is_bought: false,
      already_at_home: false,
      is_manual: false,
    }));

    const { error: insertError } = await supabase
      .from("shopping_items")
      .insert(insertPayload);

    if (insertError) {
      console.error(
        "[plan-recalculate] Failed to insert new shopping_items:",
        insertError
      );
      return {
        ok: false,
        error: "Failed to add new shopping items.",
        status: 500,
      };
    }
  }

  const synced = await syncMealPlanTotals(supabase, planId);
  if (!synced.ok) {
    return synced;
  }

  return {
    ok: true,
    plan: synced.plan,
    shoppingItems: synced.items,
  };
}
