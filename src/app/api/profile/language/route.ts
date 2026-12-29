import { NextResponse } from "next/server";
import { z } from "zod";
import { LANGUAGE_COOKIE_NAME } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

const LanguagePayloadSchema = z.object({
  language: z.enum(["pl", "ua"]),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = LanguagePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid language value." },
      { status: 400 }
    );
  }

  const { language } = parsed.data;

  // Persist to user_profiles when authenticated (RLS enforces owner-only writes).
  const supabase = await createClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { error } = await supabase
        .from("user_profiles")
        .upsert({ user_id: user.id, language }, { onConflict: "user_id" });

      if (error) {
        console.error("[profile/language] Failed to sync language:", error);
      }
    }
  }

  const response = NextResponse.json({ language });
  response.cookies.set(LANGUAGE_COOKIE_NAME, language, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return response;
}
