export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

/**
 * Resolves the Gemini model name from GEMINI_MODEL env var with a safe default.
 */
export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}
