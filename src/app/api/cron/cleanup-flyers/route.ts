import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { cleanupExpiredFlyers } from "@/lib/flyers/lifecycle";
import { createAdminClient } from "@/lib/supabase/admin";

function isValidBearerSecret(
  authHeader: string | null,
  expectedSecret: string
): boolean {
  if (!authHeader) return false;
  const expectedHeader = `Bearer ${expectedSecret}`;
  const providedBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expectedHeader, "utf8");

  if (providedBuf.byteLength !== expectedBuf.byteLength) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (!isValidBearerSecret(authHeader, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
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
    console.error("[cron/cleanup-flyers] Scheduled cleanup failed:", err);
    return NextResponse.json(
      { error: "Failed to clean up expired flyers." },
      { status: 500 }
    );
  }
}
