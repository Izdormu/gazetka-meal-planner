import { NextResponse } from "next/server";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { syncMealPlanTotals } from "@/lib/plan-recalculate";
import { MAX_MANUAL_SHOPPING_ITEMS } from "@/lib/plan-validation";
import { AddManualShoppingItemSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { StoreSlug } from "@/types/database";
import type { DealSummary } from "@/types/plan-view";

function getWarsawTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function POST(request: Request) {
  const dict = getDictionary(await getServerLocale());

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: dict.generator.errors.unauthorized },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 400 }
    );
  }

  const parsed = AddManualShoppingItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: dict.shopping.quickAdd.addFailed,
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { planId, dealId, packagesCount } = parsed.data;

  // Verify plan ownership via RLS.
  const { data: planRow, error: planError } = await supabase
    .from("meal_plans")
    .select("id")
    .eq("id", planId)
    .maybeSingle();

  if (planError) {
    console.error("[shopping-items/manual] Plan lookup failed:", planError);
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 500 }
    );
  }
  if (!planRow) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 404 }
    );
  }

  // Verify deal exists and load metadata (readable under active/published flyer RLS).
  const { data: deal, error: dealError } = await supabase
    .from("deals")
    .select(
      "id, flyer_id, name, category, package_weight_g, promo_price_pln, regular_price_pln, promo_condition"
    )
    .eq("id", dealId)
    .maybeSingle();

  if (dealError) {
    console.error("[shopping-items/manual] Deal lookup failed:", dealError);
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 500 }
    );
  }
  if (!deal) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 404 }
    );
  }

  const today = getWarsawTodayIso();
  const { data: flyer, error: flyerError } = await supabase
    .from("flyers")
    .select("store, status, valid_from, valid_to")
    .eq("id", deal.flyer_id)
    .maybeSingle();

  if (flyerError) {
    console.error("[shopping-items/manual] Flyer lookup failed:", flyerError);
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 500 }
    );
  }

  if (
    !flyer ||
    !["active", "published"].includes(flyer.status) ||
    flyer.valid_from > today ||
    flyer.valid_to < today
  ) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.expiredDeal },
      { status: 400 }
    );
  }

  const store: StoreSlug = flyer.store;

  const dealSummary: DealSummary = {
    id: deal.id,
    name: deal.name,
    category: deal.category,
    package_weight_g: deal.package_weight_g,
    promo_price_pln: Number(deal.promo_price_pln),
    regular_price_pln:
      deal.regular_price_pln === null ? null : Number(deal.regular_price_pln),
    promo_condition: deal.promo_condition,
    store,
  };

  // Check for existing row sharing (plan_id, deal_id).
  const { data: existing, error: existingError } = await supabase
    .from("shopping_items")
    .select("*")
    .eq("plan_id", planId)
    .eq("deal_id", dealId)
    .maybeSingle();

  if (existingError) {
    console.error(
      "[shopping-items/manual] Existing item check failed:",
      existingError
    );
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 500 }
    );
  }

  if (existing) {
    if (!existing.is_manual) {
      return NextResponse.json(
        { error: dict.shopping.quickAdd.alreadyInList },
        { status: 409 }
      );
    }

    const nextCount = Math.min(20, existing.packages_count + packagesCount);
    const { data: updatedItem, error: updateError } = await supabase
      .from("shopping_items")
      .update({
        packages_count: nextCount,
        estimated_price_pln: Number(deal.promo_price_pln),
      })
      .eq("id", existing.id)
      .eq("is_manual", true)
      .select("*")
      .single();

    if (updateError || !updatedItem) {
      console.error(
        "[shopping-items/manual] Failed to increment manual item:",
        updateError
      );
      return NextResponse.json(
        { error: dict.shopping.quickAdd.addFailed },
        { status: 500 }
      );
    }

    const synced = await syncMealPlanTotals(supabase, planId);
    if (!synced.ok) {
      console.warn(
        "[shopping-items/manual] Totals sync warning after increment:",
        synced.error
      );
    }

    return NextResponse.json(
      {
        item: updatedItem,
        deal: dealSummary,
        ...(synced.ok ? { plan: synced.plan } : {}),
      },
      { status: 200 }
    );
  }

  const { count: manualCount, error: countError } = await supabase
    .from("shopping_items")
    .select("id", { count: "exact", head: true })
    .eq("plan_id", planId)
    .eq("is_manual", true);

  if (countError) {
    console.error(
      "[shopping-items/manual] Failed to count manual items:",
      countError
    );
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 500 }
    );
  }

  if ((manualCount ?? 0) >= MAX_MANUAL_SHOPPING_ITEMS) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.manualLimitReached },
      { status: 400 }
    );
  }

  const aisleCategory = deal.category?.trim() || "Inne";
  const { data: insertedItem, error: insertError } = await supabase
    .from("shopping_items")
    .insert({
      plan_id: planId,
      deal_id: dealId,
      is_manual: true,
      packages_count: packagesCount,
      aisle_category: aisleCategory,
      estimated_price_pln: Number(deal.promo_price_pln),
      is_bought: false,
      already_at_home: false,
    })
    .select("*")
    .single();

  if (insertError || !insertedItem) {
    console.error(
      "[shopping-items/manual] Failed to insert manual item:",
      insertError
    );
    return NextResponse.json(
      { error: dict.shopping.quickAdd.addFailed },
      { status: 500 }
    );
  }

  const synced = await syncMealPlanTotals(supabase, planId);
  if (!synced.ok) {
    console.warn(
      "[shopping-items/manual] Totals sync warning after insert:",
      synced.error
    );
  }

  return NextResponse.json(
    {
      item: insertedItem,
      deal: dealSummary,
      ...(synced.ok ? { plan: synced.plan } : {}),
    },
    { status: 201 }
  );
}
