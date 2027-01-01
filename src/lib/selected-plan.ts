import { isValidUuid } from "@/lib/plan-validation";

export const SELECTED_PLAN_COOKIE_NAME = "gazetkaplan_selected_plan";
export const SELECTED_PLAN_STORAGE_KEY = "gazetkaplan:selected_plan_id";

const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

/**
 * Persists the user's selected meal plan ID in both a Lax cookie (readable by
 * Server Components on /plan and /shopping) and localStorage as a client mirror.
 * Non-UUID values are ignored and cleared cleanly.
 */
export function persistSelectedPlanId(planId: string | null): void {
  const validId =
    planId && isValidUuid(planId.trim()) ? planId.trim() : null;

  if (typeof document !== "undefined") {
    if (validId) {
      document.cookie = `${SELECTED_PLAN_COOKIE_NAME}=${encodeURIComponent(
        validId
      )}; Path=/; Max-Age=${THIRTY_DAYS_SECONDS}; SameSite=Lax`;
    } else {
      document.cookie = `${SELECTED_PLAN_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
    }
  }

  if (typeof window !== "undefined") {
    try {
      if (validId) {
        window.localStorage.setItem(SELECTED_PLAN_STORAGE_KEY, validId);
      } else {
        window.localStorage.removeItem(SELECTED_PLAN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
  }
}

export function readSelectedPlanIdFromStorage(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const value = window.localStorage.getItem(SELECTED_PLAN_STORAGE_KEY);
    const trimmed = value?.trim() ?? "";
    return isValidUuid(trimmed) ? trimmed : null;
  } catch {
    return null;
  }
}

export const PLAN_BUDGETS_STORAGE_KEY = "gazetkaplan_plan_budgets";
const MAX_STORED_PLAN_BUDGETS = 30;

function readPlanBudgetsMap(): Record<string, number> {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(PLAN_BUDGETS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (
        isValidUuid(key) &&
        typeof value === "number" &&
        Number.isFinite(value) &&
        value > 0
      ) {
        clean[key] = Math.round(value * 100) / 100;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writePlanBudgetsMap(map: Record<string, number>): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const entries = Object.entries(map);
    const trimmed =
      entries.length > MAX_STORED_PLAN_BUDGETS
        ? Object.fromEntries(entries.slice(entries.length - MAX_STORED_PLAN_BUDGETS))
        : map;
    window.localStorage.setItem(
      PLAN_BUDGETS_STORAGE_KEY,
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }
}

/**
 * Stores the user-entered target budget for a generated plan in localStorage
 * so PlanViewer can display a gentle whole-package rounding note without a DB migration.
 */
export function savePlanTargetBudget(
  planId: string,
  budgetPln: number | null | undefined
): void {
  if (typeof window === "undefined") return;
  const trimmedId = planId.trim();
  if (!isValidUuid(trimmedId)) return;

  const map = readPlanBudgetsMap();
  if (typeof budgetPln === "number" && Number.isFinite(budgetPln) && budgetPln > 0) {
    // Re-insert so the most recently updated entry stays newest when trimmed.
    delete map[trimmedId];
    map[trimmedId] = Math.round(budgetPln * 100) / 100;
  } else {
    delete map[trimmedId];
  }
  writePlanBudgetsMap(map);
}

export function readPlanTargetBudget(planId: string): number | null {
  const trimmedId = planId.trim();
  if (!isValidUuid(trimmedId)) return null;
  const map = readPlanBudgetsMap();
  const value = map[trimmedId];
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

export function removePlanTargetBudget(planId: string): void {
  if (typeof window === "undefined") return;
  const trimmedId = planId.trim();
  if (!isValidUuid(trimmedId)) return;
  const map = readPlanBudgetsMap();
  if (trimmedId in map) {
    delete map[trimmedId];
    writePlanBudgetsMap(map);
  }
}
