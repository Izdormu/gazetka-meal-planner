import type { PlanMode } from "@/types/database";

export const MIN_DAYS = 1;
export const MAX_DAYS = 7;

export const MIN_HOUSEHOLD_SIZE = 1;
export const MAX_HOUSEHOLD_SIZE = 6;

export const MAX_EXCLUSIONS_COUNT = 12;
export const MIN_EXCLUSION_LENGTH = 2;
export const MAX_EXCLUSION_LENGTH = 35;

/**
 * Allows only Unicode letters (PL/UA/EN), digits, spaces, and hyphens to block
 * prompt-injection punctuation, quotes, braces, and newlines.
 */
export const EXCLUSION_TERM_REGEX = /^[\p{L}\p{N} -]+$/u;

export const MIN_PROFILE_BUDGET_PLN = 15;
export const MAX_PLAN_BUDGET_PLN = 5000;
export const MAX_BUDGET_PER_PERSON_DAY_PLN = 250;

export const MAX_MANUAL_SHOPPING_ITEMS = 30;
export const MAX_INGREDIENT_AMOUNT_G = 10_000;
export const HIGH_PROTEIN_MIN_PER_100G = 10;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | null | undefined): boolean {
  if (typeof value !== "string") return false;
  return UUID_REGEX.test(value.trim());
}

export type BudgetThresholds = {
  minPerPersonDay: number;
  warnPerPersonDay: number;
  minTotalPln: number;
};

/**
 * Realistic Polish grocery budget thresholds per person per day by mode.
 */
export function getBudgetThresholds(mode: PlanMode): BudgetThresholds {
  if (mode === "high_protein") {
    return {
      minPerPersonDay: 15,
      warnPerPersonDay: 25,
      minTotalPln: 20,
    };
  }
  return {
    minPerPersonDay: 10,
    warnPerPersonDay: 18,
    minTotalPln: 15,
  };
}

export type BudgetEvaluationStatus =
  | "none"
  | "invalid"
  | "too_low"
  | "too_high"
  | "tight"
  | "comfortable";

export type BudgetEvaluation = {
  status: BudgetEvaluationStatus;
  perPersonDay: number | null;
  minRequiredPln: number;
  warnPerPersonDay: number;
  maxAllowedPln: number;
};

/**
 * Evaluates whether a plan budget is realistic for the chosen days, household size, and mode.
 */
export function evaluatePlanBudget(params: {
  budgetPln: number | null;
  daysCount: number;
  householdSize: number;
  mode: PlanMode;
}): BudgetEvaluation {
  const days = Math.max(MIN_DAYS, Math.min(MAX_DAYS, Math.floor(params.daysCount)));
  const people = Math.max(
    MIN_HOUSEHOLD_SIZE,
    Math.min(MAX_HOUSEHOLD_SIZE, Math.floor(params.householdSize))
  );
  const thresholds = getBudgetThresholds(params.mode);
  const personDays = days * people;
  const minRequiredPln = Math.max(
    thresholds.minTotalPln,
    thresholds.minPerPersonDay * personDays
  );
  const maxAllowedPln = Math.min(
    MAX_PLAN_BUDGET_PLN,
    MAX_BUDGET_PER_PERSON_DAY_PLN * personDays
  );

  if (params.budgetPln === null) {
    return {
      status: "none",
      perPersonDay: null,
      minRequiredPln,
      warnPerPersonDay: thresholds.warnPerPersonDay,
      maxAllowedPln,
    };
  }

  if (!Number.isFinite(params.budgetPln) || params.budgetPln <= 0) {
    return {
      status: "invalid",
      perPersonDay: null,
      minRequiredPln,
      warnPerPersonDay: thresholds.warnPerPersonDay,
      maxAllowedPln,
    };
  }

  const perPersonDay = Math.round((params.budgetPln / personDays) * 100) / 100;

  if (params.budgetPln > maxAllowedPln) {
    return {
      status: "too_high",
      perPersonDay,
      minRequiredPln,
      warnPerPersonDay: thresholds.warnPerPersonDay,
      maxAllowedPln,
    };
  }

  if (params.budgetPln < minRequiredPln) {
    return {
      status: "too_low",
      perPersonDay,
      minRequiredPln,
      warnPerPersonDay: thresholds.warnPerPersonDay,
      maxAllowedPln,
    };
  }

  if (perPersonDay < thresholds.warnPerPersonDay) {
    return {
      status: "tight",
      perPersonDay,
      minRequiredPln,
      warnPerPersonDay: thresholds.warnPerPersonDay,
      maxAllowedPln,
    };
  }

  return {
    status: "comfortable",
    perPersonDay,
    minRequiredPln,
    warnPerPersonDay: thresholds.warnPerPersonDay,
    maxAllowedPln,
  };
}

export type SanitizeExclusionResult =
  | { ok: true; value: string }
  | { ok: false; reason: "empty" | "too_short" | "too_long" | "invalid_chars" };

/**
 * Normalizes and validates a single exclusion/allergen chip against length
 * and prompt-injection character rules.
 */
export function sanitizeExclusionTerm(raw: string): SanitizeExclusionResult {
  if (/[\r\n\t\0]/.test(raw)) {
    return { ok: false, reason: "invalid_chars" };
  }
  const collapsed = raw.trim().replace(/ +/g, " ").toLowerCase();
  if (!collapsed) {
    return { ok: false, reason: "empty" };
  }
  if (collapsed.length < MIN_EXCLUSION_LENGTH) {
    return { ok: false, reason: "too_short" };
  }
  if (collapsed.length > MAX_EXCLUSION_LENGTH) {
    return { ok: false, reason: "too_long" };
  }
  if (!EXCLUSION_TERM_REGEX.test(collapsed)) {
    return { ok: false, reason: "invalid_chars" };
  }
  return { ok: true, value: collapsed };
}

/**
 * Sanitizes, deduplicates, and checks count limit for an array of exclusion terms.
 * Invalid legacy entries are dropped cleanly instead of crashing.
 */
export function sanitizeExclusionsList(items: readonly string[]): {
  values: string[];
  droppedCount: number;
  exceededLimit: boolean;
} {
  const seen = new Set<string>();
  const values: string[] = [];
  let droppedCount = 0;

  for (const raw of items) {
    const res = sanitizeExclusionTerm(raw);
    if (!res.ok) {
      droppedCount += 1;
      continue;
    }
    if (seen.has(res.value)) continue;
    seen.add(res.value);
    values.push(res.value);
  }

  const exceededLimit = values.length > MAX_EXCLUSIONS_COUNT;
  return {
    values: exceededLimit ? values.slice(0, MAX_EXCLUSIONS_COUNT) : values,
    droppedCount,
    exceededLimit,
  };
}

/**
 * Minimum number of active flyer deals required after diet/exclusion filtering.
 */
export function getMinRequiredDeals(
  daysCount: number,
  includeStaples: boolean
): number {
  if (includeStaples) return 2;
  return daysCount <= 1 ? 3 : 5;
}

export function clampHouseholdSize(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return MIN_HOUSEHOLD_SIZE;
  }
  return Math.max(
    MIN_HOUSEHOLD_SIZE,
    Math.min(MAX_HOUSEHOLD_SIZE, Math.round(value))
  );
}

export type DietExclusionConflict =
  | "vege_restrictive"
  | "high_protein_restrictive"
  | null;

const EGG_TERMS = ["jaja", "jaj", "jajka", "jajko", "яйц"];
const DAIRY_TERMS = ["laktoz", "nabiał", "mleko", "mlecz", "лактоз", "моло"];
const MEAT_TERMS = [
  "mięso",
  "mieso",
  "kurczak",
  "drób",
  "wieprz",
  "wołow",
  "indyk",
  "мяс",
];
const FISH_TERMS = ["ryby", "ryba", "ryb", "łosoś", "tuńczyk", "риб"];

function matchesAny(terms: readonly string[], stems: readonly string[]): boolean {
  return terms.some((term) => stems.some((stem) => term.includes(stem)));
}

/**
 * Detects restrictive diet + allergen combinations to warn users early in Step 4.
 */
export function detectDietExclusionConflict(
  mode: PlanMode,
  normalizedExclusions: readonly string[]
): DietExclusionConflict {
  if (normalizedExclusions.length === 0) return null;

  const hasEggs = matchesAny(normalizedExclusions, EGG_TERMS);
  const hasDairy = matchesAny(normalizedExclusions, DAIRY_TERMS);

  if (mode === "vege" && hasEggs && hasDairy) {
    return "vege_restrictive";
  }

  if (mode === "high_protein") {
    const hasMeat = matchesAny(normalizedExclusions, MEAT_TERMS);
    const hasFish = matchesAny(normalizedExclusions, FISH_TERMS);
    const blockedGroups = [hasMeat, hasFish, hasEggs, hasDairy].filter(
      Boolean
    ).length;
    if (blockedGroups >= 2) {
      return "high_protein_restrictive";
    }
  }

  return null;
}
