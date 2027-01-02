import { NextResponse } from "next/server";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { isValidUuid } from "@/lib/plan-validation";
import { ensureCandidateRecipeForMeal } from "@/lib/recipes/candidates";
import {
  BAYESIAN_PRIOR,
  shouldShowCommunityHitBadge,
} from "@/lib/recipes/scoring";
import { MealFeedbackRequestSchema } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const dict = getDictionary(await getServerLocale());
  const { id } = await context.params;

  if (!isValidUuid(id)) {
    return NextResponse.json(
      { error: dict.generator.errors.invalidRequest },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: dict.planView.feedbackFailed },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: dict.planView.feedbackLoginRequired },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: dict.generator.errors.invalidRequest },
      { status: 400 }
    );
  }

  const parsed = MealFeedbackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: dict.generator.errors.invalidRequest,
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { vote } = parsed.data;

  // Verify the meal exists and belongs to the authenticated user via RLS + explicit owner check.
  const { data: meal, error: mealError } = await supabase
    .from("meals")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (mealError || !meal) {
    return NextResponse.json(
      { error: dict.planView.feedbackFailed },
      { status: 404 }
    );
  }

  const { data: plan, error: planError } = await supabase
    .from("meal_plans")
    .select("id, user_id, mode")
    .eq("id", meal.plan_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (planError || !plan) {
    return NextResponse.json(
      { error: dict.planView.feedbackFailed },
      { status: 404 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: dict.planView.feedbackFailed },
      { status: 503 }
    );
  }

  let recipeId = meal.recipe_id ?? null;

  if (!recipeId && vote === 0) {
    return NextResponse.json({
      ok: true,
      recipeId: null,
      userVote: null,
      likesCount: 0,
      dislikesCount: 0,
      qualityScore: BAYESIAN_PRIOR,
      isCommunityHit: false,
    });
  }

  try {
    if (!recipeId) {
      const dealIds = Array.from(
        new Set(
          meal.ingredients_used
            .map((ing) => ing.deal_id)
            .filter((dealId): dealId is string => typeof dealId === "string" && dealId.length > 0)
        )
      );

      const [{ data: profile }, dealRowsRes] = await Promise.all([
        supabase
          .from("user_profiles")
          .select("household_size")
          .eq("user_id", user.id)
          .maybeSingle(),
        dealIds.length > 0
          ? supabase.from("deals").select("id, name").in("id", dealIds)
          : Promise.resolve({ data: [] as { id: string; name: string }[] }),
      ]);

      const dealNamesById = new Map<string, string>();
      for (const deal of dealRowsRes.data ?? []) {
        dealNamesById.set(deal.id, deal.name);
      }

      const ensured = await ensureCandidateRecipeForMeal(
        admin,
        meal,
        {
          userId: user.id,
          mode: plan.mode,
          householdSize: profile?.household_size ?? 1,
        },
        dealNamesById
      );
      recipeId = ensured.recipeId;
    }

    if (vote === 0) {
      const { error: deleteError } = await admin
        .from("recipe_feedback")
        .delete()
        .eq("user_id", user.id)
        .eq("recipe_id", recipeId);

      if (deleteError) {
        throw new Error(`Failed to delete recipe_feedback: ${deleteError.message}`);
      }
    } else {
      const { error: upsertError } = await admin
        .from("recipe_feedback")
        .upsert(
          {
            user_id: user.id,
            recipe_id: recipeId,
            vote,
          },
          { onConflict: "user_id,recipe_id" }
        );

      if (upsertError) {
        throw new Error(`Failed to upsert recipe_feedback: ${upsertError.message}`);
      }
    }

    const { data: scoreRows, error: rpcError } = await admin.rpc(
      "recompute_recipe_score",
      { p_recipe_id: recipeId }
    );

    if (rpcError) {
      throw new Error(`recompute_recipe_score failed: ${rpcError.message}`);
    }

    const scoreRow = Array.isArray(scoreRows) ? scoreRows[0] : scoreRows;
    const likesCount = Number(scoreRow?.likes_count ?? 0);
    const dislikesCount = Number(scoreRow?.dislikes_count ?? 0);
    const qualityScore = Number(scoreRow?.quality_score ?? BAYESIAN_PRIOR);

    return NextResponse.json({
      ok: true,
      recipeId,
      userVote: vote === 0 ? null : vote,
      likesCount,
      dislikesCount,
      qualityScore,
      isCommunityHit: shouldShowCommunityHitBadge(likesCount, dislikesCount),
    });
  } catch (err) {
    console.error("[meals/feedback] Error saving meal vote:", err);
    return NextResponse.json(
      { error: dict.planView.feedbackFailed },
      { status: 500 }
    );
  }
}
