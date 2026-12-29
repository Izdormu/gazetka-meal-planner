export type AiTask = "parse_flyer" | "generate_plan" | "swap_meal";

export const AI_TASKS: readonly AiTask[] = [
  "parse_flyer",
  "generate_plan",
  "swap_meal",
] as const;

/**
 * Estimated Google AI Studio Free-Tier daily request (RPD) limits per model.
 * Resets daily at 00:00 Pacific Time (America/Los_Angeles).
 */
export const MODEL_DAILY_RPD_LIMITS: Record<string, number> = {
  "gemini-4-helium": 20,
  "gemini-helium": 20,
  "gemini-4-hydrogen": 20,
  "gemini-3.8-flash": 20,
  "gemini-3.6-flash": 20,
  "gemini-3-flash-preview": 20,
  "gemini-3.5-flash-lite": 500,
  "gemini-3.1-flash-lite": 500,
  "gemini-3.1-flash-lite-preview": 500,
  "gemma-4-31b-it": 14400,
};

export const MODEL_DISPLAY_LABELS: Record<string, string> = {
  "gemini-4-helium": "Gemini 4 Helium",
  "gemini-helium": "Gemini Helium",
  "gemini-4-hydrogen": "Gemini 4 Hydrogen",
  "gemini-3.8-flash": "Gemini 3.8 Flash",
  "gemini-3.6-flash": "Gemini 3.6 Flash",
  "gemini-3-flash-preview": "Gemini 3 Flash",
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash Lite",
  "gemini-3.1-flash-lite": "Gemini 3.1 Flash Lite",
  "gemini-3.1-flash-lite-preview": "Gemini 3.1 Flash Lite Preview",
  "gemma-4-31b-it": "Gemma 4 31B",
};

/**
 * Strictly disjoint per-task model cascades (zero overlap across tasks).
 * - parse_flyer:   80 RPD dedicated Vision/PDF pool (4 models)
 * - generate_plan: 540 RPD dedicated meal-plan pool (3 models)
 * - swap_meal:     1,000 RPD fast-swap pool + 14,400 RPD Gemma reserve (3 models)
 */
export const TASK_MODEL_CASCADES: Record<AiTask, readonly string[]> = {
  parse_flyer: [
    "gemini-4-helium",
    "gemini-helium",
    "gemini-4-hydrogen",
    "gemini-3.8-flash",
  ],
  generate_plan: [
    "gemini-3.6-flash",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite",
  ],
  swap_meal: [
    "gemini-3.1-flash-lite",
    "gemini-3.1-flash-lite-preview",
    "gemma-4-31b-it",
  ],
};

export function getModelDisplayLabel(model: string): string {
  return MODEL_DISPLAY_LABELS[model] ?? model;
}

export function isGemmaModel(model: string): boolean {
  return model.trim().toLowerCase().startsWith("gemma-");
}

/**
 * Returns the current date string (YYYY-MM-DD) in America/Los_Angeles.
 */
export function getPacificDateString(now: Date = new Date()): string {
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = dateParts.find((p) => p.type === "year")?.value ?? "1970";
  const month = dateParts.find((p) => p.type === "month")?.value ?? "01";
  const day = dateParts.find((p) => p.type === "day")?.value ?? "01";

  return `${year}-${month}-${day}`;
}

/**
 * Computes the UTC ISO timestamp corresponding to 00:00:00 today in
 * America/Los_Angeles (Google AI Free-Tier RPD reset window).
 * Probes shortOffset at +8h UTC from local midnight (00:00 PST / 01:00 PDT)
 * to avoid DST transition ambiguity.
 */
export function getPacificDayStartUtcIso(now: Date = new Date()): string {
  const [yearStr, monthStr, dayStr] = getPacificDateString(now).split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const utcMidnight = Date.UTC(year, month - 1, day, 0, 0, 0);
  const probeDate = new Date(utcMidnight + 8 * 60 * 60 * 1000);
  const tzParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    timeZoneName: "shortOffset",
  }).formatToParts(probeDate);

  const offsetText =
    tzParts.find((p) => p.type === "timeZoneName")?.value ?? "GMT-8";
  const match = offsetText.match(/GMT([+-]\d{1,2})(?::(\d{2}))?/i);
  const offsetHours = match ? Number(match[1]) : -8;
  const offsetMinutes = match && match[2] ? Number(match[2]) : 0;
  const sign = offsetHours < 0 ? -1 : 1;
  const totalOffsetMs =
    (Math.abs(offsetHours) * 60 + offsetMinutes) * 60 * 1000 * sign;

  return new Date(utcMidnight - totalOffsetMs).toISOString();
}
