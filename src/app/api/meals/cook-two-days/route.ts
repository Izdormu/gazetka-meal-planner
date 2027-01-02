import { NextResponse } from "next/server";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { recalculateAndSyncShoppingItems } from "@/lib/plan-recalculate";
import { ensureCandidateRecipeForMeal } from "@/lib/recipes/candidates";
import { CookTwoDaysRequestSchema } from "@/lib/schemas";
import { STORE_STAPLES_BY_ID } from "@/lib/store-staples";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { DealRow } from "@/types/database";

export async function POST(request: Request) {
  const dict = getDictionary(await getServerLocale());
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: dict.planView.cookTwoDaysFailed },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: dict.generator.errors.unauthorized },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: dict.generator.errors.invalidRequest },
      { status: 400 }
    );
  }

  const parsed = CookTwoDaysRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: dict.generator.errors.invalidRequest,
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { plan_id, meal_id } = parsed.data;

  // Authenticated SSR client enforces plan ownership via RLS.
  const { data: plan, error: planError } = await supabase
    .from("meal_plans")
    .select("*")
    .eq("id", plan_id)
    .maybeSingle();

  if (planError || !plan) {
    return NextResponse.json(
      { error: dict.planView.cookTwoDaysFailed },
      { status: 404 }
    );
  }

  const { data: planMeals, error: mealsError } = await supabase
    .from("meals")
    .select("*")
    .eq("plan_id", plan_id);

  if (mealsError || !planMeals || planMeals.length === 0) {
    return NextResponse.json(
      { error: dict.planView.cookTwoDaysFailed },
      { status: 404 }
    );
  }

  const sourceMeal = planMeals.find((m) => m.id === meal_id);
  if (!sourceMeal) {
    return NextResponse.json(
      { error: dict.planView.cookTwoDaysFailed },
      { status: 404 }
    );
  }

  if (sourceMeal.day_number >= plan.days_count) {
    return NextResponse.json(
      { error: dict.generator.errors.invalidRequest },
      { status: 400 }
    );
  }

  const nextDay = sourceMeal.day_number + 1;
  const existingNextSlot = planMeals.find(
    (m) => m.day_number === nextDay && m.meal_type === sourceMeal.meal_type
  );

  let updatedNextMeal;
  if (existingNextSlot) {
    const { data, error } = await supabase
      .from("meals")
      .update({
        title: sourceMeal.title,
        prep_time_min: sourceMeal.prep_time_min,
        recipe_steps: sourceMeal.recipe_steps,
        ingredients_used: sourceMeal.ingredients_used,
        macros: sourceMeal.macros,
        recipe_id: sourceMeal.recipe_id ?? null,
      })
      .eq("id", existingNextSlot.id)
      .select("*")
      .single();

    if (error || !data) {
      console.error("[cook-two-days] Failed to update next day meal:", error);
      return NextResponse.json(
        { error: dict.planView.cookTwoDaysFailed },
        { status: 500 }
      );
    }
    updatedNextMeal = data;
  } else {
    const { data, error } = await supabase
      .from("meals")
      .insert({
        plan_id: plan.id,
        day_number: nextDay,
        meal_type: sourceMeal.meal_type,
        title: sourceMeal.title,
        prep_time_min: sourceMeal.prep_time_min,
        recipe_steps: sourceMeal.recipe_steps,
        ingredients_used: sourceMeal.ingredients_used,
        macros: sourceMeal.macros,
        recipe_id: sourceMeal.recipe_id ?? null,
      })
      .select("*")
      .single();

    if (error || !data) {
      console.error("[cook-two-days] Failed to insert next day meal:", error);
      return NextResponse.json(
        { error: dict.planView.cookTwoDaysFailed },
        { status: 500 }
      );
    }
    updatedNextMeal = data;
  }

  let nextMeals = existingNextSlot
    ? planMeals.map((m) => (m.id === updatedNextMeal.id ? updatedNextMeal : m))
    : [...planMeals, updatedNextMeal];

  const referencedDealIds = new Set<string>();
  for (const meal of nextMeals) {
    for (const ing of meal.ingredients_used) {
      if (ing.deal_id) {
        referencedDealIds.add(ing.deal_id);
      }
    }
  }

  const dealsById = new Map<string, DealRow>();
  if (referencedDealIds.size > 0) {
    const { data: dealRows, error: dealsError } = await supabase
      .from("deals")
      .select("*")
      .in("id", Array.from(referencedDealIds));

    if (dealsError) {
      console.error("[cook-two-days] Failed to load deals:", dealsError);
      return NextResponse.json(
        { error: dict.planView.cookTwoDaysFailed },
        { status: 500 }
      );
    }

    for (const deal of dealRows ?? []) {
      dealsById.set(deal.id, deal);
    }
  }

  const recalc = await recalculateAndSyncShoppingItems({
    supabase,
    planId: plan.id,
    meals: nextMeals,
    dealsById,
    staplesById: STORE_STAPLES_BY_ID,
  });

  if (!recalc.ok) {
    // Roll back the meal slot change so meals and shopping_items stay consistent.
    if (existingNextSlot) {
      await supabase
        .from("meals")
        .update({
          title: existingNextSlot.title,
          prep_time_min: existingNextSlot.prep_time_min,
          recipe_steps: existingNextSlot.recipe_steps,
          ingredients_used: existingNextSlot.ingredients_used,
          macros: existingNextSlot.macros,
          recipe_id: existingNextSlot.recipe_id ?? null,
        })
        .eq("id", existingNextSlot.id);
    } else {
      await supabase.from("meals").delete().eq("id", updatedNextMeal.id);
    }

    return NextResponse.json(
      { error: dict.planView.cookTwoDaysFailed },
      { status: recalc.status }
    );
  }

  // Best-effort implicit signal: ensure candidate recipe exists and increment repeat_count.
  try {
    const admin = createAdminClient();
    if (admin) {
      let recipeId = sourceMeal.recipe_id ?? null;

      if (!recipeId) {
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("household_size")
          .eq("user_id", user.id)
          .maybeSingle();

        const dealNamesById = new Map<string, string>();
        for (const [dealId, deal] of dealsById.entries()) {
          dealNamesById.set(dealId, deal.name);
        }

        const ensured = await ensureCandidateRecipeForMeal(
          admin,
          sourceMeal,
          {
            userId: user.id,
            mode: plan.mode,
            householdSize: profile?.household_size ?? 1,
          },
          dealNamesById
        );
        recipeId = ensured.recipeId;

        await admin
          .from("meals")
          .update({ recipe_id: recipeId })
          .eq("id", updatedNextMeal.id);

        nextMeals = nextMeals.map((m) =>
          m.id === sourceMeal.id || m.id === updatedNextMeal.id
            ? { ...m, recipe_id: recipeId }
            : m
        );
      }

      await admin.rpc("increment_recipe_counter", {
        p_recipe_id: recipeId,
        p_column: "repeat_count",
      });
    }
  } catch (signalErr) {
    console.warn("[cook-two-days] Non-blocking repeat_count error:", signalErr);
  }

  return NextResponse.json({
    plan: recalc.plan,
    meals: nextMeals,
    shoppingItems: recalc.shoppingItems,
    targetDay: nextDay,
  });
}
