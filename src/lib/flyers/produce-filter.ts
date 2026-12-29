import type { DealSummary } from "@/types/plan-view";

const FRUIT_KEYWORDS = [
  "owoc",
  "banan",
  "jabł",
  "mandarynk",
  "pomarańcz",
  "gruszk",
  "winogron",
  "truskawk",
  "borówk",
  "malin",
  "kiwi",
  "cytryn",
  "limonk",
  "grejpfrut",
  "ananas",
  "mango",
  "melon",
  "arbuz",
  "brzoskwini",
  "nektarynk",
  "śliwk",
  "granat",
  "kaki",
  "awokado",
  "jagod",
  "jeżyn",
  "czereśni",
  "wiśni",
] as const;

const PRODUCE_KEYWORDS = [
  "warzyw",
  "ryneczek",
  "pomidor",
  "ogór",
  "papryk",
  "marchew",
  "sałat",
  "szpinak",
  "rukola",
  "brokuł",
  "kalafior",
  "cukini",
  "bakłażan",
  "kapust",
  "rzodkiew",
  "seler",
  "pietruszk",
  "por",
  "burak",
  "ziemniak",
  "cebul",
  "czosnek",
  "pieczark",
  "dyni",
  "kukurydz",
] as const;

function dealSearchText(deal: Pick<DealSummary, "name" | "category">): string {
  return `${deal.category} ${deal.name}`.toLowerCase();
}

/**
 * Returns true if the promotional deal appears to be a fresh fruit item.
 */
export function isFruitDeal(
  deal: Pick<DealSummary, "name" | "category">
): boolean {
  const text = dealSearchText(deal);
  return FRUIT_KEYWORDS.some((keyword) => text.includes(keyword));
}

/**
 * Returns true if the promotional deal belongs to fruits or fresh vegetables.
 */
export function isProduceDeal(
  deal: Pick<DealSummary, "name" | "category">
): boolean {
  if (isFruitDeal(deal)) return true;
  const text = dealSearchText(deal);
  return PRODUCE_KEYWORDS.some((keyword) => text.includes(keyword));
}

/**
 * Sorts produce deals with fruits first, then other produce, alphabetically (PL).
 */
export function sortProduceDeals(deals: readonly DealSummary[]): DealSummary[] {
  return [...deals].sort((a, b) => {
    const aFruit = isFruitDeal(a) ? 0 : 1;
    const bFruit = isFruitDeal(b) ? 0 : 1;
    if (aFruit !== bFruit) return aFruit - bFruit;
    return a.name.localeCompare(b.name, "pl");
  });
}

/**
 * Formats package weight cleanly for deal cards (e.g. 1000 -> "1 kg", 1500 -> "1,5 kg", 500 -> "500 g").
 */
export function formatPackageWeightUnit(weightG: number): string {
  if (!Number.isFinite(weightG) || weightG <= 0) return "";
  const rounded = Math.round(weightG);
  if (rounded >= 1000 && rounded % 100 === 0) {
    const kg = rounded / 1000;
    return `${Number.isInteger(kg) ? kg : kg.toFixed(1).replace(".", ",")} kg`;
  }
  return `${rounded} g`;
}

/**
 * Computes positive integer discount percentage between regular and promo prices.
 */
export function getDiscountPercent(
  promoPrice: number,
  regularPrice: number | null
): number | null {
  if (
    regularPrice === null ||
    !Number.isFinite(regularPrice) ||
    !Number.isFinite(promoPrice) ||
    regularPrice <= 0 ||
    promoPrice < 0 ||
    regularPrice <= promoPrice
  ) {
    return null;
  }
  const pct = Math.round(((regularPrice - promoPrice) / regularPrice) * 100);
  return pct > 0 ? pct : null;
}
