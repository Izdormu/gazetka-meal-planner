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

type IngredientRule = {
  key: string;
  role: RecipeIngredientRole;
  patterns: readonly string[];
};

/**
 * Ordered starter dictionary (~65 Polish supermarket staples & promos).
 * Specific multi-word/cut rules MUST appear before generic fallbacks.
 */
const INGREDIENT_RULES: readonly IngredientRule[] = [
  // Poultry
  {
    key: "chicken_breast",
    role: "main",
    patterns: ["piers z kurczaka", "filet z kurczaka", "filet z piersi kurczaka", "piersi kurczaka"],
  },
  {
    key: "chicken_thigh",
    role: "main",
    patterns: ["udko z kurczaka", "udka z kurczaka", "podudzie z kurczaka", "udo z kurczaka", "udko kurczaka"],
  },
  {
    key: "chicken_wings",
    role: "main",
    patterns: ["skrzydelka z kurczaka", "skrzydelka kurczaka", "skrzydelko"],
  },
  { key: "chicken", role: "main", patterns: ["kurczak", "drob", "drobiow"] },
  {
    key: "turkey_breast",
    role: "main",
    patterns: ["piers z indyka", "filet z indyka", "piersi indyka"],
  },
  { key: "turkey", role: "main", patterns: ["indyk"] },
  { key: "duck", role: "main", patterns: ["kaczka", "kaczki", "kacz"] },

  // Pork & beef & deli
  { key: "pork_loin", role: "main", patterns: ["schab"] },
  { key: "pork_neck", role: "main", patterns: ["karkowk"] },
  {
    key: "pork_mince",
    role: "main",
    patterns: ["mielone wieprz", "mieso mielone"],
  },
  { key: "beef", role: "main", patterns: ["wolow", "steki", "stek wol", "antrykot"] },
  { key: "ham", role: "main", patterns: ["szynk", "poledwic"] },
  { key: "sausage", role: "main", patterns: ["kielbas", "parowk", "kabanos"] },
  { key: "bacon", role: "main", patterns: ["boczek", "boczku"] },

  // Fish & seafood
  { key: "salmon", role: "main", patterns: ["losos"] },
  { key: "cod", role: "main", patterns: ["dorsz"] },
  { key: "tuna", role: "main", patterns: ["tunczyk"] },
  { key: "mackerel", role: "main", patterns: ["makrel"] },
  { key: "trout", role: "main", patterns: ["pstrag"] },
  { key: "herring", role: "main", patterns: ["sledz"] },
  { key: "shrimp", role: "main", patterns: ["krewetk"] },

  // Eggs & plant proteins
  { key: "eggs", role: "main", patterns: ["jaja", "jajk", "jajeczn"] },
  { key: "tofu", role: "main", patterns: ["tofu"] },

  // Dairy & alternatives (specific before generic milk/cheese/yogurt)
  { key: "twarog", role: "main", patterns: ["twarog", "twaroz", "ser bialy"] },
  { key: "skyr", role: "main", patterns: ["skyr"] },
  { key: "greek_yogurt", role: "main", patterns: ["jogurt grecki", "jogurtu greckiego"] },
  { key: "natural_yogurt", role: "main", patterns: ["jogurt naturalny", "jogurt"] },
  { key: "kefir", role: "main", patterns: ["kefir", "maslank"] },
  {
    key: "lactose_free_milk",
    role: "main",
    patterns: ["mleko bez laktozy", "bez laktozy mleko"],
  },
  {
    key: "plant_milk",
    role: "carb",
    patterns: ["napoj owsian", "napoj sojow", "napoj migdalow", "napoj kokosow", "napoj roslinn"],
  },
  { key: "milk", role: "main", patterns: ["mleko", "mleka"] },
  { key: "mozzarella", role: "main", patterns: ["mozzarell"] },
  { key: "feta", role: "main", patterns: ["feta", "fety", "ser grecki"] },
  { key: "yellow_cheese", role: "main", patterns: ["ser zolt", "gouda", "cheddar", "edam", "mazdamer", "parmezan"] },
  { key: "butter", role: "pantry", patterns: ["maslo", "masla"] },
  { key: "cream", role: "pantry", patterns: ["smietan"] },

  // Legumes
  { key: "chickpeas", role: "main", patterns: ["ciecierzyc"] },
  { key: "lentils", role: "main", patterns: ["soczewic"] },
  { key: "beans", role: "main", patterns: ["fasol"] },

  // Carbs & grains
  { key: "sweet_potato", role: "carb", patterns: ["batat"] },
  { key: "potato", role: "carb", patterns: ["ziemniak", "pyry", "kartof"] },
  { key: "rice", role: "carb", patterns: ["ryz"] },
  { key: "buckwheat", role: "carb", patterns: ["kasza gryczan", "gryczan"] },
  { key: "millet", role: "carb", patterns: ["kasza jaglan", "jaglan"] },
  { key: "barley", role: "carb", patterns: ["kasza peczak", "peczak", "kasza jeczmien", "kasza"] },
  { key: "pasta", role: "carb", patterns: ["makaron", "spaghetti", "penne", "fusilli", "tagliatelle"] },
  { key: "tortilla", role: "carb", patterns: ["tortill", "wrap"] },
  { key: "oats", role: "carb", patterns: ["platki owsian", "owsiank"] },
  { key: "bread_rolls", role: "carb", patterns: ["bulka", "bulki", "kajzerk", "bagietk"] },
  { key: "bread", role: "carb", patterns: ["chleb", "pieczywo", "tostow"] },

  // Vegetables
  { key: "canned_tomatoes", role: "veg", patterns: ["pomidory krojone", "pomidory w puszce", "passat", "pulpa pomidor"] },
  { key: "tomato", role: "veg", patterns: ["pomidor"] },
  { key: "broccoli", role: "veg", patterns: ["brokul"] },
  { key: "cauliflower", role: "veg", patterns: ["kalafior"] },
  { key: "zucchini", role: "veg", patterns: ["cukini"] },
  { key: "bell_pepper", role: "veg", patterns: ["papryk"] },
  { key: "onion", role: "veg", patterns: ["cebul"] },
  { key: "garlic", role: "veg", patterns: ["czosn"] },
  { key: "carrot", role: "veg", patterns: ["marchew", "marchwi"] },
  { key: "cabbage", role: "veg", patterns: ["kapust"] },
  { key: "spinach", role: "veg", patterns: ["szpinak"] },
  { key: "cucumber", role: "veg", patterns: ["ogorek", "ogorki", "ogork"] },
  { key: "lettuce", role: "veg", patterns: ["salat", "rukola", "roszponk"] },
  { key: "mushrooms", role: "veg", patterns: ["pieczark", "grzyb"] },
  {
    key: "frozen_veg_mix",
    role: "veg",
    patterns: ["mieszanka warzywn", "warzywa na patelnie", "mrozonka warzywn"],
  },

  // Fruits
  { key: "apple", role: "veg", patterns: ["jablk"] },
  { key: "banana", role: "carb", patterns: ["banan"] },
  { key: "mandarin", role: "veg", patterns: ["mandarynk", "klementynk"] },
  { key: "orange", role: "veg", patterns: ["pomarancz"] },
  { key: "berries", role: "veg", patterns: ["borowk", "malin", "truskawk", "jagod"] },
  { key: "avocado", role: "veg", patterns: ["awokado"] },
  { key: "lemon", role: "veg", patterns: ["cytryn"] },

  // Oils & pantry
  { key: "olive_oil", role: "pantry", patterns: ["oliwa z oliwek", "oliwa"] },
  { key: "oil", role: "pantry", patterns: ["olej", "oil"] },
  { key: "salt", role: "pantry", patterns: ["sol", "salt"] },
  { key: "pepper", role: "pantry", patterns: ["pieprz", "pepper"] },
  { key: "water", role: "pantry", patterns: ["woda", "water"] },
] as const;

const ROLE_BY_KEY = new Map<string, RecipeIngredientRole>(
  INGREDIENT_RULES.map((rule) => [rule.key, rule.role])
);

/**
 * Infers a canonical English ingredient_key from a Polish supermarket product name.
 * Returns null if no known staple/promo pattern matches.
 */
export function inferIngredientKey(polishName: string): string | null {
  const normalized = normalizePolishText(polishName);
  if (!normalized) return null;

  for (const rule of INGREDIENT_RULES) {
    if (rule.patterns.some((pattern) => normalized.includes(pattern))) {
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
  if (/(sol|pieprz|olej|oliwa|woda)/.test(normalized)) {
    return "pantry";
  }
  if (/(ryz|makaron|kasza|ziemniak|batat|chleb|bulka|tortill|platki|banan)/.test(normalized)) {
    return "carb";
  }
  if (/(kurczak|indyk|schab|wieprz|wolow|szynk|losos|dorsz|tunczyk|ryb|jaj|tofu|twarog|skyr|jogurt|ser |feta|mozzarell)/.test(normalized)) {
    return "main";
  }
  return "veg";
}

const LACTOSE_PATTERNS = [
  "mleko",
  "jogurt",
  "skyr",
  "kefir",
  "maslank",
  "twarog",
  "twaroz",
  "serek",
  "mozzarell",
  "feta",
  "fety",
  "ricotta",
  "mascarpone",
  "gouda",
  "cheddar",
  "parmezan",
  "ser zolt",
  "ser bialy",
  "smietan",
  "maslo",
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
  "chleb",
  "bulk",
  "bagietk",
  "tortill",
  "maka",
  "platki owsian",
  "pieczywo",
  "pierogi",
  "nalesnik",
] as const;

const GLUTEN_FREE_PATTERNS = ["bez glutenu", "bezglutenow"] as const;

const EGG_PATTERNS = ["jaja", "jajk", "jajeczn"] as const;
const FISH_PATTERNS = [
  "ryb",
  "losos",
  "tunczyk",
  "sledz",
  "dorsz",
  "makrel",
  "pstrag",
  "mintaj",
  "krewetk",
] as const;
const NUT_PATTERNS = [
  "orzech",
  "migdal",
  "nerkow",
  "pistacj",
  "arachid",
  "laskow",
  "wlosk",
] as const;
const SOY_PATTERNS = ["soj", "tofu", "edamame"] as const;

/**
 * Infers canonical English allergen flags across ingredient names while honoring
 * "bez laktozy" and "bez glutenu" markers.
 */
export function inferAllergenFlags(names: readonly string[]): string[] {
  const flags = new Set<string>();

  for (const name of names) {
    const text = normalizePolishText(name);
    if (!text) continue;

    if (
      LACTOSE_PATTERNS.some((p) => text.includes(p)) &&
      !LACTOSE_FREE_PATTERNS.some((p) => text.includes(p))
    ) {
      flags.add("lactose");
    }
    if (
      GLUTEN_PATTERNS.some((p) => text.includes(p)) &&
      !GLUTEN_FREE_PATTERNS.some((p) => text.includes(p))
    ) {
      flags.add("gluten");
    }
    if (EGG_PATTERNS.some((p) => text.includes(p))) {
      flags.add("eggs");
    }
    if (FISH_PATTERNS.some((p) => text.includes(p))) {
      flags.add("fish");
    }
    if (NUT_PATTERNS.some((p) => text.includes(p))) {
      flags.add("nuts");
    }
    if (SOY_PATTERNS.some((p) => text.includes(p))) {
      flags.add("soy");
    }
  }

  return Array.from(flags).sort();
}
