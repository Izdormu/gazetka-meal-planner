import type {
  GenerateContentConfig,
  GenerateContentParameters,
  GenerateContentResponse,
  GoogleGenAI,
} from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

export const DEFAULT_FALLBACK_GEMINI_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
] as const;

/**
 * Resolves the primary Gemini model name from GEMINI_MODEL env var with a safe default.
 */
export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

/**
 * Returns the ordered, deduplicated Gemini model chain:
 * primary model (GEMINI_MODEL or gemini-3.5-flash) followed by fallback models
 * (comma-separated GEMINI_FALLBACK_MODELS or DEFAULT_FALLBACK_GEMINI_MODELS).
 */
export function getGeminiModelChain(): string[] {
  const primary = getGeminiModel();
  const envFallbacks = process.env.GEMINI_FALLBACK_MODELS?.split(",")
    .map((m) => m.trim())
    .filter((m) => m.length > 0);

  const fallbacks =
    envFallbacks && envFallbacks.length > 0
      ? envFallbacks
      : [...DEFAULT_FALLBACK_GEMINI_MODELS];

  const seen = new Set<string>();
  const chain: string[] = [];

  for (const model of [primary, ...fallbacks]) {
    if (!seen.has(model)) {
      seen.add(model);
      chain.push(model);
    }
  }

  return chain;
}

export type FallbackGenerateOptions = {
  contents: GenerateContentParameters["contents"];
  config?: GenerateContentConfig;
  primaryTimeoutMs?: number;
  fallbackTimeoutMs?: number;
  lastFallbackTimeoutMs?: number;
};

/**
 * Calls Gemini generateContent using the configured model chain with per-attempt
 * AbortSignal timeouts so a stalled or rate-limited primary model automatically
 * falls back before Vercel's 60s function limit triggers a 504 error.
 */
export async function generateContentWithFallback(
  ai: GoogleGenAI,
  params: FallbackGenerateOptions
): Promise<{ response: GenerateContentResponse; model: string }> {
  const models = getGeminiModelChain();
  const primaryTimeoutMs = params.primaryTimeoutMs ?? 20_000;
  const fallbackTimeoutMs = params.fallbackTimeoutMs ?? 20_000;
  const lastFallbackTimeoutMs = params.lastFallbackTimeoutMs ?? 15_000;

  let lastError: unknown;

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    const timeoutMs =
      i === 0
        ? primaryTimeoutMs
        : i === models.length - 1
          ? lastFallbackTimeoutMs
          : fallbackTimeoutMs;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(
        new Error(`Gemini model ${model} timed out after ${timeoutMs}ms`)
      );
    }, timeoutMs);

    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          ...params.config,
          abortSignal: controller.signal,
        },
      });
      return { response, model };
    } catch (err) {
      lastError = err;
      const reason = err instanceof Error ? err.message : String(err);
      console.warn(
        `[gemini] Model "${model}" failed, trying fallback if available:`,
        reason
      );
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini models in fallback chain failed.");
}
