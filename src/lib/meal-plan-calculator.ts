import type { GeneratedMeal } from "@/lib/schemas";
import type { StoreStaple } from "@/lib/store-staples";
import type { DealRow } from "@/types/database";

export type DealForCalculation = Pick<
  DealRow,
  | "id"
  | "category"
  | "package_weight_g"
  | "promo_price_pln"
  | "regular_price_pln"
>;

export type AggregatedShoppingItem = {
  deal_id: string | null;
  staple_id: string | null;
  custom_name: string | null;
  custom_package_weight_g: number | null;
  estimated_price_pln: number | null;
  packages_count: number;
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

/**
 * Validates that every non-pantry ingredient maps to an active flyer deal ID
 * (or, when staplesById is supplied, an allowed static store staple ID) and
 * aggregates quantities into whole retail packages (Zero Waste aware).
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
      if (ingredient.deal_id !== null) {
        if (!dealsById.has(ingredient.deal_id)) {
          invalidDealIds.add(ingredient.deal_id);
          continue;
        }

        const previous = gramsByDealId.get(ingredient.deal_id) ?? 0;
        gramsByDealId.set(ingredient.deal_id, previous + ingredient.amount_g);
        continue;
      }

      if (ingredient.staple_id) {
        if (!staplesById || !staplesById.has(ingredient.staple_id)) {
          invalidStapleIds.add(ingredient.staple_id);
          continue;
        }

        const previous = gramsByStapleId.get(ingredient.staple_id) ?? 0;
        gramsByStapleId.set(
          ingredient.staple_id,
          previous + ingredient.amount_g
        );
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

    const packageWeightG = Math.max(1, deal.package_weight_g);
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

      const packageWeightG = Math.max(1, staple.package_weight_g);
      const packagesCount = Math.max(1, Math.ceil(totalGrams / packageWeightG));

      shoppingItems.push({
        deal_id: null,
        staple_id: staple.id,
        custom_name: staple.name,
        custom_package_weight_g: staple.package_weight_g,
        estimated_price_pln: staple.estimated_price_pln,
        packages_count: packagesCount,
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
