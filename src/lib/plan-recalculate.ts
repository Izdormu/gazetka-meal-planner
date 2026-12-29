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

/**
 * Recomputes whole-package shopping_items and meal_plans totals after a meal
 * change (Smart Swap or Cook for 2 Days), preserving existing is_bought and
 * already_at_home flags for unchanged items. Uses the authenticated SSR client.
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

  const existingByKey = new Map<string, ShoppingItemRow>();
  const duplicateIdsToDelete: string[] = [];
  for (const row of existingRows ?? []) {
    const key = shoppingItemKey(row);
    if (!key) {
      duplicateIdsToDelete.push(row.id);
      continue;
    }
    if (existingByKey.has(key)) {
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
    if (!existingByKey.has(key)) {
      inserts.push(desired);
    }
  }

  if (idsToDelete.length > 0) {
    const { error: deleteError } = await supabase
      .from("shopping_items")
      .delete()
      .in("id", idsToDelete);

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
      .eq("id", id);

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

  const { data: updatedPlan, error: planUpdateError } = await supabase
    .from("meal_plans")
    .update({
      total_estimated_pln: calculation.totalEstimatedPln,
      total_saved_pln: calculation.totalSavedPln,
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

  const { data: syncedItems, error: reloadError } = await supabase
    .from("shopping_items")
    .select("*")
    .eq("plan_id", planId);

  if (reloadError || !syncedItems) {
    console.error(
      "[plan-recalculate] Failed to reload shopping_items:",
      reloadError
    );
    return {
      ok: false,
      error: "Failed to reload updated shopping list.",
      status: 500,
    };
  }

  return {
    ok: true,
    plan: updatedPlan,
    shoppingItems: syncedItems,
  };
}
