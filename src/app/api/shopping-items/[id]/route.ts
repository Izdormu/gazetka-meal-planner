import { NextResponse } from "next/server";
import { z } from "zod";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { syncMealPlanTotals } from "@/lib/plan-recalculate";
import { UpdateShoppingItemSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

const UuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const dict = getDictionary(await getServerLocale());
  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: dict.shopping.updateFailed },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: dict.shopping.updateFailed },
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
      { error: dict.shopping.updateFailed },
      { status: 400 }
    );
  }

  const parsed = UpdateShoppingItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: dict.shopping.updateFailed,
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const wantsQtyUpdate = parsed.data.packages_count !== undefined;

  if (wantsQtyUpdate) {
    const { data: existing, error: fetchError } = await supabase
      .from("shopping_items")
      .select("id, plan_id, is_manual")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      console.error("[shopping-items] Failed to inspect item:", fetchError);
      return NextResponse.json(
        { error: dict.shopping.updateFailed },
        { status: 500 }
      );
    }
    if (!existing) {
      return NextResponse.json(
        { error: dict.shopping.updateFailed },
        { status: 404 }
      );
    }
    if (!existing.is_manual) {
      return NextResponse.json(
        { error: dict.shopping.quickAdd.manualOnlyAction },
        { status: 403 }
      );
    }
  }

  const patch: {
    is_bought?: boolean;
    already_at_home?: boolean;
    packages_count?: number;
  } = {};
  if (parsed.data.is_bought !== undefined) {
    patch.is_bought = parsed.data.is_bought;
  }
  if (parsed.data.already_at_home !== undefined) {
    patch.already_at_home = parsed.data.already_at_home;
  }
  if (parsed.data.packages_count !== undefined) {
    patch.packages_count = parsed.data.packages_count;
  }

  // Authenticated SSR client relies on RLS policies scoped to meal_plans.user_id = auth.uid().
  let query = supabase.from("shopping_items").update(patch).eq("id", id);
  if (wantsQtyUpdate) {
    query = query.eq("is_manual", true);
  }
  const { data: updatedItem, error: updateError } = await query
    .select("*")
    .maybeSingle();

  if (updateError) {
    console.error("[shopping-items] Failed to update item:", updateError);
    return NextResponse.json(
      { error: dict.shopping.updateFailed },
      { status: 500 }
    );
  }

  if (!updatedItem) {
    return NextResponse.json(
      { error: dict.shopping.updateFailed },
      { status: 404 }
    );
  }

  if (wantsQtyUpdate) {
    const synced = await syncMealPlanTotals(supabase, updatedItem.plan_id);
    if (!synced.ok) {
      console.warn(
        "[shopping-items] Totals sync warning after quantity update:",
        synced.error
      );
    }
    return NextResponse.json({
      item: updatedItem,
      ...(synced.ok ? { plan: synced.plan } : {}),
    });
  }

  return NextResponse.json({ item: updatedItem });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const dict = getDictionary(await getServerLocale());
  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.removeFailed },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.removeFailed },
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

  const { data: existing, error: fetchError } = await supabase
    .from("shopping_items")
    .select("id, plan_id, is_manual")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error(
      "[shopping-items] Failed to inspect item for delete:",
      fetchError
    );
    return NextResponse.json(
      { error: dict.shopping.quickAdd.removeFailed },
      { status: 500 }
    );
  }
  if (!existing) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.removeFailed },
      { status: 404 }
    );
  }
  if (!existing.is_manual) {
    return NextResponse.json(
      { error: dict.shopping.quickAdd.manualOnlyAction },
      { status: 403 }
    );
  }

  const { error: deleteError } = await supabase
    .from("shopping_items")
    .delete()
    .eq("id", id)
    .eq("is_manual", true);

  if (deleteError) {
    console.error("[shopping-items] Failed to delete item:", deleteError);
    return NextResponse.json(
      { error: dict.shopping.quickAdd.removeFailed },
      { status: 500 }
    );
  }

  const synced = await syncMealPlanTotals(supabase, existing.plan_id);
  if (!synced.ok) {
    console.warn(
      "[shopping-items] Totals sync warning after delete:",
      synced.error
    );
  }

  return NextResponse.json({
    deletedId: id,
    ...(synced.ok ? { plan: synced.plan } : {}),
  });
}
