import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserAiQuota } from "@/lib/user-quota";

export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const quota = await getUserAiQuota(
    user.id,
    user.email,
    Boolean(user.email_confirmed_at),
    supabase
  );

  return NextResponse.json(quota, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
