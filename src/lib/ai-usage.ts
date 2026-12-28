import { createAdminClient } from "@/lib/supabase/admin";

export type AiUsageMetadataLike =
  | {
      promptTokenCount?: number | null;
      candidatesTokenCount?: number | null;
      totalTokenCount?: number | null;
    }
  | null
  | undefined;

export type LogAiUsageParams = {
  userId: string | null | undefined;
  action: "parse_flyer" | "generate_plan" | "swap_meal" | string;
  model: string;
  usageMetadata: AiUsageMetadataLike;
};

function toNonNegativeInt(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.round(value);
}

/**
 * Non-blocking logger recording Gemini token usage into public.ai_usage_logs
 * via service_role. Never throws so logging failures cannot break API routes.
 */
export async function logAiUsage(params: LogAiUsageParams): Promise<void> {
  try {
    const admin = createAdminClient();
    if (!admin) {
      return;
    }

    const inputTokens = toNonNegativeInt(params.usageMetadata?.promptTokenCount);
    const outputTokens = toNonNegativeInt(
      params.usageMetadata?.candidatesTokenCount
    );
    const rawTotal = params.usageMetadata?.totalTokenCount;
    const totalTokens =
      typeof rawTotal === "number" && Number.isFinite(rawTotal) && rawTotal >= 0
        ? Math.round(rawTotal)
        : inputTokens + outputTokens;

    const { error } = await admin.from("ai_usage_logs").insert({
      user_id: params.userId ?? null,
      action: params.action,
      model: params.model,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      total_tokens: totalTokens,
    });

    if (error) {
      console.error("[ai-usage] Failed to insert usage log:", error);
    }
  } catch (err) {
    console.error("[ai-usage] Unexpected logging error:", err);
  }
}
