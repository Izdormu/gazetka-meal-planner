import { NextResponse } from "next/server";
import { getAdminAiCascadeOverview } from "@/lib/admin/ai-settings";
import { fetchPacificDayModelCounts } from "@/lib/ai/gemini";
import {
  getPacificDateString,
  getPacificDayStartUtcIso,
  MODEL_DAILY_RPD_LIMITS,
} from "@/lib/ai/models";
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
        error: "Invalid model, daily_rpd_limit, or used_today value.",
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

  const {
    model,
    daily_rpd_limit: incomingLimit,
    used_today: incomingUsedToday,
    reset,
  } = parsed.data;

  try {
    if (reset === true) {
      const { error: deleteError } = await admin
        .from("ai_model_limits")
        .delete()
        .eq("model", model);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      const payload = await getAdminAiCascadeOverview(admin);
      return NextResponse.json(payload, { status: 200 });
    }

    const now = new Date();
    const todayPtDate = getPacificDateString(now);
    const ptStartIso = getPacificDayStartUtcIso(now);

    const [existingResult, ptCounts] = await Promise.all([
      admin
        .from("ai_model_limits")
        .select("model, daily_rpd_limit, used_offset, used_offset_pt_date")
        .eq("model", model)
        .maybeSingle(),
      fetchPacificDayModelCounts(admin, ptStartIso),
    ]);

    if (existingResult.error) {
      throw new Error(existingResult.error.message);
    }

    const existingRow = existingResult.data;
    const defaultLimit = MODEL_DAILY_RPD_LIMITS[model];

    const nextLimit =
      incomingLimit !== undefined
        ? incomingLimit === null ||
          (defaultLimit !== undefined && incomingLimit === defaultLimit)
          ? null
          : incomingLimit
        : (existingRow?.daily_rpd_limit ?? null);

    const loggedToday = ptCounts[model] ?? 0;

    let nextUsedOffset = 0;
    let nextPtDate: string | null = null;

    if (incomingUsedToday !== undefined) {
      if (incomingUsedToday !== null) {
        const diff = incomingUsedToday - loggedToday;
        if (diff !== 0) {
          nextUsedOffset = diff;
          nextPtDate = todayPtDate;
        }
      }
    } else if (
      existingRow?.used_offset_pt_date === todayPtDate &&
      existingRow.used_offset !== 0
    ) {
      nextUsedOffset = existingRow.used_offset;
      nextPtDate = todayPtDate;
    }

    if (nextLimit === null && nextUsedOffset === 0) {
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
            used_offset: nextUsedOffset,
            used_offset_pt_date: nextPtDate,
            updated_at: now.toISOString(),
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
    console.error("[admin/ai-model-limits] Failed to update RPD values:", err);
    return NextResponse.json(
      { error: "Failed to save model RPD settings." },
      { status: 500 }
    );
  }
}
