import { PLAN_MODES } from "@/lib/modes";
import type { MealType, PlanMode } from "@/types/database";
import {
  CANONICAL_INGREDIENT_KEY_SET,
  INGREDIENT_ALLERGENS_BY_KEY,
  LACTOSE_DAIRY_INGREDIENT_KEYS,
  MEAT_AND_FISH_INGREDIENT_KEYS,
} from "./ingredient-keys";
import type { SeedRecipeRecord } from "./seed/types";

const CYRILLIC_RE = /[\u0400-\u04FF]/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALL_SLOTS: readonly MealType[] = ["breakfast", "lunch", "dinner", "snack"];

export type SeedValidationStats = {
  total: number;
  duckCount: number;
  bySlot: Record<MealType, number>;
  byMode: Record<PlanMode, number>;
};

export type SeedValidationResult = {
  ok: boolean;
  errors: string[];
  stats: SeedValidationStats;
};

export function validateSeedRecipes(
  recipes: readonly SeedRecipeRecord[]
): SeedValidationResult {
  const errors: string[] = [];
  const slugs = new Set<string>();
  const fingerprints = new Set<string>();

  const bySlot: Record<MealType, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snack: 0,
  };
  const byMode: Record<PlanMode, number> = {
    budget: 0,
    high_protein: 0,
    airfryer_15m: 0,
    student: 0,
    vege: 0,
    lactose_free: 0,
  };
  let duckCount = 0;

  if (recipes.length < 120 || recipes.length > 140) {
    errors.push(
      `Seed count ${recipes.length} is outside the required [120, 140] range.`
    );
  }

  for (const recipe of recipes) {
    const label = `[${recipe.slug}]`;

    if (!SLUG_RE.test(recipe.slug)) {
      errors.push(`${label} Invalid slug format.`);
    }
    if (slugs.has(recipe.slug)) {
      errors.push(`${label} Duplicate slug.`);
    }
    slugs.add(recipe.slug);

    if (!recipe.fingerprint || recipe.fingerprint.length < 16) {
      errors.push(`${label} Invalid fingerprint.`);
    }
    if (fingerprints.has(recipe.fingerprint)) {
      errors.push(`${label} Duplicate fingerprint (${recipe.fingerprint}).`);
    }
    fingerprints.add(recipe.fingerprint);

    if (!recipe.title_pl.trim()) {
      errors.push(`${label} Missing title_pl.`);
    }
    if (!recipe.title_ua.trim() || !CYRILLIC_RE.test(recipe.title_ua)) {
      errors.push(`${label} Missing or non-Cyrillic title_ua.`);
    }
    if (recipe.steps_pl.length < 2 || recipe.steps_pl.length > 4) {
      errors.push(`${label} steps_pl should have 2–4 steps (got ${recipe.steps_pl.length}).`);
    }
    if (
      recipe.steps_ua.length < 2 ||
      recipe.steps_ua.length > 4 ||
      !recipe.steps_ua.every((s) => CYRILLIC_RE.test(s.instruction))
    ) {
      errors.push(`${label} steps_ua should have 2–4 Cyrillic steps.`);
    }

    if (recipe.slot_types.length < 1 || recipe.slot_types.length > 2) {
      errors.push(`${label} slot_types should contain 1–2 slots.`);
    }
    for (const slot of recipe.slot_types) {
      if (!ALL_SLOTS.includes(slot)) {
        errors.push(`${label} Invalid slot_type "${slot}".`);
      } else {
        bySlot[slot] += 1;
      }
    }

    for (const mode of recipe.mode_tags) {
      if (mode in byMode) {
        byMode[mode] += 1;
      } else {
        errors.push(`${label} Invalid mode_tag "${mode}".`);
      }
    }

    if (recipe.prep_time_min < 1 || recipe.prep_time_min > 240) {
      errors.push(`${label} prep_time_min out of bounds: ${recipe.prep_time_min}.`);
    }

    if (recipe.mode_tags.includes("airfryer_15m")) {
      if (recipe.prep_time_min > 15 || recipe.cook_method !== "airfryer") {
        errors.push(
          `${label} airfryer_15m requires prep_time_min <= 15 and cook_method === "airfryer".`
        );
      }
    }

    if (recipe.ingredients.length < 2) {
      errors.push(`${label} Must have at least 2 ingredients.`);
    }

    let hasDuck = false;
    for (const ing of recipe.ingredients) {
      if (!CANONICAL_INGREDIENT_KEY_SET.has(ing.ingredient_key)) {
        errors.push(
          `${label} Unknown ingredient_key "${ing.ingredient_key}".`
        );
      }
      if (ing.ingredient_key === "duck") {
        hasDuck = true;
      }
      if (ing.role === "pantry") {
        if (ing.amount_g < 1 || ing.amount_g > 60) {
          errors.push(
            `${label} Pantry ingredient "${ing.ingredient_key}" amount_g=${ing.amount_g} outside [1, 60].`
          );
        }
      } else if (ing.amount_g < 10 || ing.amount_g > 600) {
        errors.push(
          `${label} Ingredient "${ing.ingredient_key}" amount_g=${ing.amount_g} outside [10, 600].`
        );
      }

      if (!ing.optional) {
        const expectedAllergens =
          INGREDIENT_ALLERGENS_BY_KEY.get(ing.ingredient_key) ?? [];
        for (const flag of expectedAllergens) {
          if (!recipe.allergen_flags.includes(flag)) {
            errors.push(
              `${label} Missing allergen flag "${flag}" required by "${ing.ingredient_key}".`
            );
          }
        }
      }

      if (
        recipe.mode_tags.includes("vege") &&
        MEAT_AND_FISH_INGREDIENT_KEYS.has(ing.ingredient_key)
      ) {
        errors.push(
          `${label} Tagged "vege" but contains meat/fish "${ing.ingredient_key}".`
        );
      }

      if (
        recipe.mode_tags.includes("lactose_free") &&
        LACTOSE_DAIRY_INGREDIENT_KEYS.has(ing.ingredient_key)
      ) {
        errors.push(
          `${label} Tagged "lactose_free" but contains regular dairy "${ing.ingredient_key}".`
        );
      }
    }

    if (
      recipe.mode_tags.includes("lactose_free") &&
      recipe.allergen_flags.includes("lactose")
    ) {
      errors.push(`${label} Tagged "lactose_free" but has "lactose" allergen flag.`);
    }

    if (hasDuck) {
      duckCount += 1;
    }
  }

  for (const mode of PLAN_MODES) {
    if (byMode[mode] < 25) {
      errors.push(
        `Mode "${mode}" has only ${byMode[mode]} recipes (minimum required: 25).`
      );
    }
  }

  for (const slot of ALL_SLOTS) {
    if (bySlot[slot] < 20) {
      errors.push(
        `Slot "${slot}" has only ${bySlot[slot]} recipes (minimum required: 20).`
      );
    }
  }

  if (duckCount < 3) {
    errors.push(
      `Expected at least 3 duck recipes for seasonal promo coverage (got ${duckCount}).`
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    stats: {
      total: recipes.length,
      duckCount,
      bySlot,
      byMode,
    },
  };
}
