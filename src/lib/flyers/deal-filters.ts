import type { PlanMode } from "@/types/database";
import { HIGH_PROTEIN_MIN_PER_100G } from "../plan-validation";

const MEAT_AND_FISH_STEMS = [
  "kurczak",
  "indyk",
  "drób",
  "wieprz",
  "wołow",
  "cielęc",
  "schab",
  "karkówk",
  "szynk",
  "kiełbas",
  "kabanos",
  "parówk",
  "boczek",
  "salami",
  "pasztet",
  "mięs",
  "wędlin",
  "łosoś",
  "tuńczyk",
  "śledź",
  "dorsz",
  "makrel",
  "pstrąg",
  "mintaj",
  "ryb",
  "krewetk",
  "filet z piersi",
  "polędwic",
  "żeberk",
  "skrzydełk",
  "udko",
] as const;

const DAIRY_STEMS = [
  "mleko",
  "jogurt",
  "skyr",
  "kefir",
  "maślank",
  "twaróg",
  "twaroż",
  "serek",
  "mozzarella",
  "feta",
  "ricotta",
  "mascarpone",
  "gouda",
  "cheddar",
  "parmezan",
  "ser żółt",
  "ser biały",
  "ser pleśniow",
  "śmietan",
  "masło",
  "nabiał",
] as const;

const LACTOSE_FREE_MARKERS = [
  "bez laktozy",
  "roślinn",
  "owsian",
  "sojow",
  "migdałow",
  "kokosow",
  "wegańsk",
] as const;

const GLUTEN_STEMS = [
  "pszen",
  "żytni",
  "jęczmien",
  "makaron",
  "chleb",
  "bułk",
  "bagietk",
  "tortill",
  "mąka",
  "płatki owsiane",
  "pieczywo",
  "pierogi",
  "naleśnik",
  "pizza",
] as const;

const GLUTEN_FREE_MARKERS = ["bez glutenu", "bezglutenow"] as const;

const FISH_STEMS = [
  "ryb",
  "łosoś",
  "tuńczyk",
  "śledź",
  "dorsz",
  "makrel",
  "pstrąg",
  "mintaj",
  "krewetk",
] as const;

const EGG_STEMS = ["jaja", "jajk", "jajeczn"] as const;

const NUT_STEMS = [
  "orzech",
  "migdał",
  "nerkow",
  "pistacj",
  "arachid",
  "laskow",
  "włosk",
] as const;

const SOY_STEMS = ["soj", "tofu", "edamame"] as const;

function hasAnyStem(text: string, stems: readonly string[]): boolean {
  return stems.some((stem) => text.includes(stem));
}

function exclusionsMatch(
  exclusions: readonly string[],
  stems: readonly string[]
): boolean {
  return exclusions.some((term) => stems.some((stem) => term.includes(stem)));
}

/**
 * Filters active flyer deals deterministically on the server for the selected
 * mode (vege, lactose_free) and user allergen/exclusion terms with Polish synonym
 * awareness and safe exceptions (e.g. "bez laktozy", "bez glutenu").
 */
export function filterDealsForPlan<T extends { name: string; category: string }>(
  deals: readonly T[],
  mode: PlanMode,
  normalizedExclusions: readonly string[]
): T[] {
  const excludeLactose =
    mode === "lactose_free" ||
    exclusionsMatch(normalizedExclusions, ["laktoz", "mleko", "nabiał", "лактоз", "моло"]);
  const excludeMeatAndFish = mode === "vege";
  const excludeGluten = exclusionsMatch(normalizedExclusions, [
    "gluten",
    "глютен",
  ]);
  const excludeFish = exclusionsMatch(normalizedExclusions, ["ryb", "риб"]);
  const excludeEggs = exclusionsMatch(normalizedExclusions, ["jaj", "яйц"]);
  const excludeNuts = exclusionsMatch(normalizedExclusions, ["orzech", "горіх"]);
  const excludeSoy = exclusionsMatch(normalizedExclusions, ["soj", "соя", "сої"]);

  return deals.filter((deal) => {
    const haystack = `${deal.name} ${deal.category}`.toLowerCase();

    if (excludeMeatAndFish && hasAnyStem(haystack, MEAT_AND_FISH_STEMS)) {
      return false;
    }

    if (
      excludeLactose &&
      hasAnyStem(haystack, DAIRY_STEMS) &&
      !hasAnyStem(haystack, LACTOSE_FREE_MARKERS)
    ) {
      return false;
    }

    if (
      excludeGluten &&
      hasAnyStem(haystack, GLUTEN_STEMS) &&
      !hasAnyStem(haystack, GLUTEN_FREE_MARKERS)
    ) {
      return false;
    }

    if (excludeFish && hasAnyStem(haystack, FISH_STEMS)) {
      return false;
    }

    if (excludeEggs && hasAnyStem(haystack, EGG_STEMS)) {
      return false;
    }

    if (excludeNuts && hasAnyStem(haystack, NUT_STEMS)) {
      return false;
    }

    if (excludeSoy && hasAnyStem(haystack, SOY_STEMS)) {
      return false;
    }

    for (const term of normalizedExclusions) {
      if (term.length >= 2 && haystack.includes(term)) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Checks if at least one available deal or staple meets the high-protein threshold
 * (>= 10 g protein / 100 g) before calling Gemini in high_protein mode.
 */
export function hasHighProteinOption(
  deals: readonly { macros_per_100g?: { protein?: number } | null }[],
  staples: readonly { macros_per_100g: { protein: number } }[]
): boolean {
  for (const deal of deals) {
    const protein = Number(deal.macros_per_100g?.protein ?? 0);
    if (Number.isFinite(protein) && protein >= HIGH_PROTEIN_MIN_PER_100G) {
      return true;
    }
  }
  for (const staple of staples) {
    const protein = Number(staple.macros_per_100g.protein ?? 0);
    if (Number.isFinite(protein) && protein >= HIGH_PROTEIN_MIN_PER_100G) {
      return true;
    }
  }
  return false;
}
