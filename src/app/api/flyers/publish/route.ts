import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/admin";
import { inferIngredientKey } from "@/lib/recipes/ingredient-keys";
import { PublishFlyerRequestSchema } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (auth.status === "unconfigured") {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }
  if (auth.status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  if (auth.status === "forbidden") {
    return NextResponse.json(
      { error: "Forbidden: admin access required." },
      { status: 403 }
    );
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

  const parsed = PublishFlyerRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.flatten(),
      },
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

  const { store, valid_from, valid_to, deals } = parsed.data;

  const { data: flyer, error: flyerError } = await admin
    .from("flyers")
    .insert({
      store,
      valid_from,
      valid_to,
      status: "published",
    })
    .select("*")
    .single();

  if (flyerError || !flyer) {
    console.error("[flyers/publish] Failed to insert flyer:", flyerError);
    return NextResponse.json(
      { error: "Failed to create flyer record." },
      { status: 500 }
    );
  }

  const dealRows = deals.map((deal) => ({
    flyer_id: flyer.id,
    name: deal.name,
    category: deal.category,
    package_weight_g: deal.package_weight_g,
    promo_price_pln: deal.promo_price_pln,
    regular_price_pln: deal.regular_price_pln,
    promo_condition: deal.promo_condition,
    macros_per_100g: deal.macros_per_100g,
    ingredient_key: inferIngredientKey(deal.name),
  }));

  const { error: dealsError } = await admin.from("deals").insert(dealRows);

  if (dealsError) {
    console.error("[flyers/publish] Failed to insert deals:", dealsError);
    // Clean up orphaned flyer row so failed publishes don't leave partial data.
    await admin.from("flyers").delete().eq("id", flyer.id);
    return NextResponse.json(
      { error: "Failed to insert deals." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      flyer,
      insertedCount: dealRows.length,
    },
    { status: 201 }
  );
}
