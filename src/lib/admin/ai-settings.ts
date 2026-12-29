import type { SupabaseClient } from "@supabase/supabase-js";
import {
  fetchModelLimitOverrides,
  fetchPacificDayModelCounts,
} from "@/lib/ai/gemini";
import {
  AI_TASKS,
  getModelDisplayLabel,
  getPacificDateString,
  getPacificDayStartUtcIso,
  MODEL_DAILY_RPD_LIMITS,
  TASK_MODEL_CASCADES,
  type AiTask,
} from "@/lib/ai/models";
import type { Database } from "@/types/database";

export type CascadeModelStatus = "active" | "exhausted" | "reserve";

export type CascadeModelSnapshot = {
  model: string;
  label: string;
  used: number;
  limit: number;
  defaultLimit: number;
  isCustomLimit: boolean;
  hasUsedOffset: boolean;
  remaining: number;
  percent: number;
  status: CascadeModelStatus;
};

export type TaskCascadeSnapshot = {
  task: AiTask;
  overrideModel: string | null;
  updatedAt: string | null;
  totalUsed: number;
  totalLimit: number;
  overrideModelSnapshot: CascadeModelSnapshot | null;
  models: CascadeModelSnapshot[];
};

export type KnownModelOption = {
  model: string;
  label: string;
  limit: number;
  used: number;
};

export type AdminAiSettingsPayload = {
  pacificDayStartUtc: string;
  generatedAt: string;
  tasks: TaskCascadeSnapshot[];
  knownModels: KnownModelOption[];
};

function buildPercent(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.min(100, Math.round((used / limit) * 1000) / 10);
}

function resolveModelLimit(
  model: string,
  customLimits: Record<string, number>
): { limit: number; defaultLimit: number; isCustomLimit: boolean } {
  const defaultLimit = MODEL_DAILY_RPD_LIMITS[model] ?? 0;
  const customLimit = customLimits[model];
  const isCustomLimit =
    customLimit !== undefined && customLimit !== defaultLimit;
  const limit = customLimit ?? defaultLimit;
  return { limit, defaultLimit, isCustomLimit };
}

function resolveModelUsage(
  model: string,
  ptCounts: Record<string, number>,
  usedOffsets: Record<string, number>
): { used: number; hasUsedOffset: boolean } {
  const offset = usedOffsets[model] ?? 0;
  const used = Math.max(0, (ptCounts[model] ?? 0) + offset);
  return { used, hasUsedOffset: offset !== 0 };
}

/**
 * Loads admin AI task override settings, custom per-model RPD limits,
 * active PT-day used RPD offsets, and current PT-day usage counts.
 */
export async function getAdminAiCascadeOverview(
  admin: SupabaseClient<Database>
): Promise<AdminAiSettingsPayload> {
  const now = new Date();
  const todayPtDate = getPacificDateString(now);
  const pacificDayStartUtc = getPacificDayStartUtcIso(now);

  const [settingsResult, ptCounts, overrides] = await Promise.all([
    admin.from("ai_task_settings").select("task, override_model, updated_at"),
    fetchPacificDayModelCounts(admin, pacificDayStartUtc),
    fetchModelLimitOverrides(admin, todayPtDate),
  ]);

  if (settingsResult.error) {
    throw new Error(
      `Failed to query ai_task_settings: ${settingsResult.error.message}`
    );
  }

  const { customLimits, usedOffsets } = overrides;

  const settingsMap = new Map<
    AiTask,
    { overrideModel: string | null; updatedAt: string | null }
  >();
  for (const row of settingsResult.data ?? []) {
    const rawOverride = row.override_model;
    settingsMap.set(row.task, {
      overrideModel:
        typeof rawOverride === "string" && rawOverride.trim().length > 0
          ? rawOverride.trim()
          : null,
      updatedAt: row.updated_at ?? null,
    });
  }

  const tasks: TaskCascadeSnapshot[] = AI_TASKS.map((task) => {
    const setting = settingsMap.get(task) ?? {
      overrideModel: null,
      updatedAt: null,
    };
    const cascade = TASK_MODEL_CASCADES[task];
    const overrideModel = setting.overrideModel;
    const overrideInCascade =
      overrideModel !== null && cascade.includes(overrideModel);

    let assignedAutoActive = false;
    let totalUsed = 0;
    let totalLimit = 0;

    const models: CascadeModelSnapshot[] = cascade.map((model) => {
      const { used, hasUsedOffset } = resolveModelUsage(
        model,
        ptCounts,
        usedOffsets
      );
      const { limit, defaultLimit, isCustomLimit } = resolveModelLimit(
        model,
        customLimits
      );
      const remaining = Math.max(0, limit - used);
      const isExhausted = limit > 0 && used >= limit;

      totalUsed += used;
      totalLimit += limit;

      let status: CascadeModelStatus;
      if (overrideModel !== null) {
        if (overrideModel === model) {
          status = "active";
        } else {
          status = isExhausted ? "exhausted" : "reserve";
        }
      } else if (isExhausted) {
        status = "exhausted";
      } else if (!assignedAutoActive) {
        status = "active";
        assignedAutoActive = true;
      } else {
        status = "reserve";
      }

      return {
        model,
        label: getModelDisplayLabel(model),
        used,
        limit,
        defaultLimit,
        isCustomLimit,
        hasUsedOffset,
        remaining,
        percent: buildPercent(used, limit),
        status,
      };
    });

    let overrideModelSnapshot: CascadeModelSnapshot | null = null;
    if (overrideModel !== null && !overrideInCascade) {
      const { used, hasUsedOffset } = resolveModelUsage(
        overrideModel,
        ptCounts,
        usedOffsets
      );
      const { limit, defaultLimit, isCustomLimit } = resolveModelLimit(
        overrideModel,
        customLimits
      );
      const remaining = limit > 0 ? Math.max(0, limit - used) : 0;
      overrideModelSnapshot = {
        model: overrideModel,
        label: getModelDisplayLabel(overrideModel),
        used,
        limit,
        defaultLimit,
        isCustomLimit,
        hasUsedOffset,
        remaining,
        percent: buildPercent(used, limit),
        status: "active",
      };
    }

    return {
      task,
      overrideModel,
      updatedAt: setting.updatedAt,
      totalUsed,
      totalLimit,
      overrideModelSnapshot,
      models,
    };
  });

  const knownModels: KnownModelOption[] = Object.keys(
    MODEL_DAILY_RPD_LIMITS
  ).map((model) => {
    const { limit } = resolveModelLimit(model, customLimits);
    const { used } = resolveModelUsage(model, ptCounts, usedOffsets);
    return {
      model,
      label: getModelDisplayLabel(model),
      limit,
      used,
    };
  });

  return {
    pacificDayStartUtc,
    generatedAt: new Date().toISOString(),
    tasks,
    knownModels,
  };
}
