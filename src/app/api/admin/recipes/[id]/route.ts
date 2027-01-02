import { NextResponse } from "next/server";
import {
  normalizeNullableTitle,
  normalizeSteps,
  validateApprovalReadiness,
} from "@/lib/admin/recipes";
import { requireAdminUser } from "@/lib/auth/admin";
import { isValidUuid } from "@/lib/plan-validation";
import { buildRecipeFingerprint } from "@/lib/recipes/candidates";
import { AdminUpdateRecipeSchema } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function authErrorResponse(status: "unconfigured" | "unauthenticated" | "forbidden") {
  if (status === "unconfigured") {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }
  if (status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  return NextResponse.json(
    { error: "Forbidden: admin access required." },
    { status: 403 }
  );
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireAdminUser();
  if (auth.status !== "authorized") {
    return authErrorResponse(auth.status);
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid recipe ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = AdminUpdateRecipeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const { data: existing, error: fetchError } = await admin
    .from("recipes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error("[admin/recipes/[id]] Fetch failed:", fetchError);
    return NextResponse.json(
      { error: "Failed to load recipe." },
      { status: 500 }
    );
  }
  if (!existing) {
    return NextResponse.json({ error: "Recipe not found." }, { status: 404 });
  }

  const input = parsed.data;
  const nextTitlePl =
    input.title_pl !== undefined
      ? normalizeNullableTitle(input.title_pl)
      : existing.title_pl;
  const nextTitleUa =
    input.title_ua !== undefined
      ? normalizeNullableTitle(input.title_ua)
      : existing.title_ua;
  const nextStepsPl =
    input.steps_pl !== undefined
      ? normalizeSteps(input.steps_pl)
      : existing.steps_pl;
  const nextStepsUa =
    input.steps_ua !== undefined
      ? normalizeSteps(input.steps_ua)
      : existing.steps_ua;
  const nextSlotTypes =
    input.slot_types !== undefined
      ? Array.from(new Set(input.slot_types))
      : existing.slot_types;
  const nextModeTags =
    input.mode_tags !== undefined
      ? Array.from(new Set(input.mode_tags))
      : existing.mode_tags;
  const nextAllergens =
    input.allergen_flags !== undefined
      ? Array.from(
          new Set(
            input.allergen_flags.map((f) => f.toLowerCase().trim()).filter(Boolean)
          )
        ).sort()
      : existing.allergen_flags;
  const nextIngredients =
    input.ingredients !== undefined ? input.ingredients : existing.ingredients;
  const nextStatus = input.status ?? existing.status;

  if (!nextTitlePl && !nextTitleUa) {
    return NextResponse.json(
      { error: "At least one title (PL or UA) is required." },
      { status: 400 }
    );
  }

  if (nextStatus === "approved") {
    const readiness = validateApprovalReadiness({
      title_pl: nextTitlePl,
      title_ua: nextTitleUa,
      steps_pl: nextStepsPl,
      steps_ua: nextStepsUa,
      slot_types: nextSlotTypes,
      ingredients: nextIngredients,
    });
    if (!readiness.ok) {
      return NextResponse.json(
        {
          error: `Cannot approve incomplete recipe. Missing: ${readiness.missing.join(", ")}`,
          missing: readiness.missing,
        },
        { status: 400 }
      );
    }
  }

  const patch: Database["public"]["Tables"]["recipes"]["Update"] = {};
  if (input.title_pl !== undefined) patch.title_pl = nextTitlePl;
  if (input.title_ua !== undefined) patch.title_ua = nextTitleUa;
  if (input.steps_pl !== undefined) patch.steps_pl = nextStepsPl;
  if (input.steps_ua !== undefined) patch.steps_ua = nextStepsUa;
  if (input.slot_types !== undefined) patch.slot_types = nextSlotTypes;
  if (input.mode_tags !== undefined) patch.mode_tags = nextModeTags;
  if (input.prep_time_min !== undefined) patch.prep_time_min = input.prep_time_min;
  if (input.cook_method !== undefined) patch.cook_method = input.cook_method;
  if (input.allergen_flags !== undefined) patch.allergen_flags = nextAllergens;
  if (input.ingredients !== undefined) patch.ingredients = nextIngredients;
  if (input.status !== undefined) patch.status = nextStatus;

  // Recompute fingerprint only when slot_types or ingredients changed.
  if (input.slot_types !== undefined || input.ingredients !== undefined) {
    const primarySlot = nextSlotTypes[0];
    if (primarySlot) {
      const nonPantryKeys = nextIngredients
        .filter((i) => i.role !== "pantry")
        .map((i) => i.ingredient_key);
      const nextFingerprint = buildRecipeFingerprint(
        primarySlot,
        nonPantryKeys.length > 0
          ? nonPantryKeys
          : [nextTitlePl ?? nextTitleUa ?? "recipe"]
      );
      if (nextFingerprint !== existing.fingerprint) {
        patch.fingerprint = nextFingerprint;
      }
    }
  }

  const { data: updated, error: updateError } = await admin
    .from("recipes")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (updateError) {
    if (updateError.code === "23505") {
      return NextResponse.json(
        {
          error:
            "Another recipe already exists with this ingredient fingerprint.",
        },
        { status: 409 }
      );
    }
    console.error("[admin/recipes/[id]] PATCH failed:", updateError);
    return NextResponse.json(
      { error: "Failed to update recipe." },
      { status: 500 }
    );
  }

  return NextResponse.json({ recipe: updated }, { status: 200 });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireAdminUser();
  if (auth.status !== "authorized") {
    return authErrorResponse(auth.status);
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid recipe ID." }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const { error } = await admin.from("recipes").delete().eq("id", id);
  if (error) {
    console.error("[admin/recipes/[id]] DELETE failed:", error);
    return NextResponse.json(
      { error: "Failed to delete recipe." },
      { status: 500 }
    );
  }

  return NextResponse.json({ deletedId: id }, { status: 200 });
}
