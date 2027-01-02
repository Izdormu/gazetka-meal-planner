import type { SupabaseClient } from "@supabase/supabase-js";
import type { MatcherRecipe } from "@/lib/recipes/matcher";
import { shouldShowCommunityHitBadge } from "@/lib/recipes/scoring";
import type { Database, RecipeVoteValue } from "@/types/database";

export type LoadedMatchingData = {
  recipes: MatcherRecipe[];
  userVotes: Record<string, RecipeVoteValue | undefined>;
  communityHitByRecipeId: Map<string, boolean>;
};

/**
 * Loads approved library recipes and the current user's personal votes using
 * the RLS-scoped authenticated SSR client (never bypasses RLS).
 * Returns null on error so callers can seamlessly fall back to Gemini.
 */
export async function loadApprovedRecipesForMatching(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<LoadedMatchingData | null> {
  try {
    const [recipesRes, feedbackRes] = await Promise.all([
      supabase
        .from("recipes")
        .select(
          "id, slug, status, title_pl, title_ua, steps_pl, steps_ua, slot_types, mode_tags, prep_time_min, cook_method, allergen_flags, ingredients, likes_count, dislikes_count, repeat_count, swap_out_count, quality_score"
        )
        .eq("status", "approved"),
      supabase
        .from("recipe_feedback")
        .select("recipe_id, vote")
        .eq("user_id", userId),
    ]);

    if (recipesRes.error) {
      console.warn(
        "[load-for-matching] Failed to query approved recipes:",
        recipesRes.error.message
      );
      return null;
    }

    const userVotes: Record<string, RecipeVoteValue | undefined> = {};
    if (!feedbackRes.error) {
      for (const row of feedbackRes.data ?? []) {
        if (row.vote === 1 || row.vote === -1) {
          userVotes[row.recipe_id] = row.vote;
        }
      }
    }

    const recipes = (recipesRes.data ?? []) as MatcherRecipe[];
    const communityHitByRecipeId = new Map<string, boolean>();
    for (const r of recipes) {
      communityHitByRecipeId.set(
        r.id,
        shouldShowCommunityHitBadge(r.likes_count, r.dislikes_count)
      );
    }

    return { recipes, userVotes, communityHitByRecipeId };
  } catch (err) {
    console.warn("[load-for-matching] Unexpected error:", err);
    return null;
  }
}
