import { NextResponse } from "next/server";
import { z } from "zod";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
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

  const patch: { is_bought?: boolean; already_at_home?: boolean } = {};
  if (parsed.data.is_bought !== undefined) {
    patch.is_bought = parsed.data.is_bought;
  }
  if (parsed.data.already_at_home !== undefined) {
    patch.already_at_home = parsed.data.already_at_home;
  }

  // Authenticated SSR client relies on RLS policies scoped to meal_plans.user_id = auth.uid().
  const { data: updatedItem, error: updateError } = await supabase
    .from("shopping_items")
    .update(patch)
    .eq("id", id)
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

  return NextResponse.json({ item: updatedItem });
}
