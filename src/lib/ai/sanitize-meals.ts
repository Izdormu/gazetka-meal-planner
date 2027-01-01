import type { PlanMode } from "@/types/database";

const DEFAULT_PANTRY_FALLBACK_G = 5;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Normalizes AI-returned ingredient arrays before strict Zod validation:
 * - Clamps zero/non-finite amount_g on basic pantry staples (salt/pepper/oil/water) to 5g.
 * - Drops zero/non-finite amount_g deal/staple rows ONLY when at least one other
 *   positive-amount deal/staple ingredient remains in the meal.
 *   (If none remain, leaves the array untouched so Zod still rejects bogus meals.)
 */
export function sanitizeIngredientList(ingredients: unknown): unknown {
  if (!Array.isArray(ingredients)) return ingredients;

  const hasPositiveNonPantry = ingredients.some((item) => {
    if (!isRecord(item)) return false;
    const isNonPantry = Boolean(item.deal_id) || Boolean(item.staple_id);
    const amount = Number(item.amount_g);
    return isNonPantry && Number.isFinite(amount) && amount > 0;
  });

  const cleaned: unknown[] = [];

  for (const item of ingredients) {
    if (!isRecord(item)) {
      cleaned.push(item);
      continue;
    }

    const amount = Number(item.amount_g);
    const isInvalidAmount = !Number.isFinite(amount) || amount <= 0;

    if (!isInvalidAmount) {
      cleaned.push(item);
      continue;
    }

    const isPantryOnly =
      typeof item.pantry_staple === "string" &&
      item.pantry_staple.trim().length > 0 &&
      !item.deal_id &&
      !item.staple_id;

    if (isPantryOnly) {
      cleaned.push({ ...item, amount_g: DEFAULT_PANTRY_FALLBACK_G });
      continue;
    }

    if (hasPositiveNonPantry) {
      // Omit unused zero-amount flyer/staple ingredient instead of failing the entire plan.
      continue;
    }

    cleaned.push(item);
  }

  return cleaned;
}

/**
 * Sanitizes a single AI-generated meal object before strict Zod validation.
 */
export function sanitizeMealObject(
  meal: unknown,
  options?: { mode?: PlanMode }
): unknown {
  if (!isRecord(meal)) return meal;

  const next: Record<string, unknown> = {
    ...meal,
    ingredients_used: sanitizeIngredientList(meal.ingredients_used),
  };

  if (
    options?.mode === "airfryer_15m" &&
    typeof meal.prep_time_min === "number" &&
    Number.isFinite(meal.prep_time_min) &&
    meal.prep_time_min > 15
  ) {
    next.prep_time_min = 15;
  }

  if (isRecord(meal.macros)) {
    const macros: Record<string, unknown> = { ...meal.macros };
    for (const key of ["kcal", "protein_g", "carbs_g", "fat_g"] as const) {
      const value = macros[key];
      if (
        typeof value === "number" &&
        Number.isFinite(value) &&
        value < 0 &&
        value >= -0.5
      ) {
        macros[key] = 0;
      }
    }
    next.macros = macros;
  }

  return next;
}

/**
 * Sanitizes the decoded JSON payload returned by POST /api/generate-plan.
 */
export function sanitizeGeneratedPlanPayload(
  decoded: unknown,
  options?: { mode?: PlanMode }
): unknown {
  if (!isRecord(decoded) || !Array.isArray(decoded.meals)) {
    return decoded;
  }

  return {
    ...decoded,
    meals: decoded.meals.map((meal) => sanitizeMealObject(meal, options)),
  };
}

/**
 * Sanitizes the decoded JSON payload returned by POST /api/swap-meal.
 */
export function sanitizeSwappedMealPayload(
  decoded: unknown,
  options?: { mode?: PlanMode }
): unknown {
  if (!isRecord(decoded) || !isRecord(decoded.meal)) {
    return decoded;
  }

  return {
    ...decoded,
    meal: sanitizeMealObject(decoded.meal, options),
  };
}
