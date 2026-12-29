import { NextResponse } from "next/server";
import { getAdminAiCascadeOverview } from "@/lib/admin/ai-settings";
import { MODEL_DAILY_RPD_LIMITS } from "@/lib/ai/models";
import { requireAdminUser } from "@/lib/auth/admin";
import { UpdateAiModelLimitSchema } from "@/lib/schemas";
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

  const parsed = UpdateAiModelLimitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid model or daily_rpd_limit value.",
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

  const { model, daily_rpd_limit: nextLimit } = parsed.data;
  const defaultLimit = MODEL_DAILY_RPD_LIMITS[model];

  try {
    if (
      nextLimit === null ||
      (defaultLimit !== undefined && nextLimit === defaultLimit)
    ) {
      const { error: deleteError } = await admin
        .from("ai_model_limits")
        .delete()
        .eq("model", model);

      if (deleteError) {
        throw new Error(deleteError.message);
      }
    } else {
      const { error: upsertError } = await admin
        .from("ai_model_limits")
        .upsert(
          {
            model,
            daily_rpd_limit: nextLimit,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "model" }
        );

      if (upsertError) {
        throw new Error(upsertError.message);
      }
    }

    const payload = await getAdminAiCascadeOverview(admin);
    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    console.error("[admin/ai-model-limits] Failed to update RPD limit:", err);
    return NextResponse.json(
      { error: "Failed to save model daily RPD limit." },
      { status: 500 }
    );
  }
}
