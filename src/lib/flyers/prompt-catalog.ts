import type { PlanMode, StoreSlug } from "@/types/database";

export const MAX_GENERATE_PLAN_PROMPT_DEALS = 75;
export const MAX_SWAP_MEAL_PROMPT_DEALS = 85;

export type PromptDealInput = {
  id: string;
  flyer_id: string;
  name: string;
  category: string;
  package_weight_g: number;
  promo_price_pln: number | string;
  regular_price_pln: number | string | null;
  promo_condition?: string | null;
  macros_per_100g?: {
    kcal?: number;
    protein?: number;
    fat?: number;
    carbs?: number;
  } | null;
};

export type PromptStapleInput = {
  id: string;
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
};

type BroadCategory = "protein" | "dairy" | "produce" | "grains" | "other";

const PROTEIN_CATEGORY_STEMS = [
  "mięs",
  "mieso",
  "drób",
  "drob",
  "ryb",
  "wędlin",
  "wedlin",
  "kurczak",
  "indyk",
  "wieprz",
  "wołow",
  "łosoś",
  "tuńczyk",
  "szynk",
  "kiełbas",
] as const;

const DAIRY_CATEGORY_STEMS = [
  "nabiał",
  "nabial",
  "mlecz",
  "jaja",
  "jajk",
  "ser",
  "jogurt",
  "skyr",
  "twaróg",
  "twarog",
  "kefir",
  "mleko",
  "masło",
] as const;

const PRODUCE_CATEGORY_STEMS = [
  "warzyw",
  "owoc",
  "sałat",
  "salat",
  "ziemniak",
  "pomidor",
  "ogór",
  "cebula",
  "jabł",
  "banan",
  "brokuł",
  "marchew",
  "papryk",
] as const;

const GRAINS_CATEGORY_STEMS = [
  "sypk",
  "makaron",
  "ryż",
  "ryz",
  "kasz",
  "pieczyw",
  "chleb",
  "bułk",
  "mąk",
  "płatk",
  "owsian",
  "tortill",
  "zboż",
  "konserw",
  "puszk",
] as const;

function sanitizeField(value: string | null | undefined): string {
  return (value ?? "").replace(/[|\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeDealName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function getBroadCategory(deal: PromptDealInput): BroadCategory {
  const haystack = `${deal.category} ${deal.name}`.toLowerCase();
  if (PROTEIN_CATEGORY_STEMS.some((s) => haystack.includes(s))) return "protein";
  if (DAIRY_CATEGORY_STEMS.some((s) => haystack.includes(s))) return "dairy";
  if (PRODUCE_CATEGORY_STEMS.some((s) => haystack.includes(s))) return "produce";
  if (GRAINS_CATEGORY_STEMS.some((s) => haystack.includes(s))) return "grains";
  return "other";
}

function getDiscountRatio(deal: PromptDealInput): number {
  const promo = Number(deal.promo_price_pln);
  const regular =
    deal.regular_price_pln === null ? Number.NaN : Number(deal.regular_price_pln);
  if (!Number.isFinite(promo) || !Number.isFinite(regular) || regular <= 0) {
    return 0;
  }
  return Math.max(0, (regular - promo) / regular);
}

function compareDealsForMode(
  a: PromptDealInput,
  b: PromptDealInput,
  mode: PlanMode
): number {
  const priceA = Number(a.promo_price_pln) || 0;
  const priceB = Number(b.promo_price_pln) || 0;
  const protA = Number(a.macros_per_100g?.protein ?? 0);
  const protB = Number(b.macros_per_100g?.protein ?? 0);

  if (mode === "high_protein") {
    if (protB !== protA) return protB - protA;
    return priceA - priceB;
  }

  if (mode === "budget" || mode === "student") {
    return priceA - priceB;
  }

  if (mode === "airfryer_15m") {
    const rank = (d: PromptDealInput) => {
      const cat = getBroadCategory(d);
      if (cat === "protein") return 0;
      if (cat === "produce") return 1;
      if (cat === "dairy") return 2;
      if (cat === "grains") return 3;
      return 4;
    };
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return priceA - priceB;
  }

  const discDiff = getDiscountRatio(b) - getDiscountRatio(a);
  if (Math.abs(discDiff) > 0.001) return discDiff;
  return priceA - priceB;
}

function formatNum(value: number | undefined | null): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

/**
 * Deduplicates overlapping deals across flyers, selects a mode-aware and
 * store/category-balanced subset up to `maxDeals` (always keeping pinnedDealIds),
 * and formats them as a compact pipe-delimited table (~4-7x smaller than JSON).
 */
export function selectAndFormatDealsForPrompt<T extends PromptDealInput>(params: {
  deals: readonly T[];
  flyerStoreById: ReadonlyMap<string, StoreSlug>;
  mode: PlanMode;
  maxDeals?: number;
  pinnedDealIds?: ReadonlySet<string>;
}): {
  selectedDeals: T[];
  formattedCatalog: string;
  header: string;
} {
  const maxDeals = Math.max(1, params.maxDeals ?? MAX_GENERATE_PLAN_PROMPT_DEALS);
  const pinned = params.pinnedDealIds ?? new Set<string>();

  // 1. Deduplicate by (store, normalized name), preferring pinned, then lowest price.
  const dedupMap = new Map<string, T>();
  for (const deal of params.deals) {
    const store = params.flyerStoreById.get(deal.flyer_id) ?? "biedronka";
    const key = `${store}::${normalizeDealName(deal.name)}`;
    const existing = dedupMap.get(key);
    if (!existing) {
      dedupMap.set(key, deal);
      continue;
    }

    const dealPinned = pinned.has(deal.id);
    const existingPinned = pinned.has(existing.id);
    if (dealPinned && !existingPinned) {
      dedupMap.set(key, deal);
      continue;
    }
    if (!dealPinned && existingPinned) {
      continue;
    }

    const dealPrice = Number(deal.promo_price_pln) || 0;
    const existingPrice = Number(existing.promo_price_pln) || 0;
    if (dealPrice < existingPrice) {
      dedupMap.set(key, deal);
    }
  }

  const deduped = Array.from(dedupMap.values());

  // 2. Always include pinned deals first (preserve Zero Waste opened packages).
  const selectedDeals: T[] = [];
  const selectedIds = new Set<string>();
  for (const deal of deduped) {
    if (pinned.has(deal.id)) {
      selectedDeals.push(deal);
      selectedIds.add(deal.id);
    }
  }

  // 3. Round-robin remaining deals across stores and broad food categories.
  const remaining = deduped.filter((deal) => !selectedIds.has(deal.id));
  const buckets = new Map<string, T[]>();
  const storeOrder: StoreSlug[] = [];

  for (const deal of remaining) {
    const store = params.flyerStoreById.get(deal.flyer_id) ?? "biedronka";
    if (!storeOrder.includes(store)) {
      storeOrder.push(store);
    }
    const category = getBroadCategory(deal);
    const bucketKey = `${store}::${category}`;
    const list = buckets.get(bucketKey);
    if (list) {
      list.push(deal);
    } else {
      buckets.set(bucketKey, [deal]);
    }
  }

  for (const list of buckets.values()) {
    list.sort((a, b) => compareDealsForMode(a, b, params.mode));
  }

  const categoryOrder: BroadCategory[] = [
    "protein",
    "dairy",
    "produce",
    "grains",
    "other",
  ];
  const cursorByBucket = new Map<string, number>();

  while (selectedDeals.length < maxDeals) {
    let addedInRound = false;

    for (const category of categoryOrder) {
      for (const store of storeOrder) {
        if (selectedDeals.length >= maxDeals) break;
        const bucketKey = `${store}::${category}`;
        const list = buckets.get(bucketKey);
        if (!list) continue;
        const cursor = cursorByBucket.get(bucketKey) ?? 0;
        if (cursor >= list.length) continue;

        const nextDeal = list[cursor];
        cursorByBucket.set(bucketKey, cursor + 1);
        if (!selectedIds.has(nextDeal.id)) {
          selectedDeals.push(nextDeal);
          selectedIds.add(nextDeal.id);
          addedInRound = true;
        }
      }
      if (selectedDeals.length >= maxDeals) break;
    }

    if (!addedInRound) break;
  }

  const header = "FORMAT: id|store|name|category|weight_g|price_pln|kcal/P/F/C";
  const lines = selectedDeals.map((deal) => {
    const store = params.flyerStoreById.get(deal.flyer_id) ?? "biedronka";
    const name = sanitizeField(deal.name);
    const category = sanitizeField(deal.category);
    const weight = Math.max(1, Math.round(Number(deal.package_weight_g) || 0));
    const price = formatNum(Number(deal.promo_price_pln));
    const kcal = formatNum(deal.macros_per_100g?.kcal);
    const protein = formatNum(deal.macros_per_100g?.protein);
    const fat = formatNum(deal.macros_per_100g?.fat);
    const carbs = formatNum(deal.macros_per_100g?.carbs);
    const cond = sanitizeField(deal.promo_condition);
    const condPart = cond && cond.length <= 28 ? `|cond:${cond}` : "";

    return `${deal.id}|${store}|${name}|${category}|${weight}|${price}|${kcal}/${protein}/${fat}/${carbs}${condPart}`;
  });

  return {
    selectedDeals,
    header,
    formattedCatalog: lines.join("\n"),
  };
}

/**
 * Formats optional static store staples using the same compact pipe-delimited schema.
 */
export function formatStaplesForPrompt(
  staples: readonly PromptStapleInput[]
): {
  header: string;
  formattedCatalog: string;
} {
  const header = "FORMAT: id|name|category|weight_g|est_price_pln|kcal/P/F/C";
  const lines = staples.map((staple) => {
    const name = sanitizeField(staple.name);
    const category = sanitizeField(staple.category);
    const weight = Math.max(1, Math.round(staple.package_weight_g));
    const price = formatNum(staple.estimated_price_pln);
    const kcal = formatNum(staple.macros_per_100g.kcal);
    const protein = formatNum(staple.macros_per_100g.protein);
    const fat = formatNum(staple.macros_per_100g.fat);
    const carbs = formatNum(staple.macros_per_100g.carbs);

    return `${staple.id}|${name}|${category}|${weight}|${price}|${kcal}/${protein}/${fat}/${carbs}`;
  });

  return {
    header,
    formattedCatalog: lines.join("\n"),
  };
}
