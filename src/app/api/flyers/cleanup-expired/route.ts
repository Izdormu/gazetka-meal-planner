import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/admin";
import { cleanupExpiredFlyers } from "@/lib/flyers/lifecycle";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST() {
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

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  try {
    const summary = await cleanupExpiredFlyers(admin);
    return NextResponse.json({ ok: true, ...summary }, { status: 200 });
  } catch (err) {
    console.error("[flyers/cleanup-expired] Cleanup failed:", err);
    return NextResponse.json(
      { error: "Failed to clean up expired flyers." },
      { status: 500 }
    );
  }
}
