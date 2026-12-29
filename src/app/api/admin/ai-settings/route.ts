import { NextResponse } from "next/server";
import { getAdminAiCascadeOverview } from "@/lib/admin/ai-settings";
import { requireAdminUser } from "@/lib/auth/admin";
import { UpdateAiTaskSettingSchema } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";

function authFailureResponse(
  status: "unconfigured" | "unauthenticated" | "forbidden"
) {
  if (status === "unconfigured") {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }
  if (status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  return NextResponse.json(
    { error: "Forbidden: admin access required." },
    { status: 403 }
  );
}

export async function GET() {
  const auth = await requireAdminUser();
  if (auth.status !== "authorized") {
    return authFailureResponse(auth.status);
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  try {
    const payload = await getAdminAiCascadeOverview(admin);
    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    console.error("[admin/ai-settings] Failed to load AI settings:", err);
    return NextResponse.json(
      { error: "Failed to load AI task cascade settings." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminUser();
  if (auth.status !== "authorized") {
    return authFailureResponse(auth.status);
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

  const parsed = UpdateAiTaskSettingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid task or override_model value.",
        details: parsed.error.flatten(),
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

  try {
    const { error: upsertError } = await admin.from("ai_task_settings").upsert(
      {
        task: parsed.data.task,
        override_model: parsed.data.override_model,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "task" }
    );

    if (upsertError) {
      throw new Error(upsertError.message);
    }

    const payload = await getAdminAiCascadeOverview(admin);
    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    console.error("[admin/ai-settings] Failed to update AI setting:", err);
    return NextResponse.json(
      { error: "Failed to save AI task override." },
      { status: 500 }
    );
  }
}
