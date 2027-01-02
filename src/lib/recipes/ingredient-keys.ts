import type { RecipeIngredientRole } from "@/types/database";

/**
 * Normalizes Polish strings for deterministic matching:
 * lowercase, ł -> l, strip combining diacritics, collapse punctuation/spaces.
 */
export function normalizePolishText(input: string): string {
  return input
    .toLowerCase()
    .replaceAll("ł", "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type IngredientKeyDefinition = {
  key: string;
  role: RecipeIngredientRole;
  allergens: readonly string[];
  isMeatOrFish?: boolean;
  isLactoseDairy?: boolean;
};

/**
 * Canonical registry of ingredient_keys supported by GazetkaPlan's recipe library,
 * seed validator, deal tagger, and /admin/recipes editor.
 */
export const INGREDIENT_KEY_DEFINITIONS: readonly IngredientKeyDefinition[] = [
  // Poultry
  { key: "chicken_breast", role: "main", allergens: [], isMeatOrFish: true },
  { key: "chicken_thigh", role: "main", allergens: [], isMeatOrFish: true },
  { key: "chicken_wings", role: "main", allergens: [], isMeatOrFish: true },
  { key: "chicken", role: "main", allergens: [], isMeatOrFish: true },
  { key: "turkey_breast", role: "main", allergens: [], isMeatOrFish: true },
  { key: "turkey", role: "main", allergens: [], isMeatOrFish: true },
  { key: "duck", role: "main", allergens: [], isMeatOrFish: true },

  // Pork, beef & deli
  { key: "pork_ribs", role: "main", allergens: [], isMeatOrFish: true },
  { key: "pork_loin", role: "main", allergens: [], isMeatOrFish: true },
  { key: "pork_neck", role: "main", allergens: [], isMeatOrFish: true },
  { key: "pork_mince", role: "main", allergens: [], isMeatOrFish: true },
  { key: "beef", role: "main", allergens: [], isMeatOrFish: true },
  { key: "bacon", role: "main", allergens: [], isMeatOrFish: true },
  { key: "salami", role: "main", allergens: [], isMeatOrFish: true },
  { key: "sausage", role: "main", allergens: [], isMeatOrFish: true },
  { key: "ham", role: "main", allergens: [], isMeatOrFish: true },

  // Fish & seafood
  { key: "salmon", role: "main", allergens: ["fish"], isMeatOrFish: true },
  { key: "cod", role: "main", allergens: ["fish"], isMeatOrFish: true },
  { key: "tuna", role: "main", allergens: ["fish"], isMeatOrFish: true },
  { key: "mackerel", role: "main", allergens: ["fish"], isMeatOrFish: true },
  { key: "trout", role: "main", allergens: ["fish"], isMeatOrFish: true },
  { key: "herring", role: "main", allergens: ["fish"], isMeatOrFish: true },
  { key: "white_fish", role: "main", allergens: ["fish"], isMeatOrFish: true },
  { key: "shrimp", role: "main", allergens: ["fish"], isMeatOrFish: true },

  // Eggs & plant proteins
  { key: "eggs", role: "main", allergens: ["eggs"] },
  { key: "tofu", role: "main", allergens: ["soy"] },
  { key: "hummus", role: "main", allergens: [] },

  // Dairy & plant alternatives
  { key: "twarog", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "cottage_cheese", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "cream_cheese", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "soft_cheese", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "halloumi", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "skyr", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "greek_yogurt", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "natural_yogurt", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "kefir", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "mozzarella", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "feta", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "yellow_cheese", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "lactose_free_milk", role: "main", allergens: [] },
  { key: "coconut_milk", role: "pantry", allergens: [] },
  { key: "plant_milk", role: "carb", allergens: [] },
  { key: "milk", role: "main", allergens: ["lactose"], isLactoseDairy: true },
  { key: "butter", role: "pantry", allergens: ["lactose"], isLactoseDairy: true },
  { key: "cream", role: "pantry", allergens: ["lactose"], isLactoseDairy: true },

  // Legumes
  { key: "chickpeas", role: "main", allergens: [] },
  { key: "lentils", role: "main", allergens: [] },
  { key: "green_beans", role: "veg", allergens: [] },
  { key: "beans", role: "main", allergens: [] },
  { key: "peas", role: "veg", allergens: [] },
  { key: "corn", role: "veg", allergens: [] },

  // Carbs, grains & bakery
  { key: "fries", role: "carb", allergens: [] },
  { key: "sweet_potato", role: "carb", allergens: [] },
  { key: "potato", role: "carb", allergens: [] },
  { key: "rice", role: "carb", allergens: [] },
  { key: "buckwheat", role: "carb", allergens: [] },
  { key: "millet", role: "carb", allergens: [] },
  { key: "barley", role: "carb", allergens: [] },
  { key: "couscous", role: "carb", allergens: ["gluten"] },
  { key: "quinoa", role: "carb", allergens: [] },
  { key: "pasta", role: "carb", allergens: ["gluten"] },
  { key: "oats", role: "carb", allergens: ["gluten"] },
  { key: "tortilla", role: "carb", allergens: ["gluten"] },
  { key: "bread_rolls", role: "carb", allergens: ["gluten"] },
  { key: "bread", role: "carb", allergens: ["gluten"] },
  { key: "puff_pastry", role: "carb", allergens: ["gluten"] },
  { key: "pancakes", role: "carb", allergens: ["gluten", "eggs", "lactose"], isLactoseDairy: true },

  // Vegetables
  { key: "canned_tomatoes", role: "veg", allergens: [] },
  { key: "tomato", role: "veg", allergens: [] },
  { key: "broccoli", role: "veg", allergens: [] },
  { key: "cauliflower", role: "veg", allergens: [] },
  { key: "zucchini", role: "veg", allergens: [] },
  { key: "chili_pepper", role: "veg", allergens: [] },
  { key: "bell_pepper", role: "veg", allergens: [] },
  { key: "onion", role: "veg", allergens: [] },
  { key: "garlic", role: "veg", allergens: [] },
  { key: "carrot", role: "veg", allergens: [] },
  { key: "cabbage", role: "veg", allergens: [] },
  { key: "spinach", role: "veg", allergens: [] },
  { key: "cucumber", role: "veg", allergens: [] },
  { key: "lettuce", role: "veg", allergens: [] },
  { key: "mushrooms", role: "veg", allergens: [] },
  { key: "celery", role: "veg", allergens: [] },
  { key: "leek", role: "veg", allergens: [] },
  { key: "beetroot", role: "veg", allergens: [] },
  { key: "eggplant", role: "veg", allergens: [] },
  { key: "pumpkin", role: "veg", allergens: [] },
  { key: "olives", role: "veg", allergens: [] },
  { key: "frozen_veg_mix", role: "veg", allergens: [] },

  // Fruits & nuts
  { key: "avocado", role: "veg", allergens: [] },
  { key: "apple", role: "veg", allergens: [] },
  { key: "banana", role: "carb", allergens: [] },
  { key: "pear", role: "veg", allergens: [] },
  { key: "kiwi", role: "veg", allergens: [] },
  { key: "grapes", role: "veg", allergens: [] },
  { key: "pineapple", role: "veg", allergens: [] },
  { key: "melon", role: "veg", allergens: [] },
  { key: "watermelon", role: "veg", allergens: [] },
  { key: "mandarin", role: "veg", allergens: [] },
  { key: "orange", role: "veg", allergens: [] },
  { key: "berries", role: "veg", allergens: [] },
  { key: "lemon", role: "veg", allergens: [] },
  { key: "lime", role: "veg", allergens: [] },
  { key: "peanut_butter", role: "pantry", allergens: ["nuts"] },
  { key: "nuts", role: "veg", allergens: ["nuts"] },

  // Condiments, oils & pantry
  { key: "ketchup", role: "pantry", allergens: [] },
  { key: "pesto", role: "pantry", allergens: ["nuts", "lactose"], isLactoseDairy: true },
  { key: "mustard", role: "pantry", allergens: [] },
  { key: "soy_sauce", role: "pantry", allergens: ["soy", "gluten"] },
  { key: "honey", role: "pantry", allergens: [] },
  { key: "olive_oil", role: "pantry", allergens: [] },
  { key: "oil", role: "pantry", allergens: [] },
  { key: "salt", role: "pantry", allergens: [] },
  { key: "pepper", role: "pantry", allergens: [] },
  { key: "water", role: "pantry", allergens: [] },
] as const;

export const CANONICAL_INGREDIENT_KEYS: readonly string[] =
  INGREDIENT_KEY_DEFINITIONS.map((def) => def.key);

export const CANONICAL_INGREDIENT_KEY_SET: ReadonlySet<string> = new Set(
  CANONICAL_INGREDIENT_KEYS
);

export const MEAT_AND_FISH_INGREDIENT_KEYS: ReadonlySet<string> = new Set(
  INGREDIENT_KEY_DEFINITIONS.filter((def) => def.isMeatOrFish).map(
    (def) => def.key
  )
);

export const LACTOSE_DAIRY_INGREDIENT_KEYS: ReadonlySet<string> = new Set(
  INGREDIENT_KEY_DEFINITIONS.filter((def) => def.isLactoseDairy).map(
    (def) => def.key
  )
);

export const INGREDIENT_ALLERGENS_BY_KEY: ReadonlyMap<
  string,
  readonly string[]
> = new Map(INGREDIENT_KEY_DEFINITIONS.map((def) => [def.key, def.allergens]));

const ROLE_BY_KEY = new Map<string, RecipeIngredientRole>(
  INGREDIENT_KEY_DEFINITIONS.map((def) => [def.key, def.role])
);

const NON_CULINARY_BEVERAGE_RE =
  /^(sok |nektar |napoj kawowy)|\b(coca cola|coca-cola|pepsi|fanta|sprite|mirinda|7up)\b/;

const PLANT_MILK_RE =
  /\b(napoj owsian|napoj sojow|napoj migdalow|napoj kokosow|napoj roslinn)/;

type MatchRule = {
  key: string;
  test: (text: string) => boolean;
};

function hasAny(text: string, patterns: readonly string[]): boolean {
  return patterns.some((p) => text.includes(p));
}

function classifyCheese(text: string): string {
  if (text.includes("serek wiejski")) return "cottage_cheese";
  if (hasAny(text, ["ser bialy", "twarog", "twaroz"])) return "twarog";
  if (text.includes("mozzarell")) return "mozzarella";
  if (hasAny(text, ["feta", "fety", "ser grecki"])) return "feta";
  if (hasAny(text, ["camembert", "brie"])) return "soft_cheese";
  if (text.includes("halloumi")) return "halloumi";
  if (hasAny(text, ["ser topion", "smietankow", "ricotta", "mascarpone"])) {
    return "cream_cheese";
  }
  return "yellow_cheese";
}

const ORDERED_MATCH_RULES: readonly MatchRule[] = [
  // 1. Bakery head-nouns (prevents "Bułka ze skyrem" -> skyr)
  {
    key: "bread_rolls",
    test: (t) => /^(bulka|bulki|bagietk|kajzerk)/.test(t),
  },
  { key: "bread", test: (t) => /^(chleb|bochen)/.test(t) },
  { key: "tortilla", test: (t) => /^tortill/.test(t) },
  { key: "puff_pastry", test: (t) => /^ciasto francusk/.test(t) },
  { key: "pancakes", test: (t) => /^nalesnik/.test(t) },

  // 2. Fish & seafood (BEFORE ham/pork so "Polędwica z dorsza" -> cod)
  { key: "salmon", test: (t) => t.includes("losos") },
  { key: "cod", test: (t) => t.includes("dorsz") },
  { key: "tuna", test: (t) => t.includes("tunczyk") },
  { key: "mackerel", test: (t) => t.includes("makrel") },
  { key: "trout", test: (t) => t.includes("pstrag") },
  { key: "herring", test: (t) => t.includes("sledz") },
  {
    key: "white_fish",
    test: (t) => hasAny(t, ["sandacz", "mintaj", "morszczuk", "miruna", "halibut"]),
  },
  { key: "shrimp", test: (t) => t.includes("krewetk") },

  // 3. Cheese head-nouns (prevents "Ser topiony z szynką" -> ham)
  { key: "cottage_cheese", test: (t) => /^(ser |serek )/.test(t) && classifyCheese(t) === "cottage_cheese" },
  { key: "twarog", test: (t) => /^(ser |serek )/.test(t) && classifyCheese(t) === "twarog" },
  { key: "mozzarella", test: (t) => /^(ser |serek )/.test(t) && classifyCheese(t) === "mozzarella" },
  { key: "feta", test: (t) => /^(ser |serek )/.test(t) && classifyCheese(t) === "feta" },
  { key: "soft_cheese", test: (t) => /^(ser |serek )/.test(t) && classifyCheese(t) === "soft_cheese" },
  { key: "halloumi", test: (t) => /^(ser |serek )/.test(t) && classifyCheese(t) === "halloumi" },
  { key: "cream_cheese", test: (t) => /^(ser |serek )/.test(t) && classifyCheese(t) === "cream_cheese" },
  { key: "yellow_cheese", test: (t) => /^(ser |serek )/.test(t) && classifyCheese(t) === "yellow_cheese" },

  // 4. Poultry cuts (handles brand/dash prefixes like "Rzeźnik Polski kurczak – filety z piersi")
  {
    key: "chicken_breast",
    test: (t) =>
      hasAny(t, ["piers z kurczaka", "filet z kurczaka", "filet z piersi kurczaka", "piersi kurczaka"]) ||
      (hasAny(t, ["kurczak", "drobiow"]) && hasAny(t, ["piers", "filet", "poledwiczk"])),
  },
  {
    key: "chicken_thigh",
    test: (t) =>
      t.includes("kurczak") && hasAny(t, ["udko", "udka", "podudzi", "udo "]),
  },
  {
    key: "chicken_wings",
    test: (t) =>
      t.includes("skrzydelk") || (t.includes("kurczak") && t.includes("skrzydl")),
  },
  { key: "chicken", test: (t) => hasAny(t, ["kurczak", "drob", "drobiow"]) },
  {
    key: "turkey_breast",
    test: (t) => hasAny(t, ["indyk", "indycz"]) && hasAny(t, ["piers", "filet"]),
  },
  { key: "turkey", test: (t) => hasAny(t, ["indyk", "indycz"]) },
  { key: "duck", test: (t) => t.includes("kacz") },

  // 5. Pork, beef & deli (sausage BEFORE ham, salami BEFORE pepper)
  {
    key: "sausage",
    test: (t) => hasAny(t, ["parowk", "kielbas", "kabanos", "frankfurterk"]),
  },
  { key: "salami", test: (t) => t.includes("salami") },
  { key: "pork_ribs", test: (t) => t.includes("zeberk") },
  {
    key: "pork_loin",
    test: (t) =>
      t.includes("schab") ||
      (t.includes("poledwiczk") && t.includes("wieprz")),
  },
  { key: "pork_neck", test: (t) => t.includes("karkowk") },
  {
    key: "pork_mince",
    test: (t) => hasAny(t, ["mielone wieprz", "mieso mielone"]),
  },
  {
    key: "beef",
    test: (t) => hasAny(t, ["wolow", "steki", "stek wol", "antrykot", "cielec"]),
  },
  { key: "bacon", test: (t) => hasAny(t, ["boczek", "boczku"]) },
  {
    key: "ham",
    test: (t) => hasAny(t, ["szynk", "prosciutto", "poledwic"]),
  },

  // 6. Plant spreads, milks, butter & dairy (word-boundaries prevent "Mlekovita" -> milk)
  {
    key: "peanut_butter",
    test: (t) => hasAny(t, ["maslo orzechow", "krem orzechow", "pasta orzechow"]),
  },
  {
    key: "coconut_milk",
    test: (t) => hasAny(t, ["mleko kokosow", "mleczko kokosow"]),
  },
  {
    key: "lactose_free_milk",
    test: (t) =>
      t.includes("mleko bez laktozy") ||
      (/\bmleko\b/.test(t) && t.includes("bez laktozy")),
  },
  { key: "plant_milk", test: (t) => PLANT_MILK_RE.test(t) },
  { key: "butter", test: (t) => /\b(maslo|masla)\b/.test(t) },
  { key: "eggs", test: (t) => hasAny(t, ["jaja", "jajk", "jajeczn"]) },
  { key: "tofu", test: (t) => t.includes("tofu") },
  { key: "hummus", test: (t) => t.includes("hummus") },
  { key: "cottage_cheese", test: (t) => t.includes("serek wiejski") },
  {
    key: "cream_cheese",
    test: (t) => hasAny(t, ["serek smietankow", "ricotta", "mascarpone", "ser topion"]),
  },
  { key: "twarog", test: (t) => hasAny(t, ["twarog", "twaroz", "ser bialy"]) },
  { key: "soft_cheese", test: (t) => hasAny(t, ["camembert", "brie"]) },
  { key: "halloumi", test: (t) => t.includes("halloumi") },
  { key: "skyr", test: (t) => t.includes("skyr") },
  {
    key: "greek_yogurt",
    test: (t) => hasAny(t, ["jogurt grecki", "jogurtu greckiego"]),
  },
  {
    key: "natural_yogurt",
    test: (t) => hasAny(t, ["jogurt naturalny", "jogurt"]),
  },
  { key: "kefir", test: (t) => hasAny(t, ["kefir", "maslank"]) },
  { key: "mozzarella", test: (t) => hasAny(t, ["mozzarell", "mozarell"]) },
  { key: "feta", test: (t) => hasAny(t, ["feta", "fety", "ser grecki"]) },
  {
    key: "yellow_cheese",
    test: (t) => hasAny(t, ["ser zolt", "gouda", "cheddar", "edam", "mazdamer", "parmezan"]),
  },
  { key: "cream", test: (t) => t.includes("smietan") },
  { key: "milk", test: (t) => /\b(mleko|mleka)\b/.test(t) },

  // 7. Legumes
  { key: "green_beans", test: (t) => t.includes("fasolka szparagow") },
  { key: "chickpeas", test: (t) => t.includes("ciecierzyc") },
  { key: "lentils", test: (t) => t.includes("soczewic") },
  { key: "beans", test: (t) => t.includes("fasol") },
  { key: "peas", test: (t) => /\b(groszek|groszku)\b/.test(t) },
  { key: "corn", test: (t) => t.includes("kukurydz") },

  // 8. Carbs, grains & bakery fallbacks
  { key: "fries", test: (t) => t.includes("frytk") },
  { key: "sweet_potato", test: (t) => t.includes("batat") },
  { key: "potato", test: (t) => hasAny(t, ["ziemniak", "pyry", "kartof"]) },
  { key: "rice", test: (t) => /\bryz/.test(t) },
  {
    key: "buckwheat",
    test: (t) => hasAny(t, ["kasza gryczan", "gryczan"]),
  },
  { key: "millet", test: (t) => hasAny(t, ["kasza jaglan", "jaglan"]) },
  {
    key: "barley",
    test: (t) => hasAny(t, ["kasza peczak", "peczak", "kasza jeczmien", "kasza"]),
  },
  { key: "couscous", test: (t) => t.includes("kuskus") },
  { key: "quinoa", test: (t) => hasAny(t, ["quinoa", "komosa"]) },
  {
    key: "pasta",
    test: (t) => hasAny(t, ["makaron", "spaghetti", "penne", "fusilli", "tagliatelle"]),
  },
  { key: "oats", test: (t) => hasAny(t, ["platki owsian", "owsiank"]) },
  { key: "tortilla", test: (t) => hasAny(t, ["tortill", "wrap"]) },
  {
    key: "bread_rolls",
    test: (t) => hasAny(t, ["bulka", "bulki", "kajzerk", "bagietk"]),
  },
  { key: "bread", test: (t) => hasAny(t, ["chleb", "pieczywo", "tostow", "bochen"]) },
  { key: "puff_pastry", test: (t) => t.includes("ciasto francusk") },
  { key: "pancakes", test: (t) => t.includes("nalesnik") },

  // 9. Oils, olives & vegetables (olives BEFORE bell_pepper for "Oliwki nadziewane papryką")
  {
    key: "olive_oil",
    test: (t) => hasAny(t, ["oliwa z oliwek", "oliwa"]),
  },
  { key: "olives", test: (t) => t.includes("oliwk") },
  {
    key: "canned_tomatoes",
    test: (t) =>
      hasAny(t, [
        "pomidory krojone",
        "pomidory w puszce",
        "passat",
        "pulpa pomidor",
      ]),
  },
  { key: "tomato", test: (t) => t.includes("pomidor") },
  { key: "broccoli", test: (t) => t.includes("brokul") },
  { key: "cauliflower", test: (t) => t.includes("kalafior") },
  { key: "zucchini", test: (t) => t.includes("cukini") },
  {
    key: "chili_pepper",
    test: (t) => hasAny(t, ["papryczk", "chili", "jalapeno"]),
  },
  { key: "bell_pepper", test: (t) => t.includes("papryk") },
  { key: "onion", test: (t) => hasAny(t, ["cebul", "szalotk"]) },
  { key: "garlic", test: (t) => t.includes("czosn") },
  { key: "carrot", test: (t) => hasAny(t, ["marchew", "marchwi"]) },
  { key: "cabbage", test: (t) => t.includes("kapust") },
  { key: "spinach", test: (t) => t.includes("szpinak") },
  { key: "cucumber", test: (t) => hasAny(t, ["ogorek", "ogorki", "ogork"]) },
  {
    key: "lettuce",
    test: (t) => hasAny(t, ["salat", "rukola", "roszponk"]),
  },
  { key: "mushrooms", test: (t) => hasAny(t, ["pieczark", "grzyb"]) },
  { key: "celery", test: (t) => t.includes("seler") },
  { key: "leek", test: (t) => /\b(por|pora)\b/.test(t) },
  { key: "beetroot", test: (t) => hasAny(t, ["burak", "buracz"]) },
  { key: "eggplant", test: (t) => t.includes("baklazan") },
  { key: "pumpkin", test: (t) => hasAny(t, ["dynia", "dyni"]) },
  {
    key: "frozen_veg_mix",
    test: (t) =>
      hasAny(t, ["mieszanka warzywn", "warzywa na patelnie", "mrozonka warzywn"]),
  },

  // 10. Fruits & nuts
  { key: "avocado", test: (t) => hasAny(t, ["awokado", "guacamole"]) },
  { key: "apple", test: (t) => t.includes("jablk") },
  { key: "banana", test: (t) => t.includes("banan") },
  { key: "pear", test: (t) => t.includes("gruszk") },
  { key: "kiwi", test: (t) => t.includes("kiwi") },
  { key: "grapes", test: (t) => t.includes("winogron") },
  { key: "pineapple", test: (t) => t.includes("ananas") },
  { key: "watermelon", test: (t) => t.includes("arbuz") },
  { key: "melon", test: (t) => t.includes("melon") },
  { key: "mandarin", test: (t) => hasAny(t, ["mandarynk", "klementynk"]) },
  { key: "orange", test: (t) => t.includes("pomarancz") },
  {
    key: "berries",
    test: (t) => hasAny(t, ["borowk", "malin", "truskawk", "jagod"]),
  },
  { key: "lime", test: (t) => hasAny(t, ["limetk", "limonk"]) },
  { key: "lemon", test: (t) => t.includes("cytryn") },
  {
    key: "nuts",
    test: (t) => hasAny(t, ["orzech", "orzeszk", "pistacj", "migdal", "nerkow"]),
  },

  // 11. Condiments & pantry staples (strict word-boundaries)
  { key: "ketchup", test: (t) => t.includes("ketchup") },
  { key: "pesto", test: (t) => t.includes("pesto") },
  { key: "mustard", test: (t) => t.includes("musztard") },
  { key: "soy_sauce", test: (t) => t.includes("sos sojow") },
  { key: "honey", test: (t) => /\bmiod\b|\bmiodu\b/.test(t) },
  { key: "oil", test: (t) => /\b(olej|oleju|oil)\b/.test(t) },
  { key: "salt", test: (t) => /\b(sol|soli|salt)\b/.test(t) },
  { key: "pepper", test: (t) => /\b(pieprz|pepper)\b/.test(t) },
  { key: "water", test: (t) => /\b(woda|wody|water)\b/.test(t) },
];

/**
 * Infers a canonical English ingredient_key from a Polish supermarket product name.
 * Returns null for non-culinary beverages or unmatched promotional items.
 */
export function inferIngredientKey(polishName: string): string | null {
  const normalized = normalizePolishText(polishName);
  if (!normalized) return null;

  if (
    NON_CULINARY_BEVERAGE_RE.test(normalized) &&
    !PLANT_MILK_RE.test(normalized)
  ) {
    return null;
  }

  for (const rule of ORDERED_MATCH_RULES) {
    if (rule.test(normalized)) {
      return rule.key;
    }
  }

  return null;
}

/**
 * Determines ingredient role for structured recipe storage.
 */
export function inferIngredientRole(
  key: string | null,
  name: string,
  isPantry: boolean
): RecipeIngredientRole {
  if (isPantry) return "pantry";
  if (key && ROLE_BY_KEY.has(key)) {
    return ROLE_BY_KEY.get(key)!;
  }

  const normalized = normalizePolishText(name);
  if (/\b(sol|pieprz|olej|oliwa|woda)\b/.test(normalized)) {
    return "pantry";
  }
  if (
    /(ryz|makaron|kasza|ziemniak|batat|chleb|bulka|tortill|platki|banan|frytk)/.test(
      normalized
    )
  ) {
    return "carb";
  }
  if (
    /(kurczak|indyk|kacz|schab|wieprz|wolow|szynk|losos|dorsz|tunczyk|sandacz|ryb|jaj|tofu|twarog|skyr|jogurt|ser |feta|mozzarell|halloumi|camembert|hummus)/.test(
      normalized
    )
  ) {
    return "main";
  }
  return "veg";
}

const LACTOSE_PATTERNS = [
  "jogurt",
  "skyr",
  "kefir",
  "maslank",
  "twarog",
  "twaroz",
  "serek",
  "mozzarell",
  "mozarell",
  "feta",
  "fety",
  "ricotta",
  "mascarpone",
  "camembert",
  "brie",
  "halloumi",
  "gouda",
  "cheddar",
  "parmezan",
  "ser zolt",
  "ser bialy",
  "ser topion",
  "smietan",
] as const;

const LACTOSE_FREE_PATTERNS = [
  "bez laktozy",
  "roslinn",
  "owsian",
  "sojow",
  "migdalow",
  "kokosow",
  "wegansk",
] as const;

const GLUTEN_PATTERNS = [
  "pszen",
  "zytni",
  "jeczmien",
  "makaron",
  "kuskus",
  "chleb",
  "bochen",
  "bulk",
  "bagietk",
  "tortill",
  "maka",
  "platki owsian",
  "pieczywo",
  "pierogi",
  "nalesnik",
  "ciasto francusk",
  "sos sojow",
] as const;

const GLUTEN_FREE_PATTERNS = ["bez glutenu", "bezglutenow"] as const;

const EGG_PATTERNS = ["jaja", "jajk", "jajeczn", "nalesnik"] as const;
const FISH_PATTERNS = [
  "ryb",
  "losos",
  "tunczyk",
  "sledz",
  "dorsz",
  "sandacz",
  "makrel",
  "pstrag",
  "mintaj",
  "morszczuk",
  "krewetk",
] as const;
const NUT_PATTERNS = [
  "orzech",
  "orzeszk",
  "migdal",
  "nerkow",
  "pistacj",
  "arachid",
  "laskow",
  "wlosk",
  "pesto",
] as const;
const SOY_PATTERNS = ["soj", "tofu", "edamame"] as const;

/**
 * Infers canonical English allergen flags across ingredient names while honoring
 * "bez laktozy", "bez glutenu", "masło orzechowe", and "mleko kokosowe".
 */
export function inferAllergenFlags(names: readonly string[]): string[] {
  const flags = new Set<string>();

  for (const name of names) {
    const text = normalizePolishText(name);
    if (!text) continue;

    const isPeanutButter = hasAny(text, [
      "maslo orzechow",
      "krem orzechow",
      "pasta orzechow",
    ]);
    const isCoconutMilk = hasAny(text, ["mleko kokosow", "mleczko kokosow"]);
    const isLactoseFree = hasAny(text, LACTOSE_FREE_PATTERNS);

    const hasDairyWord =
      hasAny(text, LACTOSE_PATTERNS) ||
      (/\b(mleko|mleka)\b/.test(text) && !isCoconutMilk) ||
      (/\b(maslo|masla)\b/.test(text) && !isPeanutButter);

    if (hasDairyWord && !isLactoseFree && !isCoconutMilk) {
      flags.add("lactose");
    }
    if (hasAny(text, GLUTEN_PATTERNS) && !hasAny(text, GLUTEN_FREE_PATTERNS)) {
      flags.add("gluten");
    }
    if (hasAny(text, EGG_PATTERNS)) {
      flags.add("eggs");
    }
    if (hasAny(text, FISH_PATTERNS)) {
      flags.add("fish");
    }
    if (hasAny(text, NUT_PATTERNS) || isPeanutButter) {
      flags.add("nuts");
    }
    if (hasAny(text, SOY_PATTERNS)) {
      flags.add("soy");
    }
  }

  return Array.from(flags).sort();
}
