import { NextResponse } from "next/server";
import {
  getAdminUsageReport,
  UsagePeriodSchema,
  UsageSortSchema,
} from "@/lib/admin/usage";
import { requireAdminUser } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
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

  const { searchParams } = new URL(request.url);
  const parsedPeriod = UsagePeriodSchema.safeParse(
    searchParams.get("period") ?? "today"
  );
  const parsedSort = UsageSortSchema.safeParse(
    searchParams.get("sort") ?? "tokens_desc"
  );

  if (!parsedPeriod.success || !parsedSort.success) {
    return NextResponse.json(
      { error: "Invalid period or sort parameter." },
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
    const report = await getAdminUsageReport(admin, {
      period: parsedPeriod.data,
      sort: parsedSort.data,
    });
    return NextResponse.json(report, { status: 200 });
  } catch (err) {
    console.error("[admin/usage] Failed to build usage report:", err);
    return NextResponse.json(
      { error: "Failed to load AI usage analytics." },
      { status: 500 }
    );
  }
}
