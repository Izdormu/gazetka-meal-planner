import type { SupabaseClient } from "@supabase/supabase-js";
import { isAdminUser } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";
import type { UserAiQuota } from "@/types/quota";

export const USER_DAILY_PLAN_LIMIT = 5;
export const USER_DAILY_SWAP_LIMIT = 15;

const ROLLING_WINDOW_MS = 24 * 60 * 60 * 1000;

function parsePositiveIntEnv(
  raw: string | undefined,
  fallback: number
): number {
  if (!raw) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

/**
 * Computes a user's rolling 24h AI quota usage for meal plan generation and Smart Swap.
 * Callers MUST authenticate the user first via SSR supabase.auth.getUser().
 * Service-role reads against private ai_usage_logs are strictly scoped to userId.
 */
export async function getUserAiQuota(
  userId: string,
  email?: string | null,
  emailConfirmed: boolean = true,
  fallbackSupabase?: SupabaseClient<Database> | null
): Promise<UserAiQuota> {
  const planLimit = parsePositiveIntEnv(
    process.env.USER_DAILY_PLAN_LIMIT,
    USER_DAILY_PLAN_LIMIT
  );
  const swapLimit = parsePositiveIntEnv(
    process.env.USER_DAILY_SWAP_LIMIT,
    USER_DAILY_SWAP_LIMIT
  );

  const isUnlimited = Boolean(email && emailConfirmed && isAdminUser(email));
  const sinceIso = new Date(Date.now() - ROLLING_WINDOW_MS).toISOString();

  const admin = createAdminClient();
  if (!admin) {
    let plansUsed = 0;
    if (fallbackSupabase) {
      const { count, error } = await fallbackSupabase
        .from("meal_plans")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", sinceIso);
      if (!error) {
        plansUsed = count ?? 0;
      }
    }

    return {
      isUnlimited,
      plans: {
        used: plansUsed,
        limit: planLimit,
        remaining: Math.max(0, planLimit - plansUsed),
      },
      swaps: {
        used: 0,
        limit: swapLimit,
        remaining: swapLimit,
      },
    };
  }

  try {
    const [mealPlansRes, loggedPlansRes, loggedSwapsRes] = await Promise.all([
      admin
        .from("meal_plans")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", sinceIso),
      admin
        .from("ai_usage_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("action", "generate_plan")
        .gte("created_at", sinceIso),
      admin
        .from("ai_usage_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("action", "swap_meal")
        .gte("created_at", sinceIso),
    ]);

    if (mealPlansRes.error) {
      console.warn(
        "[user-quota] Failed to count meal_plans:",
        mealPlansRes.error.message
      );
    }
    if (loggedPlansRes.error) {
      console.warn(
        "[user-quota] Failed to count generate_plan logs:",
        loggedPlansRes.error.message
      );
    }
    if (loggedSwapsRes.error) {
      console.warn(
        "[user-quota] Failed to count swap_meal logs:",
        loggedSwapsRes.error.message
      );
    }

    const plansUsed = Math.max(
      mealPlansRes.count ?? 0,
      loggedPlansRes.count ?? 0
    );
    const swapsUsed = loggedSwapsRes.count ?? 0;

    return {
      isUnlimited,
      plans: {
        used: plansUsed,
        limit: planLimit,
        remaining: Math.max(0, planLimit - plansUsed),
      },
      swaps: {
        used: swapsUsed,
        limit: swapLimit,
        remaining: Math.max(0, swapLimit - swapsUsed),
      },
    };
  } catch (err) {
    console.error("[user-quota] Unexpected error computing quota:", err);
    return {
      isUnlimited,
      plans: {
        used: 0,
        limit: planLimit,
        remaining: planLimit,
      },
      swaps: {
        used: 0,
        limit: swapLimit,
        remaining: swapLimit,
      },
    };
  }
}
