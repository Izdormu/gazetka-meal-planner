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
