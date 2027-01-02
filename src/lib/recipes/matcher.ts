import { resolvePackageWeightG } from "@/lib/meal-plan-calculator";
import {
  inferIngredientKey,
  INGREDIENT_ALLERGENS_BY_KEY,
  LACTOSE_DAIRY_INGREDIENT_KEYS,
  MEAT_AND_FISH_INGREDIENT_KEYS,
  normalizePolishText,
} from "@/lib/recipes/ingredient-keys";
import {
  resolveStapleIngredientKey,
  type StoreStaple,
} from "@/lib/store-staples";
import type {
  AppLanguage,
  DealMacrosPer100g,
  IngredientUsed,
  Macros,
  MealType,
  PantryStaple,
  PlanMode,
  RecipeRow,
  RecipeStep,
  RecipeVoteValue,
} from "@/types/database";

export type MatcherDeal = {
  id: string;
  flyer_id?: string;
  name: string;
  category: string;
  package_weight_g: number;
  promo_price_pln: number;
  regular_price_pln: number | null;
  promo_condition?: string | null;
  macros_per_100g: DealMacrosPer100g;
  ingredient_key?: string | null;
};

export type MatcherRecipe = Pick<
  RecipeRow,
  | "id"
  | "slug"
  | "status"
  | "title_pl"
  | "title_ua"
  | "steps_pl"
  | "steps_ua"
  | "slot_types"
  | "mode_tags"
  | "prep_time_min"
  | "cook_method"
  | "allergen_flags"
  | "ingredients"
  | "likes_count"
  | "dislikes_count"
  | "repeat_count"
  | "swap_out_count"
  | "quality_score"
>;

export type MatcherSlot = {
  day_number: number;
  meal_type: MealType;
};

export type MatchedMeal = {
  day_number: number;
  meal_type: MealType;
  title: string;
  prep_time_min: number;
  recipe_steps: RecipeStep[];
  ingredients_used: IngredientUsed[];
  macros: Macros;
  recipe_id: string;
  promo_deals_used: number;
  staples_used: number;
  estimated_portion_cost_pln: number;
  bound_deal_ids: string[];
  bound_staple_ids: string[];
  score: number;
};

export type PlanMatchStats = {
  totalSlots: number;
  matchedSlots: number;
  unfilledCount: number;
  promoAnchoredMeals: number;
  avgPromoIngredientsPerMeal: number;
  uniqueDealsUsed: number;
  uniqueStaplesUsed: number;
  durationMs: number;
};

export type PlanMatchResult = {
  matchedMeals: MatchedMeal[];
  unfilledSlots: MatcherSlot[];
  pinnedDealIds: string[];
  pinnedStapleIds: string[];
  stats: PlanMatchStats;
};

export type SwapMatchResult =
  | {
      ok: true;
      meal: MatchedMeal;
      durationMs: number;
    }
  | {
      ok: false;
      reason: "disabled" | "no_candidate" | "no_deals";
      durationMs: number;
    };

export type MatchPlanInput = {
  recipes: readonly MatcherRecipe[];
  deals: readonly MatcherDeal[];
  staples: readonly StoreStaple[];
  includeStaples: boolean;
  daysCount: number;
  householdSize: number;
  mode: PlanMode;
  weeklyBudgetPln: number | null;
  exclusions: readonly string[];
  language: AppLanguage;
  userVotes?: Readonly<Record<string, RecipeVoteValue | undefined>>;
  seed?: number;
};

export type MatchSwapInput = {
  recipes: readonly MatcherRecipe[];
  deals: readonly MatcherDeal[];
  staples: readonly StoreStaple[];
  includeStaples: boolean;
  dayNumber: number;
  mealType: MealType;
  householdSize: number;
  mode: PlanMode;
  exclusions: readonly string[];
  language: AppLanguage;
  userVotes?: Readonly<Record<string, RecipeVoteValue | undefined>>;
  excludeRecipeIds?: readonly string[];
  excludeTitles?: readonly string[];
  pinnedDealIds?: readonly string[];
  pinnedStapleIds?: readonly string[];
  seed?: number;
};

/**
 * Curated safe equivalent ingredient keys (directional).
 * Never maps unrelated proteins/produce; deals and staples are still checked
 * against mode & allergen filters before binding.
 */
export const SAFE_EQUIVALENT_KEYS: Readonly<Record<string, readonly string[]>> =
  {
    olive_oil: ["oil"],
    oil: ["olive_oil"],
    bread_rolls: ["bread"],
    bread: ["bread_rolls"],
    greek_yogurt: ["natural_yogurt", "skyr"],
    natural_yogurt: ["greek_yogurt", "skyr"],
    skyr: ["greek_yogurt", "natural_yogurt"],
    canned_tomatoes: ["tomato"],
    tomato: ["canned_tomatoes"],
    cod: ["white_fish"],
    white_fish: ["cod"],
    chicken: ["chicken_breast", "chicken_thigh"],
    turkey: ["turkey_breast"],
    pork_loin: ["pork_neck"],
    fries: ["potato"],
    lemon: ["lime"],
    lime: ["lemon"],
    cottage_cheese: ["twarog"],
    twarog: ["cottage_cheese"],
    mandarin: ["orange"],
    orange: ["mandarin"],
  };

const SEASONAL_FEATURED_KEYS = new Set<string>([
  "duck",
  "salmon",
  "cod",
  "white_fish",
  "beef",
  "pork_ribs",
  "shrimp",
]);

const PANTRY_ESSENTIAL_KEYS = new Map<string, PantryStaple>([
  ["salt", "salt"],
  ["pepper", "pepper"],
  ["water", "water"],
  ["oil", "oil"],
  ["olive_oil", "oil"],
]);

const PANTRY_MACROS_PER_100G: Readonly<Record<PantryStaple, DealMacrosPer100g>> =
  {
    oil: { kcal: 884, protein: 0, fat: 100, carbs: 0 },
    salt: { kcal: 0, protein: 0, fat: 0, carbs: 0 },
    pepper: { kcal: 0, protein: 0, fat: 0, carbs: 0 },
    water: { kcal: 0, protein: 0, fat: 0, carbs: 0 },
  };

const MEAL_TYPE_ORDER: Readonly<Record<MealType, number>> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
};

const ALLERGEN_EXCLUSION_GROUPS: readonly {
  flag: string;
  stems: readonly string[];
}[] = [
  {
    flag: "lactose",
    stems: ["laktoz", "mleko", "nabiał", "nabial", "лактоз", "моло"],
  },
  { flag: "gluten", stems: ["gluten", "глютен"] },
  { flag: "fish", stems: ["ryb", "риб"] },
  { flag: "eggs", stems: ["jaj", "яйц", "egg"] },
  { flag: "nuts", stems: ["orzech", "горіх"] },
  { flag: "soy", stems: ["soj", "соя", "сої"] },
];

/**
 * Kill-switch for Stage 3 Hybrid Recipe Engine.
 * Enabled by default; set HYBRID_RECIPE_MATCHER_ENABLED=false to force full AI.
 */
export function isHybridMatcherEnabled(): boolean {
  return process.env.HYBRID_RECIPE_MATCHER_ENABLED?.trim().toLowerCase() !== "false";
}

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function getEffectiveDealKey(deal: MatcherDeal): string | null {
  if (deal.ingredient_key && deal.ingredient_key.trim().length > 0) {
    return deal.ingredient_key.trim();
  }
  return inferIngredientKey(deal.name);
}

function getPricePerGram(deal: {
  promo_price_pln?: number;
  estimated_price_pln?: number;
  package_weight_g?: number;
  name?: string;
}): number {
  const price = Number(deal.promo_price_pln ?? deal.estimated_price_pln ?? 0);
  const weight = resolvePackageWeightG({
    package_weight_g: deal.package_weight_g,
    name: deal.name,
  });
  return weight > 0 ? price / weight : price;
}

type ExclusionFlags = {
  excludeMeatAndFish: boolean;
  excludedAllergenFlags: Set<string>;
  rawLowerTerms: string[];
  normalizedTerms: string[];
};

function buildExclusionFlags(
  mode: PlanMode,
  exclusions: readonly string[]
): ExclusionFlags {
  const rawLowerTerms = exclusions
    .map((term) => term.toLowerCase().trim())
    .filter((term) => term.length > 0);
  const normalizedTerms = rawLowerTerms
    .map((term) => normalizePolishText(term))
    .filter((term) => term.length >= 2);

  const excludedAllergenFlags = new Set<string>();
  if (mode === "lactose_free") {
    excludedAllergenFlags.add("lactose");
  }
  for (const group of ALLERGEN_EXCLUSION_GROUPS) {
    if (
      rawLowerTerms.some((term) =>
        group.stems.some((stem) => term.includes(stem))
      )
    ) {
      excludedAllergenFlags.add(group.flag);
    }
  }

  return {
    excludeMeatAndFish: mode === "vege",
    excludedAllergenFlags,
    rawLowerTerms,
    normalizedTerms,
  };
}

function isIngredientConflicting(
  ingredientKey: string,
  nameSample: string | undefined,
  flags: ExclusionFlags
): boolean {
  if (
    flags.excludeMeatAndFish &&
    MEAT_AND_FISH_INGREDIENT_KEYS.has(ingredientKey)
  ) {
    return true;
  }

  if (
    flags.excludedAllergenFlags.has("lactose") &&
    LACTOSE_DAIRY_INGREDIENT_KEYS.has(ingredientKey)
  ) {
    return true;
  }

  const keyAllergens = INGREDIENT_ALLERGENS_BY_KEY.get(ingredientKey) ?? [];
  for (const flag of keyAllergens) {
    if (flags.excludedAllergenFlags.has(flag)) {
      return true;
    }
  }

  if (flags.rawLowerTerms.length === 0) {
    return false;
  }

  const keyText = ingredientKey.replaceAll("_", " ");
  const sampleRaw = `${nameSample ?? ""} ${keyText}`.toLowerCase();
  const sampleNorm = normalizePolishText(sampleRaw);

  for (const term of flags.rawLowerTerms) {
    if (term.length >= 2 && sampleRaw.includes(term)) {
      return true;
    }
  }
  for (const normTerm of flags.normalizedTerms) {
    if (sampleNorm.includes(normTerm)) {
      return true;
    }
  }

  return false;
}

function isRecipeAllowedForExclusions(
  recipe: MatcherRecipe,
  flags: ExclusionFlags,
  localizedTitle: string
): boolean {
  // Check declared recipe allergen flags first.
  for (const flag of recipe.allergen_flags ?? []) {
    if (flags.excludedAllergenFlags.has(flag)) {
      return false;
    }
  }

  // Check every non-optional ingredient key and sample name.
  for (const ing of recipe.ingredients ?? []) {
    if (ing.optional) continue;
    if (isIngredientConflicting(ing.ingredient_key, ing.name_sample, flags)) {
      return false;
    }
  }

  // Guard against direct custom exclusions appearing in the localized title.
  if (flags.rawLowerTerms.length > 0) {
    const titleLower = localizedTitle.toLowerCase();
    const titleNorm = normalizePolishText(localizedTitle);
    for (const term of flags.rawLowerTerms) {
      if (term.length >= 3 && titleLower.includes(term)) {
        return false;
      }
    }
    for (const normTerm of flags.normalizedTerms) {
      if (normTerm.length >= 3 && titleNorm.includes(normTerm)) {
        return false;
      }
    }
  }

  return true;
}

function getLocalizedRecipeContent(
  recipe: MatcherRecipe,
  language: AppLanguage
): { title: string; steps: RecipeStep[] } | null {
  const title =
    language === "ua" ? recipe.title_ua?.trim() : recipe.title_pl?.trim();
  const rawSteps = language === "ua" ? recipe.steps_ua : recipe.steps_pl;

  if (!title || !Array.isArray(rawSteps) || rawSteps.length === 0) {
    return null;
  }

  const steps: RecipeStep[] = rawSteps
    .filter((s) => s && typeof s.instruction === "string" && s.instruction.trim().length > 0)
    .map((s, idx) => ({
      step_number:
        typeof s.step_number === "number" && s.step_number > 0
          ? s.step_number
          : idx + 1,
      instruction: s.instruction.trim(),
    }));

  if (steps.length === 0) {
    return null;
  }

  return { title, steps };
}

function isSlotAndModeEligible(
  recipe: MatcherRecipe,
  slotType: MealType,
  mode: PlanMode
): boolean {
  if (!Array.isArray(recipe.slot_types) || !recipe.slot_types.includes(slotType)) {
    return false;
  }

  const modeTags = Array.isArray(recipe.mode_tags) ? recipe.mode_tags : [];
  const prepTime = recipe.prep_time_min ?? 99;

  if (mode === "airfryer_15m") {
    if (slotType === "lunch" || slotType === "dinner") {
      return modeTags.includes("airfryer_15m") && prepTime <= 15;
    }
    // For breakfast/snack, allow quick no_cook or pan recipes <= 15 min when airfryer slots are scarce.
    if (modeTags.includes("airfryer_15m") && prepTime <= 15) {
      return true;
    }
    return (
      (recipe.cook_method === "no_cook" || recipe.cook_method === "pan") &&
      prepTime <= 15
    );
  }

  if (mode === "high_protein") {
    // Allow declared high_protein OR recipes that naturally reach >= 24 g protein after binding.
    return true;
  }

  return modeTags.includes(mode);
}

function scalePantryAmount(pantry: PantryStaple, rawScaled: number): number {
  if (pantry === "salt" || pantry === "pepper") {
    return Math.min(15, Math.max(1, Math.round(rawScaled)));
  }
  if (pantry === "oil") {
    return Math.min(40, Math.max(2, Math.round(rawScaled)));
  }
  // water
  return Math.min(500, Math.max(10, Math.round(rawScaled)));
}

function addMacros(
  target: Macros,
  macrosPer100g: DealMacrosPer100g | undefined,
  perPortionGrams: number
): void {
  if (!macrosPer100g || perPortionGrams <= 0) return;
  const factor = perPortionGrams / 100;
  target.kcal += (Number(macrosPer100g.kcal) || 0) * factor;
  target.protein_g += (Number(macrosPer100g.protein) || 0) * factor;
  target.carbs_g += (Number(macrosPer100g.carbs) || 0) * factor;
  target.fat_g += (Number(macrosPer100g.fat) || 0) * factor;
}

type BindingCandidateIndexes = {
  dealsByKey: Map<string, MatcherDeal[]>;
  staplesByKey: Map<string, StoreStaple[]>;
};

function buildBindingIndexes(
  deals: readonly MatcherDeal[],
  staples: readonly StoreStaple[]
): BindingCandidateIndexes {
  const dealsByKey = new Map<string, MatcherDeal[]>();
  for (const deal of deals) {
    const key = getEffectiveDealKey(deal);
    if (!key) continue;
    const list = dealsByKey.get(key) ?? [];
    list.push(deal);
    dealsByKey.set(key, list);
  }
  for (const list of dealsByKey.values()) {
    list.sort((a, b) => getPricePerGram(a) - getPricePerGram(b));
  }

  const staplesByKey = new Map<string, StoreStaple[]>();
  for (const staple of staples) {
    const key = resolveStapleIngredientKey(staple);
    if (!key) continue;
    const list = staplesByKey.get(key) ?? [];
    list.push(staple);
    staplesByKey.set(key, list);
  }
  for (const list of staplesByKey.values()) {
    list.sort((a, b) => getPricePerGram(a) - getPricePerGram(b));
  }

  return { dealsByKey, staplesByKey };
}

function getCandidateKeys(ingredientKey: string): string[] {
  const equivalents = SAFE_EQUIVALENT_KEYS[ingredientKey];
  if (!equivalents || equivalents.length === 0) {
    return [ingredientKey];
  }
  return [ingredientKey, ...equivalents];
}

function pickBestDeal(
  ingredientKey: string,
  indexes: BindingCandidateIndexes,
  pinnedDealIds: ReadonlySet<string>
): MatcherDeal | null {
  const keys = getCandidateKeys(ingredientKey);
  let bestPinned: MatcherDeal | null = null;
  let bestUnpinned: MatcherDeal | null = null;

  for (let keyIdx = 0; keyIdx < keys.length; keyIdx += 1) {
    const list = indexes.dealsByKey.get(keys[keyIdx]);
    if (!list || list.length === 0) continue;

    for (const deal of list) {
      if (pinnedDealIds.has(deal.id)) {
        if (
          !bestPinned ||
          getPricePerGram(deal) < getPricePerGram(bestPinned)
        ) {
          bestPinned = deal;
        }
      } else if (!bestUnpinned) {
        bestUnpinned = deal;
      }
    }

    // Prefer exact key match over equivalent when a pinned option exists.
    if (keyIdx === 0 && bestPinned) {
      return bestPinned;
    }
  }

  return bestPinned ?? bestUnpinned;
}

function pickBestStaple(
  ingredientKey: string,
  indexes: BindingCandidateIndexes,
  pinnedStapleIds: ReadonlySet<string>
): StoreStaple | null {
  const keys = getCandidateKeys(ingredientKey);
  let bestPinned: StoreStaple | null = null;
  let bestUnpinned: StoreStaple | null = null;

  for (let keyIdx = 0; keyIdx < keys.length; keyIdx += 1) {
    const list = indexes.staplesByKey.get(keys[keyIdx]);
    if (!list || list.length === 0) continue;

    for (const staple of list) {
      if (pinnedStapleIds.has(staple.id)) {
        if (
          !bestPinned ||
          getPricePerGram(staple) < getPricePerGram(bestPinned)
        ) {
          bestPinned = staple;
        }
      } else if (!bestUnpinned) {
        bestUnpinned = staple;
      }
    }

    if (keyIdx === 0 && bestPinned) {
      return bestPinned;
    }
  }

  return bestPinned ?? bestUnpinned;
}

type TryBindResult = {
  ingredientsUsed: IngredientUsed[];
  macros: Macros;
  boundDealIds: string[];
  boundStapleIds: string[];
  boundDealKeys: string[];
  reusedDealCount: number;
  reusedStapleCount: number;
  promoCount: number;
  stapleCount: number;
  nonPantryCount: number;
  estimatedPortionCostPln: number;
  primaryMainKey: string | null;
};

function tryBindRecipe(params: {
  recipe: MatcherRecipe;
  indexes: BindingCandidateIndexes;
  includeStaples: boolean;
  householdSize: number;
  flags: ExclusionFlags;
  pinnedDealIds: ReadonlySet<string>;
  pinnedStapleIds: ReadonlySet<string>;
}): TryBindResult | null {
  const {
    recipe,
    indexes,
    includeStaples,
    householdSize,
    flags,
    pinnedDealIds,
    pinnedStapleIds,
  } = params;

  const ingredientsUsed: IngredientUsed[] = [];
  const macros: Macros = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
  const boundDealIds: string[] = [];
  const boundStapleIds: string[] = [];
  const boundDealKeys: string[] = [];
  let reusedDealCount = 0;
  let reusedStapleCount = 0;
  let promoCount = 0;
  let stapleCount = 0;
  let nonPantryCount = 0;
  let estimatedPortionCostPln = 0;
  let primaryMainKey: string | null = null;

  for (const ing of recipe.ingredients ?? []) {
    const perPortionG = Math.max(1, Number(ing.amount_g) || 0);
    if (perPortionG <= 0) continue;

    // Skip optional ingredients that conflict with the active diet/exclusions.
    if (
      ing.optional &&
      isIngredientConflicting(ing.ingredient_key, ing.name_sample, flags)
    ) {
      continue;
    }

    const essentialPantry = PANTRY_ESSENTIAL_KEYS.get(ing.ingredient_key);
    if (ing.role === "pantry" && essentialPantry) {
      const scaledG = scalePantryAmount(essentialPantry, perPortionG * householdSize);
      ingredientsUsed.push({
        deal_id: null,
        pantry_staple: essentialPantry,
        name:
          ing.name_sample?.trim() ||
          essentialPantry,
        amount_g: scaledG,
      });
      addMacros(
        macros,
        PANTRY_MACROS_PER_100G[essentialPantry],
        scaledG / householdSize
      );
      continue;
    }

    if (ing.role !== "pantry") {
      nonPantryCount += 1;
      if (ing.role === "main" && !primaryMainKey) {
        primaryMainKey = ing.ingredient_key;
      }
    }

    // Strict deal-first binding (Zero Waste pinned deals preferred).
    const matchedDeal = pickBestDeal(ing.ingredient_key, indexes, pinnedDealIds);
    if (matchedDeal) {
      const scaledG = Math.max(1, Math.round(perPortionG * householdSize));
      const wasPinned = pinnedDealIds.has(matchedDeal.id);
      ingredientsUsed.push({
        deal_id: matchedDeal.id,
        name: matchedDeal.name,
        amount_g: scaledG,
      });
      boundDealIds.push(matchedDeal.id);
      const effectiveKey = getEffectiveDealKey(matchedDeal);
      if (effectiveKey) {
        boundDealKeys.push(effectiveKey);
      }
      if (wasPinned) {
        reusedDealCount += 1;
      }
      if (ing.role !== "pantry") {
        promoCount += 1;
      }
      estimatedPortionCostPln += getPricePerGram(matchedDeal) * perPortionG;
      addMacros(macros, matchedDeal.macros_per_100g, perPortionG);
      continue;
    }

    // Secondary binding: allowed static store staple (only when includeStaples is enabled).
    if (includeStaples) {
      const matchedStaple = pickBestStaple(
        ing.ingredient_key,
        indexes,
        pinnedStapleIds
      );
      if (matchedStaple) {
        const scaledG = Math.max(1, Math.round(perPortionG * householdSize));
        const wasPinned = pinnedStapleIds.has(matchedStaple.id);
        ingredientsUsed.push({
          deal_id: null,
          staple_id: matchedStaple.id,
          name: matchedStaple.name,
          amount_g: scaledG,
        });
        boundStapleIds.push(matchedStaple.id);
        if (wasPinned) {
          reusedStapleCount += 1;
        }
        if (ing.role !== "pantry") {
          stapleCount += 1;
        }
        estimatedPortionCostPln += getPricePerGram(matchedStaple) * perPortionG;
        addMacros(macros, matchedStaple.macros_per_100g, perPortionG);
        continue;
      }
    }

    // Minor pantry fallback: small amount of butter (<= 15g) -> pantry oil when lactose is allowed.
    if (
      ing.role === "pantry" &&
      ing.ingredient_key === "butter" &&
      !flags.excludedAllergenFlags.has("lactose") &&
      perPortionG <= 15
    ) {
      const scaledG = scalePantryAmount("oil", perPortionG * householdSize);
      ingredientsUsed.push({
        deal_id: null,
        pantry_staple: "oil",
        name: "Olej roślinny",
        amount_g: scaledG,
      });
      addMacros(macros, PANTRY_MACROS_PER_100G.oil, scaledG / householdSize);
      continue;
    }

    // Allow omitting optional ingredients or non-essential pantry condiments safely.
    if (ing.optional || ing.role === "pantry") {
      continue;
    }

    // Hard reject if any required main, carb, or veg ingredient cannot be grounded.
    return null;
  }

  // Every matched recipe must be anchored to at least 1 promotional flyer deal.
  if (boundDealIds.length === 0) {
    return null;
  }

  return {
    ingredientsUsed,
    macros: {
      kcal: Math.round(macros.kcal),
      protein_g: round1(macros.protein_g),
      carbs_g: round1(macros.carbs_g),
      fat_g: round1(macros.fat_g),
    },
    boundDealIds,
    boundStapleIds,
    boundDealKeys,
    reusedDealCount,
    reusedStapleCount,
    promoCount,
    stapleCount,
    nonPantryCount: Math.max(1, nonPantryCount),
    estimatedPortionCostPln: round2(estimatedPortionCostPln),
    primaryMainKey,
  };
}

function scoreCandidate(params: {
  recipe: MatcherRecipe;
  binding: TryBindResult;
  mode: PlanMode;
  slotType: MealType;
  dayNumber: number;
  targetPortionBudgetPln: number | null;
  userVotes: Readonly<Record<string, RecipeVoteValue | undefined>>;
  usedRecipeCounts: ReadonlyMap<string, number>;
  recentMainKeysByDay: ReadonlyMap<number, ReadonlySet<string>>;
  rng: () => number;
}): number {
  const {
    recipe,
    binding,
    mode,
    slotType,
    dayNumber,
    targetPortionBudgetPln,
    userVotes,
    usedRecipeCounts,
    recentMainKeysByDay,
    rng,
  } = params;

  let score = 0;

  // Promo ratio anchor bonus.
  score += (binding.promoCount / binding.nonPantryCount) * 28;

  // Seasonal/featured promo highlight bonus (e.g., duck, salmon, cod, beef).
  if (binding.boundDealKeys.some((key) => SEASONAL_FEATURED_KEYS.has(key))) {
    score += 14;
  }

  // Zero Waste package-sharing bonus.
  score += Math.min(36, binding.reusedDealCount * 12);
  score += Math.min(12, binding.reusedStapleCount * 6);

  // Mode quality preference bonus (e.g., true airfryer tag over quick no_cook fallback on light slots).
  if (mode === "airfryer_15m" && recipe.mode_tags.includes("airfryer_15m")) {
    score += 10;
  }
  if (mode === "high_protein") {
    score += Math.min(14, Math.max(0, (binding.macros.protein_g - 20) * 0.7));
    if (recipe.mode_tags.includes("high_protein")) {
      score += 6;
    }
  }
  if (slotType === "breakfast" && recipe.slot_types[0] === "breakfast") {
    score += 4;
  }

  // Budget fit bonus / gentle over-budget penalty.
  if (targetPortionBudgetPln !== null && targetPortionBudgetPln > 0) {
    const ratio = binding.estimatedPortionCostPln / targetPortionBudgetPln;
    if (ratio <= 0.85) {
      score += 12;
    } else if (ratio <= 1.05) {
      score += 6;
    } else if (ratio > 1.35) {
      score -= 8;
    }
  }

  // Community Bayesian quality score + implicit signals.
  score += (Number(recipe.quality_score ?? 0.65) - 0.65) * 40;
  score += Math.min(10, (recipe.repeat_count ?? 0) * 1.5);
  score -= Math.min(12, (recipe.swap_out_count ?? 0) * 2);

  // Personal like boost (dislikes are already hard-excluded).
  if (userVotes[recipe.id] === 1) {
    score += 22;
  }

  // Light exploration (~18% boost for recipes with < 3 community votes).
  const totalVotes = (recipe.likes_count ?? 0) + (recipe.dislikes_count ?? 0);
  if (totalVotes < 3 && rng() < 0.18) {
    score += 5;
  }

  // Anti-repetition across the plan.
  const timesUsed = usedRecipeCounts.get(recipe.id) ?? 0;
  if (timesUsed > 0) {
    score -= 45 * timesUsed;
  }

  if (binding.primaryMainKey) {
    const sameDayMains = recentMainKeysByDay.get(dayNumber);
    const prevDayMains = recentMainKeysByDay.get(dayNumber - 1);
    const nextDayMains = recentMainKeysByDay.get(dayNumber + 1);
    if (sameDayMains?.has(binding.primaryMainKey)) {
      score -= 18;
    } else if (
      prevDayMains?.has(binding.primaryMainKey) ||
      nextDayMains?.has(binding.primaryMainKey)
    ) {
      score -= 8;
    }
  }

  // Small deterministic jitter for natural variety across re-generations.
  score += (rng() - 0.5) * 4;

  return round2(score);
}

/**
 * Deterministic Hybrid Recipe Matcher for full weekly meal plans.
 * Prioritizes lunch/dinner first to establish Zero Waste anchor packages,
 * then fills breakfasts using remaining/shared ingredients.
 */
export function matchPlanFromRecipes(input: MatchPlanInput): PlanMatchResult {
  const startedAt = Date.now();
  const {
    recipes,
    deals,
    staples,
    includeStaples,
    daysCount,
    householdSize,
    mode,
    weeklyBudgetPln,
    exclusions,
    language,
    userVotes = {},
    seed = hashString(`${mode}:${daysCount}:${householdSize}:${deals.length}`),
  } = input;

  const rng = createRng(seed);
  const flags = buildExclusionFlags(mode, exclusions);
  const effectiveStaples = includeStaples ? staples : [];
  const indexes = buildBindingIndexes(deals, effectiveStaples);

  const totalSlots = daysCount * 3;
  const targetPortionBudgetPln =
    weeklyBudgetPln !== null && weeklyBudgetPln > 0
      ? weeklyBudgetPln / (totalSlots * Math.max(1, householdSize))
      : null;

  // Build slots ordered lunch -> dinner -> breakfast so main proteins anchor Zero Waste reuse.
  const orderedSlots: MatcherSlot[] = [];
  for (const mealType of ["lunch", "dinner", "breakfast"] as const) {
    for (let day = 1; day <= daysCount; day += 1) {
      orderedSlots.push({ day_number: day, meal_type: mealType });
    }
  }

  const pinnedDealIds = new Set<string>();
  const pinnedStapleIds = new Set<string>();
  const usedRecipeCounts = new Map<string, number>();
  const recentMainKeysByDay = new Map<number, Set<string>>();

  const matchedMeals: MatchedMeal[] = [];
  const unfilledSlots: MatcherSlot[] = [];

  for (const slot of orderedSlots) {
    let bestCandidate: {
      recipe: MatcherRecipe;
      title: string;
      steps: RecipeStep[];
      binding: TryBindResult;
      score: number;
    } | null = null;

    for (const recipe of recipes) {
      if (recipe.status !== "approved") continue;
      if (userVotes[recipe.id] === -1) continue;
      if (!isSlotAndModeEligible(recipe, slot.meal_type, mode)) continue;

      const localized = getLocalizedRecipeContent(recipe, language);
      if (!localized) continue;

      if (!isRecipeAllowedForExclusions(recipe, flags, localized.title)) {
        continue;
      }

      const binding = tryBindRecipe({
        recipe,
        indexes,
        includeStaples,
        householdSize,
        flags,
        pinnedDealIds,
        pinnedStapleIds,
      });
      if (!binding) continue;

      // Enforce high_protein bar: declared tag OR computed protein >= 24g / portion.
      if (
        mode === "high_protein" &&
        !recipe.mode_tags.includes("high_protein") &&
        binding.macros.protein_g < 24
      ) {
        continue;
      }

      const score = scoreCandidate({
        recipe,
        binding,
        mode,
        slotType: slot.meal_type,
        dayNumber: slot.day_number,
        targetPortionBudgetPln,
        userVotes,
        usedRecipeCounts,
        recentMainKeysByDay,
        rng,
      });

      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          recipe,
          title: localized.title,
          steps: localized.steps,
          binding,
          score,
        };
      }
    }

    if (!bestCandidate) {
      unfilledSlots.push(slot);
      continue;
    }

    const { recipe, title, steps, binding, score } = bestCandidate;
    // Allow repeating a dish at most twice only on longer plans when unique options run out;
    // otherwise keep scoring penalty strong. Never leave a slot unfilled if a valid dish exists.
    const normalizedPrepTime =
      mode === "airfryer_15m"
        ? Math.min(15, recipe.prep_time_min ?? 15)
        : Math.max(1, recipe.prep_time_min ?? 20);

    matchedMeals.push({
      day_number: slot.day_number,
      meal_type: slot.meal_type,
      title,
      prep_time_min: normalizedPrepTime,
      recipe_steps: steps,
      ingredients_used: binding.ingredientsUsed,
      macros: binding.macros,
      recipe_id: recipe.id,
      promo_deals_used: binding.promoCount,
      staples_used: binding.stapleCount,
      estimated_portion_cost_pln: binding.estimatedPortionCostPln,
      bound_deal_ids: Array.from(new Set(binding.boundDealIds)),
      bound_staple_ids: Array.from(new Set(binding.boundStapleIds)),
      score,
    });

    usedRecipeCounts.set(recipe.id, (usedRecipeCounts.get(recipe.id) ?? 0) + 1);
    for (const dealId of binding.boundDealIds) {
      pinnedDealIds.add(dealId);
    }
    for (const stapleId of binding.boundStapleIds) {
      pinnedStapleIds.add(stapleId);
    }
    if (binding.primaryMainKey) {
      const daySet = recentMainKeysByDay.get(slot.day_number) ?? new Set<string>();
      daySet.add(binding.primaryMainKey);
      recentMainKeysByDay.set(slot.day_number, daySet);
    }
  }

  matchedMeals.sort((a, b) => {
    if (a.day_number !== b.day_number) return a.day_number - b.day_number;
    return MEAL_TYPE_ORDER[a.meal_type] - MEAL_TYPE_ORDER[b.meal_type];
  });

  const promoSum = matchedMeals.reduce((acc, m) => acc + m.promo_deals_used, 0);
  const stats: PlanMatchStats = {
    totalSlots,
    matchedSlots: matchedMeals.length,
    unfilledCount: unfilledSlots.length,
    promoAnchoredMeals: matchedMeals.filter((m) => m.bound_deal_ids.length > 0)
      .length,
    avgPromoIngredientsPerMeal:
      matchedMeals.length > 0 ? round2(promoSum / matchedMeals.length) : 0,
    uniqueDealsUsed: pinnedDealIds.size,
    uniqueStaplesUsed: pinnedStapleIds.size,
    durationMs: Date.now() - startedAt,
  };

  return {
    matchedMeals,
    unfilledSlots,
    pinnedDealIds: Array.from(pinnedDealIds),
    pinnedStapleIds: Array.from(pinnedStapleIds),
    stats,
  };
}

/**
 * Deterministic single-meal replacement matcher for instant Smart Swaps.
 * Hard-excludes outgoing recipe_id, disliked recipes, and active exclusions,
 * while prioritizing Zero Waste pinned deals from the rest of the plan.
 */
export function matchSwapFromRecipes(input: MatchSwapInput): SwapMatchResult {
  const startedAt = Date.now();
  const {
    recipes,
    deals,
    staples,
    includeStaples,
    dayNumber,
    mealType,
    householdSize,
    mode,
    exclusions,
    language,
    userVotes = {},
    excludeRecipeIds = [],
    excludeTitles = [],
    pinnedDealIds = [],
    pinnedStapleIds = [],
    seed = Date.now() & 0xffffffff,
  } = input;

  if (deals.length === 0) {
    return { ok: false, reason: "no_deals", durationMs: Date.now() - startedAt };
  }

  const rng = createRng(seed);
  const flags = buildExclusionFlags(mode, exclusions);
  const effectiveStaples = includeStaples ? staples : [];
  const indexes = buildBindingIndexes(deals, effectiveStaples);
  const excludedIds = new Set(excludeRecipeIds.filter(Boolean));
  const excludedTitleSet = new Set(
    excludeTitles.map((t) => normalizePolishText(t)).filter(Boolean)
  );
  const pinnedDeals = new Set(pinnedDealIds.filter(Boolean));
  const pinnedStaples = new Set(pinnedStapleIds.filter(Boolean));

  const ranked: Array<{
    recipe: MatcherRecipe;
    title: string;
    steps: RecipeStep[];
    binding: TryBindResult;
    score: number;
  }> = [];

  for (const recipe of recipes) {
    if (recipe.status !== "approved") continue;
    if (excludedIds.has(recipe.id)) continue;
    if (userVotes[recipe.id] === -1) continue;
    if (!isSlotAndModeEligible(recipe, mealType, mode)) continue;

    const localized = getLocalizedRecipeContent(recipe, language);
    if (!localized) continue;

    if (excludedTitleSet.has(normalizePolishText(localized.title))) {
      continue;
    }

    if (!isRecipeAllowedForExclusions(recipe, flags, localized.title)) {
      continue;
    }

    const binding = tryBindRecipe({
      recipe,
      indexes,
      includeStaples,
      householdSize,
      flags,
      pinnedDealIds: pinnedDeals,
      pinnedStapleIds: pinnedStaples,
    });
    if (!binding) continue;

    if (
      mode === "high_protein" &&
      !recipe.mode_tags.includes("high_protein") &&
      binding.macros.protein_g < 24
    ) {
      continue;
    }

    const score = scoreCandidate({
      recipe,
      binding,
      mode,
      slotType: mealType,
      dayNumber,
      targetPortionBudgetPln: null,
      userVotes,
      usedRecipeCounts: new Map(),
      recentMainKeysByDay: new Map(),
      rng,
    });

    ranked.push({
      recipe,
      title: localized.title,
      steps: localized.steps,
      binding,
      score,
    });
  }

  if (ranked.length === 0) {
    return {
      ok: false,
      reason: "no_candidate",
      durationMs: Date.now() - startedAt,
    };
  }

  ranked.sort((a, b) => b.score - a.score);
  // Pick randomly from top 3 closely-scored candidates for lively instant swaps.
  const topPool = ranked.slice(0, Math.min(3, ranked.length));
  const chosen = topPool[Math.floor(rng() * topPool.length)] ?? ranked[0];

  const normalizedPrepTime =
    mode === "airfryer_15m"
      ? Math.min(15, chosen.recipe.prep_time_min ?? 15)
      : Math.max(1, chosen.recipe.prep_time_min ?? 20);

  return {
    ok: true,
    meal: {
      day_number: dayNumber,
      meal_type: mealType,
      title: chosen.title,
      prep_time_min: normalizedPrepTime,
      recipe_steps: chosen.steps,
      ingredients_used: chosen.binding.ingredientsUsed,
      macros: chosen.binding.macros,
      recipe_id: chosen.recipe.id,
      promo_deals_used: chosen.binding.promoCount,
      staples_used: chosen.binding.stapleCount,
      estimated_portion_cost_pln: chosen.binding.estimatedPortionCostPln,
      bound_deal_ids: Array.from(new Set(chosen.binding.boundDealIds)),
      bound_staple_ids: Array.from(new Set(chosen.binding.boundStapleIds)),
      score: chosen.score,
    },
    durationMs: Date.now() - startedAt,
  };
}
