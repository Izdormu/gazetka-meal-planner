import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentConfig,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";
import {
  AI_TASKS,
  getModelDisplayLabel,
  getPacificDateString,
  getPacificDayStartUtcIso,
  isGemmaModel,
  MODEL_DAILY_RPD_LIMITS,
  MODEL_DISPLAY_LABELS,
  TASK_MODEL_CASCADES,
  type AiTask,
} from "./models";

export {
  AI_TASKS,
  getModelDisplayLabel,
  getPacificDateString,
  getPacificDayStartUtcIso,
  isGemmaModel,
  MODEL_DAILY_RPD_LIMITS,
  MODEL_DISPLAY_LABELS,
  TASK_MODEL_CASCADES,
};
export type { AiTask };

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Instantiates the GoogleGenAI client pinned to API version `v1beta` so both
 * stable models, `-preview` models (gemini-3-flash-preview,
 * gemini-3.1-flash-lite-preview), and Gemini Files API are always supported.
 */
export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: "v1beta" },
  });
}

/**
 * Resolves the primary Gemini model name from GEMINI_MODEL env var with a safe default.
 */
export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

/**
 * Counts ai_usage_logs rows per model since 00:00 America/Los_Angeles
 * (Google AI Free-Tier RPD reset window).
 */
export async function fetchPacificDayModelCounts(
  admin: SupabaseClient<Database>,
  cutoffIso: string = getPacificDayStartUtcIso()
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const pageSize = 1000;

  for (let offset = 0; offset < 20_000; offset += pageSize) {
    const { data, error } = await admin
      .from("ai_usage_logs")
      .select("model")
      .gte("created_at", cutoffIso)
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(`Failed to query PT model usage counts: ${error.message}`);
    }

    if (!data || data.length === 0) {
      break;
    }

    for (const row of data) {
      const model = row.model?.trim();
      if (!model) continue;
      counts[model] = (counts[model] ?? 0) + 1;
    }

    if (data.length < pageSize) {
      break;
    }
  }

  return counts;
}

export type ModelLimitOverrides = {
  customLimits: Record<string, number>;
  usedOffsets: Record<string, number>;
};

/**
 * Loads admin-edited daily RPD limits and active PT-day used RPD offsets
 * from public.ai_model_limits.
 */
export async function fetchModelLimitOverrides(
  admin: SupabaseClient<Database>,
  todayPtDate: string = getPacificDateString()
): Promise<ModelLimitOverrides> {
  const { data, error } = await admin
    .from("ai_model_limits")
    .select("model, daily_rpd_limit, used_offset, used_offset_pt_date");

  if (error) {
    throw new Error(`Failed to query ai_model_limits: ${error.message}`);
  }

  const customLimits: Record<string, number> = {};
  const usedOffsets: Record<string, number> = {};

  for (const row of data ?? []) {
    const model = row.model?.trim();
    if (!model) continue;

    if (
      typeof row.daily_rpd_limit === "number" &&
      Number.isFinite(row.daily_rpd_limit) &&
      row.daily_rpd_limit >= 1
    ) {
      customLimits[model] = Math.floor(row.daily_rpd_limit);
    }

    if (
      row.used_offset_pt_date === todayPtDate &&
      typeof row.used_offset === "number" &&
      Number.isFinite(row.used_offset) &&
      row.used_offset !== 0
    ) {
      usedOffsets[model] = Math.trunc(row.used_offset);
    }
  }

  return { customLimits, usedOffsets };
}

type TaskRuntimeState = {
  overrideModel: string | null;
  todayCounts: Record<string, number>;
  modelLimits: Record<string, number>;
};

/**
 * Reads per-task manual override, current PT-day RPD counts (including admin
 * used offsets for today PT), and custom per-model RPD limits.
 * Never throws so DB/config hiccups cannot block AI generation.
 */
async function readTaskRuntimeState(task: AiTask): Promise<TaskRuntimeState> {
  try {
    const admin = createAdminClient();
    if (!admin) {
      return {
        overrideModel: null,
        todayCounts: {},
        modelLimits: { ...MODEL_DAILY_RPD_LIMITS },
      };
    }

    const now = new Date();
    const todayPtDate = getPacificDateString(now);
    const ptStartIso = getPacificDayStartUtcIso(now);

    const [settingResult, loggedCounts, overrides] = await Promise.all([
      admin
        .from("ai_task_settings")
        .select("override_model")
        .eq("task", task)
        .maybeSingle(),
      fetchPacificDayModelCounts(admin, ptStartIso),
      fetchModelLimitOverrides(admin, todayPtDate).catch((err) => {
        const reason = err instanceof Error ? err.message : String(err);
        console.warn(
          `[gemini] [${task}] Failed to read ai_model_limits, using defaults:`,
          reason
        );
        return {
          customLimits: {} as Record<string, number>,
          usedOffsets: {} as Record<string, number>,
        };
      }),
    ]);

    if (settingResult.error) {
      console.warn(
        `[gemini] [${task}] Failed to read ai_task_settings:`,
        settingResult.error.message
      );
    }

    const effectiveTodayCounts: Record<string, number> = { ...loggedCounts };
    for (const [model, offset] of Object.entries(overrides.usedOffsets)) {
      effectiveTodayCounts[model] = Math.max(
        0,
        (loggedCounts[model] ?? 0) + offset
      );
    }

    const rawOverride = settingResult.data?.override_model;
    const overrideModel =
      typeof rawOverride === "string" && rawOverride.trim().length > 0
        ? rawOverride.trim()
        : null;

    return {
      overrideModel,
      todayCounts: effectiveTodayCounts,
      modelLimits: { ...MODEL_DAILY_RPD_LIMITS, ...overrides.customLimits },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(
      `[gemini] [${task}] Unable to read task runtime state, proceeding with default cascade:`,
      reason
    );
    return {
      overrideModel: null,
      todayCounts: {},
      modelLimits: { ...MODEL_DAILY_RPD_LIMITS },
    };
  }
}

function buildModelsToTry(
  task: AiTask,
  overrideModel: string | null,
  todayCounts: Record<string, number>,
  modelLimits: Record<string, number>
): string[] {
  const cascade = [...TASK_MODEL_CASCADES[task]];
  const nonExhaustedCascade = cascade.filter((model) => {
    const limit = modelLimits[model];
    if (limit === undefined) return true;
    return (todayCounts[model] ?? 0) < limit;
  });

  const seen = new Set<string>();
  const ordered: string[] = [];
  const pushUnique = (model: string) => {
    const trimmed = model.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    ordered.push(trimmed);
  };

  if (overrideModel) {
    // Manual Override always tries the forced model first, bypassing local RPD pre-filter.
    pushUnique(overrideModel);
    for (const model of nonExhaustedCascade) {
      pushUnique(model);
    }
    if (nonExhaustedCascade.length === 0 && cascade.length > 0) {
      pushUnique(cascade[cascade.length - 1]);
    }
    return ordered;
  }

  // Auto mode: pre-filter locally exhausted models.
  for (const model of nonExhaustedCascade) {
    pushUnique(model);
  }

  if (ordered.length === 0 && cascade.length > 0) {
    const lastResort = cascade[cascade.length - 1];
    console.warn(
      `[gemini] [${task}] All cascade models appear exhausted locally; attempting last-resort model "${lastResort}".`
    );
    pushUnique(lastResort);
  }

  return ordered;
}

/**
 * Resolves the ordered list of candidate models for a task after applying
 * admin overrides, PT-day RPD pre-filtering, optional skipped models, and offset.
 */
export async function resolveTaskCascadeCandidates(
  task: AiTask,
  options?: { skipModels?: string[]; fallbackOffset?: number }
): Promise<string[]> {
  const { overrideModel, todayCounts, modelLimits } =
    await readTaskRuntimeState(task);
  const ordered = buildModelsToTry(task, overrideModel, todayCounts, modelLimits);

  const skipSet = new Set(
    (options?.skipModels ?? [])
      .map((model) => model.trim())
      .filter((model) => model.length > 0)
  );
  const filtered =
    skipSet.size > 0 ? ordered.filter((model) => !skipSet.has(model)) : ordered;

  const offset = Math.max(0, Math.floor(options?.fallbackOffset ?? 0));
  return filtered.slice(offset);
}

const MINIMAL_THINKING_MODELS = new Set([
  "gemini-4-helium",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-3-flash-preview",
]);

const LOW_THINKING_MODELS = new Set([
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
]);

function extractTextFromContentUnion(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }
  if (!value || typeof value !== "object") {
    return "";
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => extractTextFromContentUnion(item))
      .filter((chunk) => chunk.length > 0)
      .join("\n");
  }
  const record = value as { text?: unknown; parts?: unknown };
  if (typeof record.text === "string") {
    return record.text.trim();
  }
  if (Array.isArray(record.parts)) {
    return extractTextFromContentUnion(record.parts);
  }
  return "";
}

function appendInstructionToContents(
  contents: GenerateContentParameters["contents"],
  instruction: string
): GenerateContentParameters["contents"] {
  if (!instruction.trim()) {
    return contents;
  }

  if (typeof contents === "string") {
    return `${contents}\n\n${instruction}`;
  }

  if (Array.isArray(contents)) {
    const cloned = contents.map((item) => {
      if (item && typeof item === "object" && "parts" in item && Array.isArray(item.parts)) {
        return {
          ...item,
          parts: item.parts.map((part) =>
            part && typeof part === "object" ? { ...part } : part
          ),
        };
      }
      if (item && typeof item === "object") {
        return { ...item };
      }
      return item;
    });

    for (let i = cloned.length - 1; i >= 0; i -= 1) {
      const entry = cloned[i];
      if (
        entry &&
        typeof entry === "object" &&
        "parts" in entry &&
        Array.isArray(entry.parts)
      ) {
        const role = "role" in entry ? entry.role : undefined;
        if (!role || role === "user") {
          entry.parts.push({ text: `\n\n${instruction}` });
          return cloned as GenerateContentParameters["contents"];
        }
      }
    }

    cloned.push({ role: "user", parts: [{ text: instruction }] });
    return cloned as GenerateContentParameters["contents"];
  }

  if (contents && typeof contents === "object") {
    if ("parts" in contents && Array.isArray(contents.parts)) {
      return {
        ...contents,
        parts: [
          ...contents.parts.map((part) =>
            part && typeof part === "object" ? { ...part } : part
          ),
          { text: `\n\n${instruction}` },
        ],
      };
    }
    if ("text" in contents && typeof contents.text === "string") {
      return {
        ...contents,
        text: `${contents.text}\n\n${instruction}`,
      };
    }
  }

  return contents;
}

/**
 * Normalizes contents and config per model family without mutating caller inputs:
 * - Gemma models reject thinkingConfig and hang on responseJsonSchema /
 *   responseMimeType / systemInstruction (live probe 2027-01-01), so those fields
 *   are stripped and equivalent plain-text JSON instructions are appended to contents.
 * - Flash-lite, gemini-3-flash-preview, and gemini-4-helium require or respond
 *   fastest to ThinkingLevel.MINIMAL (gemini-3.5-flash-lite rejects thinkingBudget: 0 with 400).
 * - gemini-4-hydrogen, gemini-3.8-flash, and gemini-3.6-flash use ThinkingLevel.LOW.
 * - Other Gemini models keep thinkingBudget: 0 as configured.
 */
export function normalizeAttemptForModel(
  model: string,
  contents: GenerateContentParameters["contents"],
  config?: GenerateContentConfig
): {
  contents: GenerateContentParameters["contents"];
  config: GenerateContentConfig;
} {
  const attemptConfig: GenerateContentConfig = { ...config };
  const normalizedModel = model.trim().toLowerCase();

  if (isGemmaModel(normalizedModel)) {
    const extraBlocks: string[] = [];

    const sysText = extractTextFromContentUnion(attemptConfig.systemInstruction);
    if (sysText) {
      extraBlocks.push(`SYSTEM INSTRUCTIONS:\n${sysText}`);
    }

    const schemaObject =
      attemptConfig.responseJsonSchema ?? attemptConfig.responseSchema;
    const wantsJson =
      attemptConfig.responseMimeType === "application/json" ||
      schemaObject !== undefined;

    if (wantsJson) {
      const schemaSnippet =
        schemaObject !== undefined
          ? `\nJSON Schema:\n${JSON.stringify(schemaObject)}`
          : "";
      extraBlocks.push(
        `OUTPUT FORMAT: Return ONLY a valid raw JSON object with no markdown code fences or commentary.${schemaSnippet}`
      );
    }

    delete attemptConfig.thinkingConfig;
    delete attemptConfig.responseMimeType;
    delete attemptConfig.responseJsonSchema;
    delete attemptConfig.responseSchema;
    delete attemptConfig.systemInstruction;

    return {
      contents: appendInstructionToContents(contents, extraBlocks.join("\n\n")),
      config: attemptConfig,
    };
  }

  if (attemptConfig.thinkingConfig?.thinkingBudget === 0) {
    if (MINIMAL_THINKING_MODELS.has(normalizedModel)) {
      attemptConfig.thinkingConfig = {
        thinkingLevel: ThinkingLevel.MINIMAL,
      };
    } else if (LOW_THINKING_MODELS.has(normalizedModel)) {
      attemptConfig.thinkingConfig = {
        thinkingLevel: ThinkingLevel.LOW,
      };
    }
  }

  return { contents, config: attemptConfig };
}

/**
 * Calls a single Gemini/Gemma model with an explicit AbortSignal timeout and
 * normalizes contents/config per model family.
 */
export async function generateContentSingleModel(
  ai: GoogleGenAI,
  params: {
    task: AiTask;
    model: string;
    contents: GenerateContentParameters["contents"];
    config?: GenerateContentConfig;
    timeoutMs: number;
  }
): Promise<{ response: GenerateContentResponse; model: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(
      new Error(
        `Gemini model ${params.model} (${params.task}) timed out after ${params.timeoutMs}ms`
      )
    );
  }, params.timeoutMs);

  const normalized = normalizeAttemptForModel(
    params.model,
    params.contents,
    params.config
  );
  const attemptConfig: GenerateContentConfig = {
    ...normalized.config,
    abortSignal: controller.signal,
  };

  try {
    const response = await ai.models.generateContent({
      model: params.model,
      contents: normalized.contents,
      config: attemptConfig,
    });
    return { response, model: params.model };
  } finally {
    clearTimeout(timer);
  }
}

export type FallbackGenerateOptions = {
  task: AiTask;
  contents: GenerateContentParameters["contents"];
  config?: GenerateContentConfig;
  primaryTimeoutMs?: number;
  fallbackTimeoutMs?: number;
  lastFallbackTimeoutMs?: number;
  totalBudgetMs?: number;
};

/**
 * Calls Gemini generateContent using the task's strictly disjoint cascade
 * (or admin manual override first) with PT-day RPD pre-filtering, Gemma-safe
 * config handling, and per-attempt AbortSignal timeouts under a total <= 52s budget.
 */
export async function generateContentWithFallback(
  ai: GoogleGenAI,
  params: FallbackGenerateOptions
): Promise<{ response: GenerateContentResponse; model: string }> {
  const { overrideModel, todayCounts, modelLimits } =
    await readTaskRuntimeState(params.task);
  const modelsToTry = buildModelsToTry(
    params.task,
    overrideModel,
    todayCounts,
    modelLimits
  );

  const totalBudgetMs = params.totalBudgetMs ?? 52_000;
  const deadline = Date.now() + totalBudgetMs;

  const fourPlusBudgets = [15_000, 14_000, 12_000, 11_000];
  const standardBudgets = [
    params.primaryTimeoutMs ?? 20_000,
    params.fallbackTimeoutMs ?? 18_000,
    params.lastFallbackTimeoutMs ?? 14_000,
  ];

  let lastError: unknown;

  for (let i = 0; i < modelsToTry.length; i += 1) {
    const remainingBudgetMs = deadline - Date.now();
    if (remainingBudgetMs < 4_000) {
      console.warn(
        `[gemini] [${params.task}] Stopping cascade early with ${remainingBudgetMs}ms left in budget.`
      );
      break;
    }

    const model = modelsToTry[i];
    const remainingModels = modelsToTry.length - i;
    const desiredTimeoutMs =
      modelsToTry.length >= 4
        ? (fourPlusBudgets[i] ?? 11_000)
        : i === 0
          ? standardBudgets[0]
          : remainingModels === 1
            ? standardBudgets[2]
            : standardBudgets[1];
    const timeoutMs =
      remainingModels === 1
        ? Math.min(Math.max(desiredTimeoutMs, 26_000), remainingBudgetMs)
        : Math.min(desiredTimeoutMs, remainingBudgetMs);

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(
        new Error(
          `Gemini model ${model} (${params.task}) timed out after ${timeoutMs}ms`
        )
      );
    }, timeoutMs);

    const normalized = normalizeAttemptForModel(
      model,
      params.contents,
      params.config
    );
    const attemptConfig: GenerateContentConfig = {
      ...normalized.config,
      abortSignal: controller.signal,
    };

    try {
      const response = await ai.models.generateContent({
        model,
        contents: normalized.contents,
        config: attemptConfig,
      });
      return { response, model };
    } catch (err) {
      lastError = err;
      const reason = err instanceof Error ? err.message : String(err);
      console.warn(
        `[gemini] [${params.task}] Model "${model}" failed, trying next fallback if available:`,
        reason
      );
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(
        `All Gemini models in "${params.task}" cascade failed or timed out.`
      );
}
