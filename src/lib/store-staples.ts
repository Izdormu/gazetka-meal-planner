import {
  inferIngredientKey,
  normalizePolishText,
} from "@/lib/recipes/ingredient-keys";
import type { PlanMode } from "@/types/database";

export type StoreStaple = {
  id: string;
  ingredient_key: string;
  name: string;
  category: string;
  package_weight_g: number;
  estimated_price_pln: number;
  macros_per_100g: {
    kcal: number;
    protein: number;
    fat: number;
    carbs: number;
  };
  allergen_tags: readonly string[];
};

/**
 * Static catalog of everyday Polish grocery staples used when the user enables
 * the optional "Gazetka + podstawowe produkty" mode. Prices and weights are
 * realistic whole-package retail estimates (not promotional flyer deals).
 */
export const STORE_STAPLES: readonly StoreStaple[] = [
  {
    id: "staple_eggs_10",
    ingredient_key: "eggs",
    name: "Jaja ściółkowe M (10 szt.)",
    category: "Nabiał i jaja",
    package_weight_g: 600,
    estimated_price_pln: 9.99,
    macros_per_100g: { kcal: 143, protein: 12.6, fat: 9.5, carbs: 0.7 },
    allergen_tags: ["jaja"],
  },
  {
    id: "staple_white_rice_400g",
    ingredient_key: "rice",
    name: "Ryż biały (4×100 g)",
    category: "Produkty sypkie i spiżarnia",
    package_weight_g: 400,
    estimated_price_pln: 3.99,
    macros_per_100g: { kcal: 344, protein: 6.7, fat: 0.7, carbs: 78.9 },
    allergen_tags: [],
  },
  {
    id: "staple_pasta_500g",
    ingredient_key: "pasta",
    name: "Makaron pszenny (500 g)",
    category: "Produkty sypkie i spiżarnia",
    package_weight_g: 500,
    estimated_price_pln: 4.49,
    macros_per_100g: { kcal: 350, protein: 12.0, fat: 1.5, carbs: 71.0 },
    allergen_tags: ["gluten"],
  },
  {
    id: "staple_potatoes_1kg",
    ingredient_key: "potato",
    name: "Ziemniaki jadalne (1 kg)",
    category: "Warzywa i owoce",
    package_weight_g: 1000,
    estimated_price_pln: 3.49,
    macros_per_100g: { kcal: 77, protein: 2.0, fat: 0.1, carbs: 17.5 },
    allergen_tags: [],
  },
  {
    id: "staple_oats_500g",
    ingredient_key: "oats",
    name: "Płatki owsiane górskie (500 g)",
    category: "Produkty sypkie i spiżarnia",
    package_weight_g: 500,
    estimated_price_pln: 4.29,
    macros_per_100g: { kcal: 379, protein: 13.2, fat: 6.5, carbs: 67.7 },
    allergen_tags: ["gluten"],
  },
  {
    id: "staple_onion_1kg",
    ingredient_key: "onion",
    name: "Cebula żółta (1 kg)",
    category: "Warzywa i owoce",
    package_weight_g: 1000,
    estimated_price_pln: 3.99,
    macros_per_100g: { kcal: 40, protein: 1.1, fat: 0.1, carbs: 9.3 },
    allergen_tags: [],
  },
  {
    id: "staple_carrot_1kg",
    ingredient_key: "carrot",
    name: "Marchew (1 kg)",
    category: "Warzywa i owoce",
    package_weight_g: 1000,
    estimated_price_pln: 3.99,
    macros_per_100g: { kcal: 41, protein: 0.9, fat: 0.2, carbs: 9.6 },
    allergen_tags: [],
  },
  {
    id: "staple_natural_yogurt_400g",
    ingredient_key: "natural_yogurt",
    name: "Jogurt naturalny (400 g)",
    category: "Nabiał i jaja",
    package_weight_g: 400,
    estimated_price_pln: 3.49,
    macros_per_100g: { kcal: 61, protein: 4.3, fat: 3.0, carbs: 4.7 },
    allergen_tags: ["laktoza"],
  },
  {
    id: "staple_bread_500g",
    ingredient_key: "bread",
    name: "Chleb pszenno-żytni (500 g)",
    category: "Pieczywo",
    package_weight_g: 500,
    estimated_price_pln: 4.99,
    macros_per_100g: { kcal: 245, protein: 7.5, fat: 1.4, carbs: 49.0 },
    allergen_tags: ["gluten"],
  },
  {
    id: "staple_tortilla_250g",
    ingredient_key: "tortilla",
    name: "Placki tortilla pszenne (4 szt.)",
    category: "Pieczywo",
    package_weight_g: 250,
    estimated_price_pln: 5.49,
    macros_per_100g: { kcal: 312, protein: 8.5, fat: 7.4, carbs: 52.0 },
    allergen_tags: ["gluten"],
  },
  {
    id: "staple_canned_tomatoes_400g",
    ingredient_key: "canned_tomatoes",
    name: "Pomidory krojone w puszce (400 g)",
    category: "Produkty sypkie i spiżarnia",
    package_weight_g: 400,
    estimated_price_pln: 4.49,
    macros_per_100g: { kcal: 24, protein: 1.2, fat: 0.2, carbs: 4.2 },
    allergen_tags: [],
  },
  {
    id: "staple_garlic_100g",
    ingredient_key: "garlic",
    name: "Czosnek świeży (2 główki)",
    category: "Warzywa i owoce",
    package_weight_g: 100,
    estimated_price_pln: 3.99,
    macros_per_100g: { kcal: 149, protein: 6.4, fat: 0.5, carbs: 33.1 },
    allergen_tags: [],
  },
  {
    id: "staple_bananas_1kg",
    ingredient_key: "banana",
    name: "Banany (1 kg)",
    category: "Warzywa i owoce",
    package_weight_g: 1000,
    estimated_price_pln: 6.99,
    macros_per_100g: { kcal: 89, protein: 1.1, fat: 0.3, carbs: 22.8 },
    allergen_tags: [],
  },
  {
    id: "staple_twarog_250g",
    ingredient_key: "twarog",
    name: "Twaróg półtłusty (250 g)",
    category: "Nabiał i jaja",
    package_weight_g: 250,
    estimated_price_pln: 4.99,
    macros_per_100g: { kcal: 133, protein: 18.7, fat: 4.7, carbs: 3.7 },
    allergen_tags: ["laktoza"],
  },
  {
    id: "staple_buckwheat_400g",
    ingredient_key: "buckwheat",
    name: "Kasza gryczana (4×100 g)",
    category: "Produkty sypkie i spiżarnia",
    package_weight_g: 400,
    estimated_price_pln: 5.49,
    macros_per_100g: { kcal: 343, protein: 13.3, fat: 3.4, carbs: 71.5 },
    allergen_tags: [],
  },
  {
    id: "staple_frozen_veggies_450g",
    ingredient_key: "frozen_veg_mix",
    name: "Mieszanka warzywna na patelnię (450 g)",
    category: "Warzywa i owoce",
    package_weight_g: 450,
    estimated_price_pln: 5.99,
    macros_per_100g: { kcal: 42, protein: 2.0, fat: 0.4, carbs: 7.5 },
    allergen_tags: [],
  },
] as const;

export const STORE_STAPLES_BY_ID: ReadonlyMap<string, StoreStaple> = new Map(
  STORE_STAPLES.map((staple) => [staple.id, staple])
);

const stapleIngredientKeyCache = new Map<string, string | null>();

export function getStoreStapleById(id: string): StoreStaple | undefined {
  return STORE_STAPLES_BY_ID.get(id);
}

/**
 * Resolves the canonical ingredient_key for a store staple using its explicit
 * field first and falling back to inferIngredientKey() (cached in memory).
 */
export function resolveStapleIngredientKey(staple: StoreStaple): string | null {
  if (staple.ingredient_key) {
    return staple.ingredient_key;
  }
  const cached = stapleIngredientKeyCache.get(staple.id);
  if (cached !== undefined) {
    return cached;
  }
  const inferred = inferIngredientKey(staple.name);
  stapleIngredientKeyCache.set(staple.id, inferred);
  return inferred;
}

function exclusionsMatchStems(
  exclusions: readonly string[],
  stems: readonly string[]
): boolean {
  return exclusions.some((term) => stems.some((stem) => term.includes(stem)));
}

/**
 * Returns basic store staples filtered by user exclusions and active mode
 * (e.g., excludes lactose-containing dairy when mode is lactose_free or when
 * PL/UA dairy, egg, or gluten synonyms are excluded).
 */
export function getAvailableStoreStaples(
  normalizedExclusions: readonly string[],
  mode: PlanMode
): StoreStaple[] {
  const lowerExclusions = normalizedExclusions.map((term) =>
    term.toLowerCase().trim()
  );

  const excludeLactose =
    mode === "lactose_free" ||
    exclusionsMatchStems(lowerExclusions, [
      "laktoz",
      "mleko",
      "nabiał",
      "nabial",
      "лактоз",
      "моло",
    ]);
  const excludeEggs = exclusionsMatchStems(lowerExclusions, [
    "jaj",
    "яйц",
    "egg",
  ]);
  const excludeGluten = exclusionsMatchStems(lowerExclusions, [
    "gluten",
    "глютен",
  ]);

  return STORE_STAPLES.filter((staple) => {
    if (excludeLactose && staple.allergen_tags.includes("laktoza")) {
      return false;
    }
    if (excludeEggs && staple.allergen_tags.includes("jaja")) {
      return false;
    }
    if (excludeGluten && staple.allergen_tags.includes("gluten")) {
      return false;
    }

    if (lowerExclusions.length === 0) {
      return true;
    }

    const haystackRaw = [
      staple.name,
      staple.category,
      staple.ingredient_key,
      ...staple.allergen_tags,
    ]
      .join(" ")
      .toLowerCase();
    const haystackNormalized = normalizePolishText(haystackRaw);

    return !lowerExclusions.some((term) => {
      if (!term) return false;
      if (haystackRaw.includes(term)) return true;
      const normTerm = normalizePolishText(term);
      return normTerm.length >= 2 && haystackNormalized.includes(normTerm);
    });
  });
}
