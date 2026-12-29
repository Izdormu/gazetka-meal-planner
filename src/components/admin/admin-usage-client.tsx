"use client";

import { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Cpu,
  FileText,
  Info,
  Pencil,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { AdminNavTabs } from "@/components/admin/admin-nav-tabs";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  AdminAiSettingsPayload,
  CascadeModelSnapshot,
  CascadeModelStatus,
  TaskCascadeSnapshot,
} from "@/lib/admin/ai-settings";
import type {
  AdminUsageReport,
  QuotaMetric,
  UsagePeriod,
  UsageSort,
} from "@/lib/admin/usage";
import type { AiTask } from "@/lib/ai/models";
import type { Dictionary } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

const PERIOD_OPTIONS: readonly UsagePeriod[] = [
  "today",
  "7d",
  "30d",
  "all",
] as const;

const SORT_OPTIONS: readonly UsageSort[] = [
  "tokens_desc",
  "tokens_asc",
  "requests_desc",
  "recent",
] as const;

const CUSTOM_OPTION_VALUE = "__custom__";

const TASK_ICONS: Record<AiTask, typeof FileText> = {
  parse_flyer: FileText,
  generate_plan: Utensils,
  swap_meal: Shuffle,
};

interface AdminUsageClientProps {
  adminEmail: string;
  initialReport: AdminUsageReport;
  initialAiSettings: AdminAiSettingsPayload;
}

function formatNumber(value: number, intlLocale: string): string {
  return new Intl.NumberFormat(intlLocale).format(value);
}

function formatDateTime(
  iso: string | null,
  intlLocale: string,
  neverActiveLabel: string
): string {
  if (!iso) return neverActiveLabel;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return neverActiveLabel;
  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: "Europe/Warsaw",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function progressBarClass(percent: number): string {
  if (percent >= 90) return "bg-destructive";
  if (percent >= 70) return "bg-savings";
  return "bg-primary";
}

function modelStatusBadgeClass(status: CascadeModelStatus): string {
  switch (status) {
    case "active":
      return "border-primary/30 bg-accent text-primary";
    case "exhausted":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    case "reserve":
    default:
      return "border-border bg-secondary text-muted-foreground";
  }
}

function QuotaProgressCard({
  title,
  icon: Icon,
  metric,
  intlLocale,
  dict,
}: {
  title: string;
  icon: typeof Activity;
  metric: QuotaMetric;
  intlLocale: string;
  dict: Dictionary;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
              <Icon className="h-4 w-4" />
            </span>
            <span>{title}</span>
          </CardTitle>
          <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
            {metric.percent.toFixed(1)}%
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-valuenow={metric.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={title}
        >
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              progressBarClass(metric.percent)
            )}
            style={{ width: `${Math.min(100, Math.max(0, metric.percent))}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <p className="text-muted-foreground">{dict.adminUsage.usedLabel}</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
              {formatNumber(metric.used, intlLocale)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">
              {dict.adminUsage.remainingLabel}
            </p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-primary">
              {formatNumber(metric.remaining, intlLocale)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">{dict.adminUsage.limitLabel}</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
              {formatNumber(metric.limit, intlLocale)}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type ModelLimitUpdate = {
  usedToday?: number | null;
  dailyRpdLimit?: number | null;
  reset?: boolean;
};

function CascadeModelRow({
  item,
  intlLocale,
  dict,
  highlighted = false,
  isSavingLimit,
  limitSaved,
  limitError,
  onSaveLimit,
}: {
  item: CascadeModelSnapshot;
  intlLocale: string;
  dict: Dictionary;
  highlighted?: boolean;
  isSavingLimit: boolean;
  limitSaved: boolean;
  limitError: string | null;
  onSaveLimit: (model: string, update: ModelLimitUpdate) => Promise<boolean>;
}) {
  const c = dict.adminUsage.cascades;
  const [isEditing, setIsEditing] = useState(false);
  const [usedInput, setUsedInput] = useState(String(item.used));
  const [limitInput, setLimitInput] = useState(
    item.limit > 0 ? String(item.limit) : ""
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const limitDisplay =
    item.limit > 0
      ? `${formatNumber(item.used, intlLocale)} / ${formatNumber(item.limit, intlLocale)} ${c.rpdSuffix}`
      : `${formatNumber(item.used, intlLocale)} ${c.rpdSuffix}`;

  const isModified = item.isCustomLimit || item.hasUsedOffset;

  function openEditor() {
    setUsedInput(String(item.used));
    setLimitInput(item.limit > 0 ? String(item.limit) : "");
    setLocalError(null);
    setIsEditing(true);
  }

  function closeEditor() {
    setIsEditing(false);
    setLocalError(null);
  }

  async function handleSubmit() {
    const trimmedUsed = usedInput.trim();
    const parsedUsed = Number(trimmedUsed);
    if (
      !trimmedUsed ||
      !Number.isInteger(parsedUsed) ||
      parsedUsed < 0 ||
      parsedUsed > 1_000_000
    ) {
      setLocalError(c.invalidUsedError);
      return;
    }

    const trimmedLimit = limitInput.trim();
    let dailyRpdLimit: number | undefined;
    if (trimmedLimit.length > 0 || item.limit > 0) {
      const parsedLimit = Number(trimmedLimit);
      if (
        !trimmedLimit ||
        !Number.isInteger(parsedLimit) ||
        parsedLimit < 1 ||
        parsedLimit > 1_000_000
      ) {
        setLocalError(c.invalidLimitError);
        return;
      }
      dailyRpdLimit = parsedLimit;
    }

    setLocalError(null);
    const ok = await onSaveLimit(item.model, {
      usedToday: parsedUsed,
      ...(dailyRpdLimit !== undefined ? { dailyRpdLimit } : {}),
    });
    if (ok) {
      setIsEditing(false);
    }
  }

  async function handleReset() {
    setLocalError(null);
    const ok = await onSaveLimit(item.model, { reset: true });
    if (ok) {
      setIsEditing(false);
    }
  }

  const displayedError = localError ?? limitError;

  return (
    <div
      className={cn(
        "space-y-1.5 rounded-xl border p-2.5",
        highlighted
          ? "border-savings/45 bg-savings-soft/60"
          : "border-border/80 bg-secondary/30"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-xs font-semibold text-foreground">
              {item.label}
            </p>
            {isModified && (
              <span className="shrink-0 rounded-full border border-savings/40 bg-savings-soft px-1.5 py-0.5 text-[9px] font-semibold text-savings">
                {c.customLimitBadge}
              </span>
            )}
          </div>
          <p className="truncate font-mono text-[10px] text-muted-foreground">
            {item.model}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
            modelStatusBadgeClass(item.status)
          )}
        >
          {c.badges[item.status]}
        </span>
      </div>

      {!isEditing ? (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="font-mono tabular-nums text-foreground">
              {limitDisplay}
            </span>
            <button
              id={`ai-limit-edit-${item.model}`}
              type="button"
              onClick={openEditor}
              aria-label={`${c.editLimitAria}: ${item.label}`}
              title={c.editLimitAria}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
            </button>
          </div>
          {item.limit > 0 && (
            <span className="font-mono tabular-nums text-muted-foreground">
              {item.percent.toFixed(item.percent >= 10 || item.percent === 0 ? 0 : 1)}%
            </span>
          )}
        </div>
      ) : (
        <div className="space-y-1.5 pt-0.5">
          <div className="grid grid-cols-2 gap-1.5">
            <div className="space-y-0.5">
              <label
                htmlFor={`ai-used-input-${item.model}`}
                className="block text-[10px] font-medium text-muted-foreground"
              >
                {c.usedInputLabel}
              </label>
              <Input
                id={`ai-used-input-${item.model}`}
                type="number"
                min={0}
                max={1_000_000}
                step={1}
                value={usedInput}
                disabled={isSavingLimit}
                onChange={(e) => setUsedInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSubmit();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    closeEditor();
                  }
                }}
                aria-label={`${c.usedInputLabel}: ${item.label}`}
                className="h-7 w-full px-2 font-mono text-xs tabular-nums"
              />
            </div>

            <div className="space-y-0.5">
              <label
                htmlFor={`ai-limit-input-${item.model}`}
                className="block text-[10px] font-medium text-muted-foreground"
              >
                {c.limitInputLabel}
              </label>
              <Input
                id={`ai-limit-input-${item.model}`}
                type="number"
                min={1}
                max={1_000_000}
                step={1}
                value={limitInput}
                disabled={isSavingLimit}
                onChange={(e) => setLimitInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSubmit();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    closeEditor();
                  }
                }}
                aria-label={`${c.limitInputLabel}: ${item.label}`}
                className="h-7 w-full px-2 font-mono text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5">
            <button
              id={`ai-limit-save-${item.model}`}
              type="button"
              disabled={isSavingLimit}
              onClick={() => void handleSubmit()}
              aria-label={c.saveLimitCta}
              title={c.saveLimitCta}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-[#155738] disabled:opacity-60 cursor-pointer"
            >
              {isSavingLimit ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
            </button>
            {isModified && (
              <button
                id={`ai-limit-reset-${item.model}`}
                type="button"
                disabled={isSavingLimit}
                onClick={() => void handleReset()}
                aria-label={c.resetLimitCta}
                title={c.resetLimitCta}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-60 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
            <button
              id={`ai-limit-cancel-${item.model}`}
              type="button"
              disabled={isSavingLimit}
              onClick={closeEditor}
              aria-label={c.cancelEditCta}
              title={c.cancelEditCta}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-60 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {!isEditing && limitSaved && (
        <p className="flex items-center gap-1 text-[10px] font-medium text-primary">
          <CheckCircle2 className="h-3 w-3" />
          <span>{c.limitSavedNotice}</span>
        </p>
      )}
      {displayedError && (
        <p className="flex items-center gap-1 text-[10px] font-medium text-destructive">
          <AlertCircle className="h-3 w-3 shrink-0" />
          <span>{displayedError}</span>
        </p>
      )}

      {item.limit > 0 && (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-valuenow={item.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${item.label} RPD`}
        >
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              progressBarClass(item.percent)
            )}
            style={{ width: `${Math.min(100, Math.max(0, item.percent))}%` }}
          />
        </div>
      )}
    </div>
  );
}

function TaskCascadeCard({
  snapshot,
  knownModels,
  intlLocale,
  dict,
  isSaving,
  savedNotice,
  errorNotice,
  savingLimitModel,
  savedLimitModel,
  limitErrors,
  onSaveOverride,
  onSaveModelLimit,
}: {
  snapshot: TaskCascadeSnapshot;
  knownModels: AdminAiSettingsPayload["knownModels"];
  intlLocale: string;
  dict: Dictionary;
  isSaving: boolean;
  savedNotice: boolean;
  errorNotice: string | null;
  savingLimitModel: string | null;
  savedLimitModel: string | null;
  limitErrors: Partial<Record<string, string | null>>;
  onSaveOverride: (task: AiTask, overrideModel: string | null) => Promise<void>;
  onSaveModelLimit: (
    model: string,
    update: ModelLimitUpdate
  ) => Promise<boolean>;
}) {
  const c = dict.adminUsage.cascades;
  const TaskIcon = TASK_ICONS[snapshot.task];
  const taskCopy = c.tasks[snapshot.task];
  const knownSet = new Set(knownModels.map((m) => m.model));
  const isExternalCustom =
    snapshot.overrideModel !== null && !knownSet.has(snapshot.overrideModel);

  const [customMode, setCustomMode] = useState(isExternalCustom);
  const [customInput, setCustomInput] = useState(
    isExternalCustom ? (snapshot.overrideModel ?? "") : ""
  );

  const isManual = snapshot.overrideModel !== null;
  const selectValue = customMode
    ? CUSTOM_OPTION_VALUE
    : isExternalCustom
      ? CUSTOM_OPTION_VALUE
      : (snapshot.overrideModel ?? "");

  function handleSelectChange(nextValue: string) {
    if (nextValue === CUSTOM_OPTION_VALUE) {
      setCustomMode(true);
      setCustomInput(isExternalCustom ? (snapshot.overrideModel ?? "") : "");
      return;
    }
    setCustomMode(false);
    setCustomInput("");
    void onSaveOverride(snapshot.task, nextValue === "" ? null : nextValue);
  }

  function handleApplyCustom() {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    void onSaveOverride(snapshot.task, trimmed);
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="space-y-2.5 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                <TaskIcon className="h-4 w-4" />
              </span>
              <span className="truncate">{taskCopy.title}</span>
            </CardTitle>
            <p className="font-mono text-[11px] text-muted-foreground">
              {snapshot.task}
            </p>
          </div>
          <Badge
            variant={isManual ? "outline" : "accent"}
            className={cn(
              "shrink-0 text-[10px]",
              isManual &&
                "border-savings/45 bg-savings-soft text-savings font-semibold"
            )}
          >
            {isManual ? c.badges.manualOverride : c.badges.auto}
          </Badge>
        </div>

        <CardDescription className="text-xs leading-relaxed">
          {taskCopy.description}
        </CardDescription>

        <div className="flex items-center justify-between rounded-xl bg-secondary/55 px-2.5 py-1.5 text-[11px]">
          <span className="text-muted-foreground">{c.poolTotalLabel}</span>
          <span className="font-mono font-semibold tabular-nums text-foreground">
            {formatNumber(snapshot.totalUsed, intlLocale)} /{" "}
            {formatNumber(snapshot.totalLimit, intlLocale)} {c.rpdSuffix}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="space-y-2">
          {snapshot.overrideModelSnapshot && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-savings">
                {c.customModelLabel}
              </p>
              <CascadeModelRow
                item={snapshot.overrideModelSnapshot}
                intlLocale={intlLocale}
                dict={dict}
                highlighted
                isSavingLimit={
                  savingLimitModel === snapshot.overrideModelSnapshot.model
                }
                limitSaved={
                  savedLimitModel === snapshot.overrideModelSnapshot.model
                }
                limitError={
                  limitErrors[snapshot.overrideModelSnapshot.model] ?? null
                }
                onSaveLimit={onSaveModelLimit}
              />
            </div>
          )}

          {snapshot.models.map((item) => (
            <CascadeModelRow
              key={item.model}
              item={item}
              intlLocale={intlLocale}
              dict={dict}
              isSavingLimit={savingLimitModel === item.model}
              limitSaved={savedLimitModel === item.model}
              limitError={limitErrors[item.model] ?? null}
              onSaveLimit={onSaveModelLimit}
            />
          ))}
        </div>

        <div className="mt-auto space-y-2 border-t border-border pt-3">
          <label
            htmlFor={`ai-override-${snapshot.task}`}
            className="block text-[11px] font-semibold text-foreground"
          >
            {c.selectorLabel}
          </label>
          <select
            id={`ai-override-${snapshot.task}`}
            value={selectValue}
            disabled={isSaving}
            onChange={(e) => handleSelectChange(e.target.value)}
            className="h-9 w-full rounded-xl border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          >
            <option value="">{c.autoOption}</option>
            {knownModels.map((option) => (
              <option key={option.model} value={option.model}>
                {option.label} ({option.model} ·{" "}
                {formatNumber(option.limit, intlLocale)} {c.rpdSuffix})
              </option>
            ))}
            <option value={CUSTOM_OPTION_VALUE}>{c.customOption}</option>
          </select>

          {(customMode || isExternalCustom) && (
            <div className="flex items-center gap-2">
              <Input
                id={`ai-custom-model-${snapshot.task}`}
                type="text"
                value={customInput}
                disabled={isSaving}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyCustom();
                  }
                }}
                placeholder={c.customPlaceholder}
                className="h-9 font-mono text-xs"
              />
              <Button
                id={`ai-custom-apply-${snapshot.task}`}
                type="button"
                size="sm"
                disabled={isSaving || !customInput.trim()}
                onClick={handleApplyCustom}
                className="shrink-0"
              >
                {c.applyCustomCta}
              </Button>
            </div>
          )}

          {isSaving && (
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <RefreshCw className="h-3 w-3 animate-spin" />
              <span>{c.savingCta}</span>
            </p>
          )}
          {!isSaving && savedNotice && (
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{c.savedNotice}</span>
            </p>
          )}
          {errorNotice && (
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-destructive">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{errorNotice}</span>
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function AdminUsageClient({
  adminEmail,
  initialReport,
  initialAiSettings,
}: AdminUsageClientProps) {
  const { dict, locale } = useLocale();
  const intlLocale = locale === "ua" ? "uk-UA" : "pl-PL";

  const [report, setReport] = useState<AdminUsageReport>(initialReport);
  const [aiSettings, setAiSettings] =
    useState<AdminAiSettingsPayload>(initialAiSettings);
  const [period, setPeriod] = useState<UsagePeriod>(initialReport.period);
  const [sort, setSort] = useState<UsageSort>(initialReport.sort);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [savingTask, setSavingTask] = useState<AiTask | null>(null);
  const [savedTask, setSavedTask] = useState<AiTask | null>(null);
  const [taskErrors, setTaskErrors] = useState<
    Partial<Record<AiTask, string | null>>
  >({});

  const [savingLimitModel, setSavingLimitModel] = useState<string | null>(null);
  const [savedLimitModel, setSavedLimitModel] = useState<string | null>(null);
  const [limitErrors, setLimitErrors] = useState<
    Partial<Record<string, string | null>>
  >({});

  async function fetchReport(
    nextPeriod: UsagePeriod,
    nextSort: UsageSort,
    includeAiSettings = false
  ) {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const requests: [Promise<Response>, Promise<Response> | null] = [
        fetch(
          `/api/admin/usage?period=${encodeURIComponent(nextPeriod)}&sort=${encodeURIComponent(nextSort)}`,
          { cache: "no-store" }
        ),
        includeAiSettings
          ? fetch("/api/admin/ai-settings", { cache: "no-store" })
          : null,
      ];

      const [usageRes, settingsRes] = await Promise.all([
        requests[0],
        requests[1],
      ]);

      const usagePayload = (await usageRes.json().catch(() => null)) as
        | AdminUsageReport
        | { error?: string }
        | null;

      if (!usageRes.ok || !usagePayload || !("quota" in usagePayload)) {
        setErrorMessage(
          (usagePayload && "error" in usagePayload && usagePayload.error) ||
            dict.adminUsage.loadFailed
        );
        return;
      }

      setReport(usagePayload);

      if (settingsRes) {
        const settingsPayload = (await settingsRes.json().catch(() => null)) as
          | AdminAiSettingsPayload
          | { error?: string }
          | null;
        if (
          settingsRes.ok &&
          settingsPayload &&
          "tasks" in settingsPayload
        ) {
          setAiSettings(settingsPayload);
        }
      }
    } catch {
      setErrorMessage(dict.adminUsage.loadFailed);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSaveOverride(
    task: AiTask,
    overrideModel: string | null
  ) {
    setSavingTask(task);
    setSavedTask(null);
    setTaskErrors((prev) => ({ ...prev, [task]: null }));

    try {
      const response = await fetch("/api/admin/ai-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, override_model: overrideModel }),
      });

      const payload = (await response.json().catch(() => null)) as
        | AdminAiSettingsPayload
        | { error?: string }
        | null;

      if (!response.ok || !payload || !("tasks" in payload)) {
        setTaskErrors((prev) => ({
          ...prev,
          [task]:
            (payload && "error" in payload && payload.error) ||
            dict.adminUsage.cascades.saveFailed,
        }));
        return;
      }

      setAiSettings(payload);
      setSavedTask(task);
      setTimeout(() => {
        setSavedTask((current) => (current === task ? null : current));
      }, 2500);
    } catch {
      setTaskErrors((prev) => ({
        ...prev,
        [task]: dict.adminUsage.cascades.saveFailed,
      }));
    } finally {
      setSavingTask(null);
    }
  }

  async function handleSaveModelLimit(
    model: string,
    update: ModelLimitUpdate
  ): Promise<boolean> {
    setSavingLimitModel(model);
    setSavedLimitModel(null);
    setLimitErrors((prev) => ({ ...prev, [model]: null }));

    try {
      const response = await fetch("/api/admin/ai-model-limits", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          ...(update.reset ? { reset: true } : {}),
          ...(update.usedToday !== undefined
            ? { used_today: update.usedToday }
            : {}),
          ...(update.dailyRpdLimit !== undefined
            ? { daily_rpd_limit: update.dailyRpdLimit }
            : {}),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | AdminAiSettingsPayload
        | { error?: string }
        | null;

      if (!response.ok || !payload || !("tasks" in payload)) {
        setLimitErrors((prev) => ({
          ...prev,
          [model]:
            (payload && "error" in payload && payload.error) ||
            dict.adminUsage.cascades.limitSaveFailed,
        }));
        return false;
      }

      setAiSettings(payload);
      setSavedLimitModel(model);
      setTimeout(() => {
        setSavedLimitModel((current) => (current === model ? null : current));
      }, 2500);
      return true;
    } catch {
      setLimitErrors((prev) => ({
        ...prev,
        [model]: dict.adminUsage.cascades.limitSaveFailed,
      }));
      return false;
    } finally {
      setSavingLimitModel(null);
    }
  }

  function handlePeriodChange(nextPeriod: UsagePeriod) {
    setPeriod(nextPeriod);
    void fetchReport(nextPeriod, sort);
  }

  function handleSortChange(nextSort: UsageSort) {
    setSort(nextSort);
    void fetchReport(period, nextSort);
  }

  function handleColumnSort(column: "tokens" | "requests" | "recent") {
    let nextSort: UsageSort;
    if (column === "tokens") {
      nextSort = sort === "tokens_desc" ? "tokens_asc" : "tokens_desc";
    } else if (column === "requests") {
      nextSort = "requests_desc";
    } else {
      nextSort = "recent";
    }
    handleSortChange(nextSort);
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-5 bg-background px-4 py-6 shadow-[0_0_40px_rgba(25,29,26,0.06)]">
      <AdminNavTabs
        adminEmail={adminEmail}
        title={dict.adminUsage.title}
        subtitle={dict.adminUsage.subtitle}
      />

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Global Free-Tier Quota Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <QuotaProgressCard
          title={dict.adminUsage.requestsCardTitle}
          icon={Activity}
          metric={report.quota.requests}
          intlLocale={intlLocale}
          dict={dict}
        />
        <QuotaProgressCard
          title={dict.adminUsage.tokensCardTitle}
          icon={Sparkles}
          metric={report.quota.tokens}
          intlLocale={intlLocale}
          dict={dict}
        />
      </section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-secondary/55 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>{dict.adminUsage.estimateNote}</span>
      </div>

      {/* Disjoint Task Cascades & Manual Model Switcher */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <Cpu className="h-4 w-4 text-primary" />
              <span>{dict.adminUsage.cascades.sectionTitle}</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              {dict.adminUsage.cascades.sectionSubtitle}{" "}
              {dict.adminUsage.cascades.ptWindowNote}
            </p>
          </div>
          <Button
            id="admin-ai-settings-refresh-button"
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={() => void fetchReport(period, sort, true)}
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
            />
            <span>
              {isLoading
                ? dict.adminUsage.refreshingCta
                : dict.adminUsage.refreshCta}
            </span>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {aiSettings.tasks.map((taskSnapshot) => (
            <TaskCascadeCard
              key={taskSnapshot.task}
              snapshot={taskSnapshot}
              knownModels={aiSettings.knownModels}
              intlLocale={intlLocale}
              dict={dict}
              isSaving={savingTask === taskSnapshot.task}
              savedNotice={savedTask === taskSnapshot.task}
              errorNotice={taskErrors[taskSnapshot.task] ?? null}
              savingLimitModel={savingLimitModel}
              savedLimitModel={savedLimitModel}
              limitErrors={limitErrors}
              onSaveOverride={handleSaveOverride}
              onSaveModelLimit={handleSaveModelLimit}
            />
          ))}
        </div>
      </section>

      {/* Period totals strip */}
      <section className="grid grid-cols-3 gap-2.5">
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">
              {dict.adminUsage.totalUsersLabel}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
              {formatNumber(report.usersCount, intlLocale)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">
              {dict.adminUsage.totalRequestsLabel}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
              {formatNumber(report.periodTotals.requestsCount, intlLocale)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">
              {dict.adminUsage.totalTokensLabel}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-primary">
              {formatNumber(report.periodTotals.totalTokens, intlLocale)}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Filters & User analytics */}
      <Card>
        <CardHeader className="space-y-3 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span>{dict.adminUsage.periodSummaryTitle}</span>
              </CardTitle>
              <CardDescription className="mt-0.5">
                {dict.adminUsage.periodLabel}: {dict.adminUsage.periods[period]}
              </CardDescription>
            </div>
            <Button
              id="admin-usage-refresh-button"
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading}
              onClick={() => void fetchReport(period, sort, true)}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
              />
              <span>
                {isLoading
                  ? dict.adminUsage.refreshingCta
                  : dict.adminUsage.refreshCta}
              </span>
            </Button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Period filter chips */}
            <div className="flex flex-wrap gap-1.5">
              {PERIOD_OPTIONS.map((option) => {
                const active = period === option;
                return (
                  <button
                    key={option}
                    id={`admin-usage-period-${option}`}
                    type="button"
                    aria-pressed={active}
                    disabled={isLoading}
                    onClick={() => handlePeriodChange(option)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary"
                    )}
                  >
                    {dict.adminUsage.periods[option]}
                  </button>
                );
              })}
            </div>

            {/* Sort selector */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="admin-usage-sort"
                className="shrink-0 text-xs font-medium text-muted-foreground"
              >
                {dict.adminUsage.sortLabel}:
              </label>
              <select
                id="admin-usage-sort"
                value={sort}
                disabled={isLoading}
                onChange={(e) => handleSortChange(e.target.value as UsageSort)}
                className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {dict.adminUsage.sorts[option]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {report.users.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
              {dict.adminUsage.emptyUsers}
            </p>
          ) : (
            <>
              {/* Mobile stacked user cards (< md) */}
              <div className="space-y-2.5 md:hidden">
                {report.users.map((user) => (
                  <div
                    key={user.user_id}
                    className="space-y-2.5 rounded-2xl border border-border bg-background p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-semibold text-foreground">
                        {user.email}
                      </p>
                      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-primary">
                        {formatNumber(user.total_tokens, intlLocale)} tok.
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-secondary/55 p-2 text-center text-xs">
                      <div>
                        <p className="text-[10px] text-muted-foreground">
                          {dict.adminUsage.columns.requests}
                        </p>
                        <p className="font-mono font-semibold tabular-nums text-foreground">
                          {formatNumber(user.requests_count, intlLocale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">
                          {dict.adminUsage.columns.inputTokens}
                        </p>
                        <p className="font-mono font-semibold tabular-nums text-foreground">
                          {formatNumber(user.input_tokens, intlLocale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">
                          {dict.adminUsage.columns.outputTokens}
                        </p>
                        <p className="font-mono font-semibold tabular-nums text-foreground">
                          {formatNumber(user.output_tokens, intlLocale)}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-muted-foreground">
                      {dict.adminUsage.columns.lastActive}:{" "}
                      <span className="font-mono text-foreground">
                        {formatDateTime(
                          user.last_active_at,
                          intlLocale,
                          dict.adminUsage.neverActive
                        )}
                      </span>
                    </p>
                  </div>
                ))}
              </div>

              {/* Desktop sortable table (>= md) */}
              <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-secondary/70 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5">
                        {dict.adminUsage.columns.user}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleColumnSort("requests")}
                          className="inline-flex items-center gap-1 uppercase hover:text-foreground cursor-pointer"
                        >
                          <span>{dict.adminUsage.columns.requests}</span>
                          {sort === "requests_desc" && (
                            <ArrowDown className="h-3 w-3 text-primary" />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {dict.adminUsage.columns.inputTokens}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {dict.adminUsage.columns.outputTokens}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleColumnSort("tokens")}
                          className="inline-flex items-center gap-1 uppercase hover:text-foreground cursor-pointer"
                        >
                          <span>{dict.adminUsage.columns.totalTokens}</span>
                          {sort === "tokens_desc" && (
                            <ArrowDown className="h-3 w-3 text-primary" />
                          )}
                          {sort === "tokens_asc" && (
                            <ArrowUp className="h-3 w-3 text-primary" />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleColumnSort("recent")}
                          className="inline-flex items-center gap-1 uppercase hover:text-foreground cursor-pointer"
                        >
                          <span>{dict.adminUsage.columns.lastActive}</span>
                          {sort === "recent" && (
                            <ArrowDown className="h-3 w-3 text-primary" />
                          )}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-card">
                    {report.users.map((user) => (
                      <tr key={user.user_id} className="hover:bg-secondary/30">
                        <td className="max-w-[260px] truncate px-3 py-2.5 font-medium text-foreground">
                          {user.email}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground">
                          {formatNumber(user.requests_count, intlLocale)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {formatNumber(user.input_tokens, intlLocale)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {formatNumber(user.output_tokens, intlLocale)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-primary">
                          {formatNumber(user.total_tokens, intlLocale)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">
                          {formatDateTime(
                            user.last_active_at,
                            intlLocale,
                            dict.adminUsage.neverActive
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
