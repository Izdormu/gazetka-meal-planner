export const SELECTED_PLAN_COOKIE_NAME = "gazetkaplan_selected_plan";
export const SELECTED_PLAN_STORAGE_KEY = "gazetkaplan:selected_plan_id";

const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

/**
 * Persists the user's selected meal plan ID in both a Lax cookie (readable by
 * Server Components on /plan and /shopping) and localStorage as a client mirror.
 */
export function persistSelectedPlanId(planId: string | null): void {
  if (typeof document !== "undefined") {
    if (planId && planId.trim().length > 0) {
      document.cookie = `${SELECTED_PLAN_COOKIE_NAME}=${encodeURIComponent(
        planId.trim()
      )}; Path=/; Max-Age=${THIRTY_DAYS_SECONDS}; SameSite=Lax`;
    } else {
      document.cookie = `${SELECTED_PLAN_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
    }
  }

  if (typeof window !== "undefined") {
    try {
      if (planId && planId.trim().length > 0) {
        window.localStorage.setItem(SELECTED_PLAN_STORAGE_KEY, planId.trim());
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
    return value && value.trim().length > 0 ? value.trim() : null;
  } catch {
    return null;
  }
}
