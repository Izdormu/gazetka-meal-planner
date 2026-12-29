import type { GeneratedMeal } from "@/lib/schemas";
import type { StoreStaple } from "@/lib/store-staples";
import type { DealRow } from "@/types/database";

export type ParsedQuantity = {
  amount: number;
  unit: "g" | "ml" | "pcs";
};

export type DealForCalculation = Pick<
  DealRow,
  | "id"
  | "category"
  | "package_weight_g"
  | "promo_price_pln"
  | "regular_price_pln"
> & {
  name?: string | null;
  unit_size?: string | null;
};

export type AggregatedShoppingItem = {
  deal_id: string | null;
  staple_id: string | null;
  custom_name: string | null;
  custom_package_weight_g: number | null;
  estimated_price_pln: number | null;
  packages_count: number;
  total_required_g: number;
  aisle_category: string;
};

export type PlanCalculationResult =
  | {
      ok: true;
      shoppingItems: AggregatedShoppingItem[];
      totalEstimatedPln: number;
      totalSavedPln: number;
    }
  | {
      ok: false;
      invalidDealIds: string[];
      invalidStapleIds?: string[];
      reason: "unknown_deal_id" | "unknown_staple_id" | "no_flyer_deals_used";
    };

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseLocaleNumber(raw: string): number {
  const normalized = raw.trim().replace(",", ".");
  const value = Number(normalized);
  return Number.isFinite(value) ? value : 0;
}

function normalizeUnitAndAmount(
  amount: number,
  rawUnit: string
): ParsedQuantity | null {
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const unit = rawUnit.trim().toLowerCase().replace(/\.$/, "");

  if (unit === "kg") {
    return { amount: amount * 1000, unit: "g" };
  }
  if (unit === "g" || unit === "gr") {
    return { amount, unit: "g" };
  }
  if (unit === "l" || unit === "litr" || unit === "litry" || unit === "litrów") {
    return { amount: amount * 1000, unit: "ml" };
  }
  if (unit === "ml") {
    return { amount, unit: "ml" };
  }
  if (
    unit === "szt" ||
    unit === "plaster" ||
    unit === "plasterki" ||
    unit === "plasterków" ||
    unit === "plastry" ||
    unit === "plastrów"
  ) {
    return { amount, unit: "pcs" };
  }

  return null;
}

function parseQuantityCore(text: string): ParsedQuantity | null {
  const cleaned = text.trim();
  if (!cleaned) {
    return null;
  }

  // Reject generic package-only descriptors like "1 opak.", "op.", "opakowanie".
  if (/^\d*\s*(?:opak|opakowanie|op)\.?$/i.test(cleaned)) {
    return null;
  }

  // Multipack pattern first: e.g. "2x120 g", "4×100g", "2 x 0,5 l".
  const multipackMatch = cleaned.match(
    /(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|litr(?:y|ów)?|szt\.?)\b/i
  );
  if (multipackMatch) {
    const count = parseLocaleNumber(multipackMatch[1]);
    const perUnit = parseLocaleNumber(multipackMatch[2]);
    const parsed = normalizeUnitAndAmount(count * perUnit, multipackMatch[3]);
    if (parsed) {
      return parsed;
    }
  }

  // Standard mass/volume pattern: prefer g/kg/ml/l over piece counts.
  const massVolumeMatch = cleaned.match(
    /(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|litr(?:y|ów)?)\b/i
  );
  if (massVolumeMatch) {
    const parsed = normalizeUnitAndAmount(
      parseLocaleNumber(massVolumeMatch[1]),
      massVolumeMatch[2]
    );
    if (parsed) {
      return parsed;
    }
  }

  // Fallback piece/slice pattern: e.g. "3 plasterki", "10 szt."
  const piecesMatch = cleaned.match(
    /(\d+(?:[.,]\d+)?)\s*(szt\.?|plaster(?:ki|ków)?|plastr(?:y|ów)?)\b/i
  );
  if (piecesMatch) {
    const parsed = normalizeUnitAndAmount(
      parseLocaleNumber(piecesMatch[1]),
      piecesMatch[2]
    );
    if (parsed) {
      return parsed;
    }
  }

  return null;
}

/**
 * Parses a weight, volume, or piece quantity from Polish grocery text.
 * Supports Polish decimal commas ("0,5 kg"), multipacks ("2x120 g"),
 * and parenthetical clarifications ("3 plasterki (60 g)" -> 60 g).
 */
export function parseQuantityFromText(
  raw: string | null | undefined
): ParsedQuantity | null {
  if (!raw || typeof raw !== "string") {
    return null;
  }

  // Prefer explicit mass/volume inside parentheses, e.g. "3 plasterki (60 g)".
  const parenMatches = raw.matchAll(/\(([^)]+)\)/g);
  for (const match of parenMatches) {
    const innerParsed = parseQuantityCore(match[1]);
    if (innerParsed && innerParsed.unit !== "pcs") {
      return innerParsed;
    }
  }

  return parseQuantityCore(raw);
}

/**
 * Resolves the effective package size in base units (grams/ml 1:1) for a deal or staple.
 * Tries unit_size first (ignoring generic "1 opak."), then falls back to product name
 * whenever package_weight_g is missing/invalid or looks like a 1000 g placeholder.
 */
export function resolvePackageWeightG(deal: {
  package_weight_g?: number | null;
  name?: string | null;
  unit_size?: string | null;
}): number {
  const parsedFromUnitSize = parseQuantityFromText(deal.unit_size);
  if (parsedFromUnitSize && parsedFromUnitSize.unit !== "pcs") {
    return Math.max(1, Math.round(parsedFromUnitSize.amount));
  }

  const parsedFromName = parseQuantityFromText(deal.name);
  const rawWeight =
    typeof deal.package_weight_g === "number" &&
    Number.isFinite(deal.package_weight_g)
      ? deal.package_weight_g
      : 0;

  if (
    parsedFromName &&
    parsedFromName.unit !== "pcs" &&
    (rawWeight <= 1 ||
      (rawWeight === 1000 && Math.round(parsedFromName.amount) !== 1000))
  ) {
    return Math.max(1, Math.round(parsedFromName.amount));
  }

  if (rawWeight > 0) {
    return Math.max(1, Math.round(rawWeight));
  }

  if (parsedFromName && parsedFromName.amount > 0) {
    return Math.max(1, Math.round(parsedFromName.amount));
  }

  return 1;
}

/**
 * Resolves an ingredient's required quantity in base units (g/ml 1:1).
 * Uses numeric amount_g when valid, otherwise parses text fields defensively
 * (e.g. "0,18 kg" -> 180, "3 plasterki (60 g)" -> 60).
 */
export function resolveIngredientAmountG(ingredient: {
  amount_g?: number | string | null;
  name?: string | null;
  quantity?: string | null;
}): number {
  if (
    typeof ingredient.amount_g === "number" &&
    Number.isFinite(ingredient.amount_g) &&
    ingredient.amount_g > 0
  ) {
    return ingredient.amount_g;
  }

  if (typeof ingredient.amount_g === "string") {
    const numeric = parseLocaleNumber(ingredient.amount_g);
    if (numeric > 0 && /^[\d.,\s]+$/.test(ingredient.amount_g.trim())) {
      return numeric;
    }
    const parsedStr = parseQuantityFromText(ingredient.amount_g);
    if (parsedStr) {
      return parsedStr.amount;
    }
  }

  const parsedQty = parseQuantityFromText(ingredient.quantity);
  if (parsedQty) {
    return parsedQty.amount;
  }

  const parsedName = parseQuantityFromText(ingredient.name);
  if (parsedName) {
    return parsedName.amount;
  }

  return 0;
}

/**
 * Validates that every non-pantry ingredient maps to an active flyer deal ID
 * (or, when staplesById is supplied, an allowed static store staple ID) and
 * aggregates quantities across EVERY meal row (never deduplicating by title)
 * into whole retail packages (Zero Waste aware).
 */
export function calculateWholePackageShopping(
  meals: readonly GeneratedMeal[],
  dealsById: ReadonlyMap<string, DealForCalculation>,
  staplesById?: ReadonlyMap<string, StoreStaple>
): PlanCalculationResult {
  const gramsByDealId = new Map<string, number>();
  const gramsByStapleId = new Map<string, number>();
  const invalidDealIds = new Set<string>();
  const invalidStapleIds = new Set<string>();

  for (const meal of meals) {
    for (const ingredient of meal.ingredients_used) {
      const amountG = resolveIngredientAmountG(ingredient);

      if (ingredient.deal_id !== null) {
        if (!dealsById.has(ingredient.deal_id)) {
          invalidDealIds.add(ingredient.deal_id);
          continue;
        }

        const previous = gramsByDealId.get(ingredient.deal_id) ?? 0;
        gramsByDealId.set(ingredient.deal_id, previous + amountG);
        continue;
      }

      if (ingredient.staple_id) {
        if (!staplesById || !staplesById.has(ingredient.staple_id)) {
          invalidStapleIds.add(ingredient.staple_id);
          continue;
        }

        const previous = gramsByStapleId.get(ingredient.staple_id) ?? 0;
        gramsByStapleId.set(ingredient.staple_id, previous + amountG);
      }
    }
  }

  if (invalidDealIds.size > 0) {
    return {
      ok: false,
      invalidDealIds: Array.from(invalidDealIds),
      reason: "unknown_deal_id",
    };
  }

  if (invalidStapleIds.size > 0) {
    return {
      ok: false,
      invalidDealIds: [],
      invalidStapleIds: Array.from(invalidStapleIds),
      reason: "unknown_staple_id",
    };
  }

  if (gramsByDealId.size === 0) {
    return {
      ok: false,
      invalidDealIds: [],
      reason: "no_flyer_deals_used",
    };
  }

  const shoppingItems: AggregatedShoppingItem[] = [];
  let totalEstimatedPln = 0;
  let totalSavedPln = 0;

  for (const [dealId, totalGrams] of gramsByDealId.entries()) {
    const deal = dealsById.get(dealId);
    if (!deal) {
      continue;
    }

    const packageWeightG = resolvePackageWeightG(deal);
    const packagesCount = Math.max(1, Math.ceil(totalGrams / packageWeightG));
    const promoPrice = Number(deal.promo_price_pln);
    const regularPrice =
      deal.regular_price_pln === null ? null : Number(deal.regular_price_pln);

    shoppingItems.push({
      deal_id: dealId,
      staple_id: null,
      custom_name: null,
      custom_package_weight_g: null,
      estimated_price_pln: null,
      packages_count: packagesCount,
      total_required_g: Math.round(totalGrams),
      aisle_category: deal.category,
    });

    totalEstimatedPln += packagesCount * promoPrice;

    if (regularPrice !== null && regularPrice > promoPrice) {
      totalSavedPln += packagesCount * (regularPrice - promoPrice);
    }
  }

  if (staplesById) {
    for (const [stapleId, totalGrams] of gramsByStapleId.entries()) {
      const staple = staplesById.get(stapleId);
      if (!staple) {
        continue;
      }

      const packageWeightG = resolvePackageWeightG(staple);
      const packagesCount = Math.max(1, Math.ceil(totalGrams / packageWeightG));

      shoppingItems.push({
        deal_id: null,
        staple_id: staple.id,
        custom_name: staple.name,
        custom_package_weight_g: packageWeightG,
        estimated_price_pln: staple.estimated_price_pln,
        packages_count: packagesCount,
        total_required_g: Math.round(totalGrams),
        aisle_category: staple.category,
      });

      totalEstimatedPln += packagesCount * staple.estimated_price_pln;
    }
  }

  return {
    ok: true,
    shoppingItems,
    totalEstimatedPln: roundCurrency(totalEstimatedPln),
    totalSavedPln: roundCurrency(totalSavedPln),
  };
}
