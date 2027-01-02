import { NextResponse } from "next/server";
import {
  listAdminRecipes,
  normalizeNullableTitle,
  normalizeSteps,
  validateApprovalReadiness,
} from "@/lib/admin/recipes";
import { requireAdminUser } from "@/lib/auth/admin";
import {
  buildRecipeFingerprint,
  buildRecipeSlug,
} from "@/lib/recipes/candidates";
import {
  AdminCreateRecipeSchema,
  AdminRecipesQuerySchema,
} from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";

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

export async function GET(request: Request) {
  const auth = await requireAdminUser();
  if (auth.status !== "authorized") {
    return authErrorResponse(auth.status);
  }

  const { searchParams } = new URL(request.url);
  const parsed = AdminRecipesQuerySchema.safeParse({
    status: searchParams.get("status") ?? "all",
    mode: searchParams.get("mode") || undefined,
    slot: searchParams.get("slot") || undefined,
    source: searchParams.get("source") || undefined,
    q: searchParams.get("q") || undefined,
    sort: searchParams.get("sort") ?? "newest",
    page: searchParams.get("page") ?? 1,
    limit: searchParams.get("limit") ?? 24,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters.", issues: parsed.error.flatten() },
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

  try {
    const result = await listAdminRecipes(admin, parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("[admin/recipes] GET failed:", err);
    return NextResponse.json(
      { error: "Failed to load recipes." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (auth.status !== "authorized") {
    return authErrorResponse(auth.status);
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

  const parsed = AdminCreateRecipeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const titlePl = normalizeNullableTitle(data.title_pl);
  const titleUa = normalizeNullableTitle(data.title_ua);
  const stepsPl = normalizeSteps(data.steps_pl);
  const stepsUa = normalizeSteps(data.steps_ua);
  const slotTypes = Array.from(new Set(data.slot_types));
  const modeTags = Array.from(new Set(data.mode_tags));
  const allergenFlags = Array.from(
    new Set(data.allergen_flags.map((f) => f.toLowerCase().trim()).filter(Boolean))
  ).sort();

  if (!titlePl && !titleUa) {
    return NextResponse.json(
      { error: "Provide at least one title (PL or UA)." },
      { status: 400 }
    );
  }

  if (data.status === "approved") {
    const readiness = validateApprovalReadiness({
      title_pl: titlePl,
      title_ua: titleUa,
      steps_pl: stepsPl,
      steps_ua: stepsUa,
      slot_types: slotTypes,
      ingredients: data.ingredients,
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

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const nonPantryKeys = data.ingredients
    .filter((i) => i.role !== "pantry")
    .map((i) => i.ingredient_key);
  const fingerprint = buildRecipeFingerprint(
    slotTypes[0],
    nonPantryKeys.length > 0 ? nonPantryKeys : [titlePl ?? titleUa ?? "recipe"]
  );
  const slug = buildRecipeSlug(titlePl ?? titleUa ?? "recipe", fingerprint);

  const { data: created, error } = await admin
    .from("recipes")
    .insert({
      slug,
      status: data.status,
      source: "admin",
      title_pl: titlePl,
      title_ua: titleUa,
      steps_pl: stepsPl,
      steps_ua: stepsUa,
      slot_types: slotTypes,
      mode_tags: modeTags,
      prep_time_min: data.prep_time_min ?? null,
      cook_method: data.cook_method ?? null,
      allergen_flags: allergenFlags,
      ingredients: data.ingredients,
      fingerprint,
      created_by_user_id: auth.userId,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        {
          error:
            "A recipe with the same slug or ingredient fingerprint already exists.",
        },
        { status: 409 }
      );
    }
    console.error("[admin/recipes] POST failed:", error);
    return NextResponse.json(
      { error: "Failed to create recipe." },
      { status: 500 }
    );
  }

  return NextResponse.json({ recipe: created }, { status: 201 });
}
