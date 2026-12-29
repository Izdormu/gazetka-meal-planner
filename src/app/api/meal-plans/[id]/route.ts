import { NextResponse } from "next/server";
import { z } from "zod";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

const UuidSchema = z.string().uuid();

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const dict = getDictionary(await getServerLocale());
  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: dict.planView.deletePlanFailed },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: dict.planView.deletePlanFailed },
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

  // Authenticated SSR client enforces ownership via RLS (meals & shopping_items cascade).
  const { data: deleted, error: deleteError } = await supabase
    .from("meal_plans")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (deleteError) {
    console.error("[meal-plans] Failed to delete plan:", deleteError);
    return NextResponse.json(
      { error: dict.planView.deletePlanFailed },
      { status: 500 }
    );
  }

  if (!deleted) {
    return NextResponse.json(
      { error: dict.planView.deletePlanFailed },
      { status: 404 }
    );
  }

  return NextResponse.json({ deletedId: deleted.id });
}
