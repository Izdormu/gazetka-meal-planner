import type {
  CookMethod,
  MealType,
  PlanMode,
  RecipeIngredient,
  RecipeIngredientRole,
  RecipeStep,
} from "@/types/database";
import { buildRecipeFingerprint } from "../candidates";
import {
  INGREDIENT_ALLERGENS_BY_KEY,
  INGREDIENT_KEY_DEFINITIONS,
} from "../ingredient-keys";

export type SeedIngredientTuple = [
  ingredient_key: string,
  name_sample: string,
  amount_g: number,
  role?: RecipeIngredientRole,
  optional?: boolean,
];

export type SeedRecipeSpec = {
  slug: string;
  title_pl: string;
  title_ua: string;
  steps_pl: readonly string[];
  steps_ua: readonly string[];
  slot_types: readonly MealType[];
  mode_tags: readonly PlanMode[];
  prep_time_min: number;
  cook_method: CookMethod;
  ingredients: readonly SeedIngredientTuple[];
  extra_allergens?: readonly string[];
};

export type SeedRecipeRecord = {
  slug: string;
  status: "approved";
  source: "seed";
  title_pl: string;
  title_ua: string;
  steps_pl: RecipeStep[];
  steps_ua: RecipeStep[];
  slot_types: MealType[];
  mode_tags: PlanMode[];
  prep_time_min: number;
  cook_method: CookMethod;
  allergen_flags: string[];
  ingredients: RecipeIngredient[];
  fingerprint: string;
};

const ROLE_BY_KEY = new Map<string, RecipeIngredientRole>(
  INGREDIENT_KEY_DEFINITIONS.map((d) => [d.key, d.role])
);

function toSteps(lines: readonly string[]): RecipeStep[] {
  return lines.map((instruction, idx) => ({
    step_number: idx + 1,
    instruction: instruction.trim(),
  }));
}

export function buildSeedRecipe(spec: SeedRecipeSpec): SeedRecipeRecord {
  const ingredients: RecipeIngredient[] = spec.ingredients.map(
    ([ingredient_key, name_sample, amount_g, role, optional]) => {
      const resolvedRole = role ?? ROLE_BY_KEY.get(ingredient_key) ?? "veg";
      const entry: RecipeIngredient = {
        ingredient_key,
        name_sample,
        amount_g,
        role: resolvedRole,
      };
      if (optional) {
        entry.optional = true;
      }
      return entry;
    }
  );

  const allergenSet = new Set<string>(spec.extra_allergens ?? []);
  const fingerprintKeys: string[] = [];

  for (const ing of ingredients) {
    if (ing.role !== "pantry") {
      fingerprintKeys.push(ing.ingredient_key);
    }
    if (!ing.optional) {
      const knownAllergens = INGREDIENT_ALLERGENS_BY_KEY.get(ing.ingredient_key);
      if (knownAllergens) {
        for (const flag of knownAllergens) {
          allergenSet.add(flag);
        }
      }
    }
  }

  const primarySlot = spec.slot_types[0] ?? "lunch";
  const fingerprint = buildRecipeFingerprint(primarySlot, fingerprintKeys);

  return {
    slug: spec.slug,
    status: "approved",
    source: "seed",
    title_pl: spec.title_pl.trim(),
    title_ua: spec.title_ua.trim(),
    steps_pl: toSteps(spec.steps_pl),
    steps_ua: toSteps(spec.steps_ua),
    slot_types: [...spec.slot_types],
    mode_tags: [...spec.mode_tags],
    prep_time_min: spec.prep_time_min,
    cook_method: spec.cook_method,
    allergen_flags: Array.from(allergenSet).sort(),
    ingredients,
    fingerprint,
  };
}
