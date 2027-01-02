"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  GraduationCap,
  Leaf,
  Loader2,
  MilkOff,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
  Store,
  Wallet,
  X,
} from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { useLocale } from "@/components/i18n/locale-provider";
import { QuotaBadge } from "@/components/quota/quota-badge";
import { formatDaysCount, getDaysUnit } from "@/lib/i18n";
import { normalizePlanMode, PLAN_MODES } from "@/lib/modes";
import {
  clampHouseholdSize,
  detectDietExclusionConflict,
  evaluatePlanBudget,
  MAX_EXCLUSIONS_COUNT,
  MAX_HOUSEHOLD_SIZE,
  MAX_PLAN_BUDGET_PLN,
  sanitizeExclusionTerm,
} from "@/lib/plan-validation";
import { cn } from "@/lib/utils";
import type {
  MealPlanRow,
  MealRow,
  PlanMode,
  PlanStoreChoice,
  ShoppingItemRow,
  UserProfileRow,
} from "@/types/database";
import type {
  ActiveDealCounts,
  ActiveFlyerCounts,
  DealSummary,
  SavedPlanBundle,
} from "@/types/plan-view";
import type { UserAiQuota } from "@/types/quota";

const STORE_CHOICES: readonly PlanStoreChoice[] = [
  "biedronka",
  "lidl",
  "mix",
] as const;

const DAYS_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

const MODE_ICONS: Record<PlanMode, typeof Wallet> = {
  budget: Wallet,
  high_protein: Dumbbell,
  airfryer_15m: Flame,
  student: GraduationCap,
  vege: Leaf,
  lactose_free: MilkOff,
};

interface PlanGeneratorWizardProps {
  isAuthenticated: boolean;
  initialProfile: UserProfileRow | null;
  quota: UserAiQuota | null;
  onQuotaChange?: (quota: UserAiQuota) => void;
  activeFlyerCounts: ActiveFlyerCounts;
  activeDealCounts: ActiveDealCounts;
  hasSavedPlans: boolean;
  onCancel?: () => void;
  onPlanGenerated: (
    bundle: SavedPlanBundle,
    deals: DealSummary[],
    nextQuota?: UserAiQuota
  ) => void;
}

function getInitialStore(profile: UserProfileRow | null): PlanStoreChoice {
  const stores = profile?.preferred_stores ?? [];
  if (stores.includes("biedronka") && stores.includes("lidl")) {
    return "mix";
  }
  if (stores.includes("lidl")) return "lidl";
  if (stores.includes("biedronka")) return "biedronka";
  return "mix";
}

export function PlanGeneratorWizard({
  isAuthenticated,
  initialProfile,
  quota,
  onQuotaChange,
  activeFlyerCounts,
  activeDealCounts,
  hasSavedPlans,
  onCancel,
  onPlanGenerated,
}: PlanGeneratorWizardProps) {
  const { locale, dict } = useLocale();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [store, setStore] = useState<PlanStoreChoice>(() =>
    getInitialStore(initialProfile)
  );
  const [daysCount, setDaysCount] = useState<number>(5);
  const [householdSize, setHouseholdSize] = useState<number>(() =>
    clampHouseholdSize(initialProfile?.household_size)
  );
  const [weeklyBudget, setWeeklyBudget] = useState<string>(
    initialProfile?.weekly_budget_pln
      ? String(initialProfile.weekly_budget_pln)
      : ""
  );
  const [mode, setMode] = useState<PlanMode>(() =>
    normalizePlanMode(initialProfile?.default_mode)
  );
  const [excludedIngredients, setExcludedIngredients] = useState<string[]>(() =>
    (initialProfile?.excluded_ingredients ?? [])
      .map((item) => sanitizeExclusionTerm(item))
      .filter((r): r is { ok: true; value: string } => r.ok)
      .map((r) => r.value)
      .slice(0, MAX_EXCLUSIONS_COUNT)
  );
  const [includeStaples, setIncludeStaples] = useState<boolean>(false);
  const [newExclusion, setNewExclusion] = useState("");
  const [exclusionError, setExclusionError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRetryableError, setIsRetryableError] = useState(false);
  const isSubmittingRef = useRef(false);

  const parsedBudgetValue =
    weeklyBudget.trim() === ""
      ? null
      : Number(weeklyBudget.trim().replace(",", "."));
  const budgetEval = evaluatePlanBudget({
    budgetPln: parsedBudgetValue,
    daysCount,
    householdSize,
    mode,
  });
  const isBudgetBlocked =
    budgetEval.status === "invalid" ||
    budgetEval.status === "too_low" ||
    budgetEval.status === "too_high";

  function addExclusion(raw: string) {
    const result = sanitizeExclusionTerm(raw);
    if (!result.ok) {
      if (result.reason === "empty") return false;
      setExclusionError(
        result.reason === "too_short"
          ? dict.generator.exclusionTooShort
          : result.reason === "too_long"
            ? dict.generator.exclusionTooLong
            : dict.generator.exclusionInvalidChars
      );
      return false;
    }

    if (excludedIngredients.includes(result.value)) {
      setExclusionError(null);
      setErrorMessage(null);
      return true;
    }

    if (excludedIngredients.length >= MAX_EXCLUSIONS_COUNT) {
      setExclusionError(dict.generator.exclusionLimitReached);
      return false;
    }

    setExcludedIngredients((prev) => [...prev, result.value]);
    setExclusionError(null);
    setErrorMessage(null);
    return true;
  }

  function toggleQuickAllergen(allergen: string) {
    const result = sanitizeExclusionTerm(allergen);
    if (!result.ok) return;
    const normalized = result.value;
    setExcludedIngredients((prev) => {
      if (prev.includes(normalized)) {
        return prev.filter((item) => item !== normalized);
      }
      if (prev.length >= MAX_EXCLUSIONS_COUNT) {
        setExclusionError(dict.generator.exclusionLimitReached);
        return prev;
      }
      return [...prev, normalized];
    });
    setExclusionError(null);
    setErrorMessage(null);
  }

  function removeExclusion(item: string) {
    setExcludedIngredients((prev) => prev.filter((x) => x !== item));
    setExclusionError(null);
  }

  function activeCountForChoice(choice: PlanStoreChoice): number {
    if (choice === "mix") {
      return activeFlyerCounts.biedronka + activeFlyerCounts.lidl;
    }
    return activeFlyerCounts[choice];
  }

  function activeDealsForChoice(choice: PlanStoreChoice): number {
    if (choice === "mix") {
      return activeDealCounts.biedronka + activeDealCounts.lidl;
    }
    return activeDealCounts[choice];
  }

  const selectedStoreDealsCount = activeDealsForChoice(store);
  const dietConflict = detectDietExclusionConflict(mode, excludedIngredients);

  async function handleGenerate() {
    if (isSubmittingRef.current) return;
    setErrorMessage(null);
    setIsRetryableError(false);

    if (isBudgetBlocked) {
      setErrorMessage(
        budgetEval.status === "too_low"
          ? `${dict.generator.budgetTooLowErrorPrefix} ${budgetEval.minRequiredPln} ${dict.shopping.currency}.`
          : budgetEval.status === "too_high"
            ? `${dict.generator.budgetTooHighErrorPrefix} ${budgetEval.maxAllowedPln} ${dict.shopping.currency}.`
            : dict.generator.errors.invalidRequest
      );
      return;
    }

    isSubmittingRef.current = true;
    setIsGenerating(true);
    try {
      const response = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          store,
          days_count: daysCount,
          household_size: householdSize,
          weekly_budget_pln: parsedBudgetValue,
          mode,
          excluded_ingredients: excludedIngredients,
          include_staples: includeStaples,
          language: locale,
        }),
      });

      const contentType = response.headers.get("content-type") ?? "";
      const isJson = contentType.includes("application/json");
      const payload = isJson
        ? ((await response.json().catch(() => null)) as {
            plan?: MealPlanRow;
            meals?: MealRow[];
            shoppingItems?: ShoppingItemRow[];
            deals?: DealSummary[];
            lowDealsWarning?: boolean;
            generationSource?: "library" | "hybrid" | "ai";
            quota?: UserAiQuota;
            error?: string;
          } | null)
        : null;

      if (payload?.quota) {
        onQuotaChange?.(payload.quota);
      }

      if (response.status === 504 || response.status === 408) {
        setErrorMessage(dict.generator.errors.timeout);
        setIsRetryableError(true);
        return;
      }

      if (
        !response.ok ||
        !payload?.plan ||
        !payload.meals ||
        !payload.shoppingItems
      ) {
        if (!response.ok && !payload?.error && response.status >= 500 && !isJson) {
          setErrorMessage(dict.generator.errors.timeout);
          setIsRetryableError(true);
          return;
        }
        const retryable =
          response.status === 503 ||
          response.status === 502 ||
          response.status === 504 ||
          response.status === 408;
        setErrorMessage(payload?.error || dict.generator.errors.generic);
        setIsRetryableError(retryable);
        return;
      }

      onPlanGenerated(
        {
          plan: payload.plan,
          meals: payload.meals,
          shoppingItems: payload.shoppingItems,
          lowDealsWarning: Boolean(payload.lowDealsWarning),
          generationSource: payload.generationSource,
          targetBudgetPln:
            parsedBudgetValue !== null &&
            Number.isFinite(parsedBudgetValue) &&
            parsedBudgetValue > 0
              ? parsedBudgetValue
              : null,
        },
        payload.deals ?? [],
        payload.quota
      );
    } catch {
      setErrorMessage(dict.generator.errors.generic);
      setIsRetryableError(true);
    } finally {
      isSubmittingRef.current = false;
      setIsGenerating(false);
    }
  }

  const isPlanLimitReached = Boolean(
    isAuthenticated &&
      quota &&
      !quota.isUnlimited &&
      quota.plans.remaining <= 0
  );

  const stepMeta =
    step === 1
      ? dict.generator.steps.store
      : step === 2
        ? dict.generator.steps.params
        : step === 3
          ? dict.generator.steps.mode
          : dict.generator.steps.exclusions;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {dict.generator.stepLabel} {step} {dict.generator.stepOf} 4
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {stepMeta.title}
          </h1>
          <p className="text-sm text-muted-foreground">{stepMeta.subtitle}</p>
        </div>

        {hasSavedPlans && onCancel && (
          <Button
            id="wizard-cancel-button"
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
          >
            {dict.generator.cancelWizardCta}
          </Button>
        )}
      </div>

      {isAuthenticated && quota && (
        <QuotaBadge quota={quota} variant="compact" />
      )}

      {/* Step progress indicator */}
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              index <= step ? "bg-primary" : "bg-border"
            )}
          />
        ))}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-col gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs leading-relaxed text-destructive"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {isRetryableError &&
            isAuthenticated &&
            !isPlanLimitReached &&
            !isBudgetBlocked && (
              <div>
                <Button
                  id="wizard-retry-generate-button"
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isGenerating}
                  onClick={handleGenerate}
                  className="h-8 border-destructive/35 bg-background/80 text-xs text-destructive hover:bg-background"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{dict.generator.retryGenerateCta}</span>
                </Button>
              </div>
            )}
        </div>
      )}

      <Card>
        <CardContent className="p-4">
          {/* STEP 1: Store choice */}
          {step === 1 && (
            <div className="flex flex-col gap-2.5">
              {STORE_CHOICES.map((choice) => {
                const isSelected = store === choice;
                const copy = dict.storeChoices[choice];
                const flyerCount = activeCountForChoice(choice);
                const dealsCount = activeDealsForChoice(choice);

                return (
                  <button
                    key={choice}
                    id={`wizard-store-${choice}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setStore(choice);
                      setErrorMessage(null);
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer",
                      isSelected
                        ? "border-primary bg-accent/55 shadow-2xs"
                        : "border-border bg-card hover:bg-secondary/50"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-foreground"
                      )}
                    >
                      <Store className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {copy.label}
                        </span>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Badge
                            variant={flyerCount > 0 ? "accent" : "secondary"}
                          >
                            {flyerCount > 0
                              ? `${flyerCount} ${dict.generator.activeFlyersBadge}`
                              : dict.generator.noActiveFlyersBadge}
                          </Badge>
                          {dealsCount > 0 && (
                            <Badge variant="outline">
                              {dealsCount} {dict.generator.activeDealsBadge}
                            </Badge>
                          )}
                          {isSelected && (
                            <Check className="h-4 w-4 text-primary" />
                          )}
                        </div>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {copy.description}
                      </p>
                    </div>
                  </button>
                );
              })}

              {selectedStoreDealsCount === 0 && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{dict.generator.noActiveDealsNextBlocked}</span>
                </div>
              )}

              <div className="mt-2 space-y-2 border-t border-border pt-4">
                <Label>{dict.generator.staplesSectionTitle}</Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    {
                      id: "flyer-only",
                      value: false,
                      label: dict.generator.staplesOnlyFlyerLabel,
                      desc: dict.generator.staplesOnlyFlyerDesc,
                    },
                    {
                      id: "with-staples",
                      value: true,
                      label: dict.generator.staplesWithBasicsLabel,
                      desc: dict.generator.staplesWithBasicsDesc,
                    },
                  ].map((option) => {
                    const isSelected = includeStaples === option.value;
                    return (
                      <button
                        key={option.id}
                        id={`wizard-staples-${option.id}`}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setIncludeStaples(option.value);
                          setErrorMessage(null);
                        }}
                        className={cn(
                          "flex flex-col items-start rounded-2xl border p-3 text-left transition-all cursor-pointer",
                          isSelected
                            ? "border-primary bg-accent/55 shadow-2xs"
                            : "border-border bg-card hover:bg-secondary/50"
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {option.label}
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                          {option.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Days, Household size, Weekly budget */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <Label>{dict.generator.daysLabel}</Label>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {DAYS_OPTIONS.map((days) => {
                    const active = daysCount === days;
                    return (
                      <button
                        key={days}
                        id={`wizard-days-${days}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDaysCount(days)}
                        className={cn(
                          "flex h-12 flex-col items-center justify-center rounded-xl border text-sm font-semibold transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:bg-secondary/60"
                        )}
                      >
                        <span className="font-mono leading-none">{days}</span>
                        <span className="mt-0.5 text-[10px] font-medium opacity-85">
                          {getDaysUnit(days, locale)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>{dict.generator.householdLabel}</Label>
                  <div className="flex h-11 items-center justify-between rounded-xl border border-input bg-card px-2">
                    <button
                      id="wizard-household-decrease"
                      type="button"
                      disabled={householdSize <= 1}
                      aria-label={dict.profile.decreaseHouseholdAria}
                      onClick={() =>
                        setHouseholdSize((prev) => Math.max(1, prev - 1))
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-secondary cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {householdSize} {dict.profile.householdUnit}
                    </span>
                    <button
                      id="wizard-household-increase"
                      type="button"
                      disabled={householdSize >= MAX_HOUSEHOLD_SIZE}
                      aria-label={dict.profile.increaseHouseholdAria}
                      onClick={() =>
                        setHouseholdSize((prev) =>
                          Math.min(MAX_HOUSEHOLD_SIZE, prev + 1)
                        )
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-secondary cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wizard-budget-input">
                    {`${dict.generator.planBudgetLabelPrefix} (${formatDaysCount(daysCount, locale)}) (${dict.shopping.currency})`}
                  </Label>
                  <Input
                    id="wizard-budget-input"
                    type="number"
                    min={1}
                    max={MAX_PLAN_BUDGET_PLN}
                    step="10"
                    inputMode="decimal"
                    placeholder={dict.generator.budgetPlaceholder}
                    value={weeklyBudget}
                    onChange={(e) => {
                      setWeeklyBudget(e.target.value);
                      setErrorMessage(null);
                    }}
                  />
                </div>
              </div>

              {budgetEval.status === "none" && (
                <p className="text-xs text-muted-foreground">
                  {dict.generator.budgetOptionalHint}
                </p>
              )}

              {budgetEval.status === "invalid" && (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
                >
                  {dict.generator.errors.invalidRequest}
                </p>
              )}

              {budgetEval.status === "too_low" && (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
                >
                  {`${dict.generator.budgetTooLowErrorPrefix} ${budgetEval.minRequiredPln} ${dict.shopping.currency}.`}
                </p>
              )}

              {budgetEval.status === "too_high" && (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
                >
                  {`${dict.generator.budgetTooHighErrorPrefix} ${budgetEval.maxAllowedPln} ${dict.shopping.currency}.`}
                </p>
              )}

              {budgetEval.status === "tight" && (
                <div
                  role="status"
                  className="space-y-1 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
                >
                  <p>
                    {`${dict.generator.budgetPerPersonDayPrefix} ${budgetEval.perPersonDay} ${dict.generator.budgetPerPersonDaySuffix} — ${dict.generator.budgetTightWarning}`}
                  </p>
                  <p className="text-[11px] opacity-90">
                    {dict.generator.budgetWholePackageNote}
                  </p>
                </div>
              )}

              {budgetEval.status === "comfortable" && (
                <div className="space-y-1.5">
                  <p
                    role="status"
                    className="rounded-xl border border-primary/25 bg-accent/60 px-3 py-2 text-xs leading-relaxed text-accent-foreground"
                  >
                    {`${dict.generator.budgetPerPersonDayPrefix} ${budgetEval.perPersonDay} ${dict.generator.budgetPerPersonDaySuffix} — ${dict.generator.budgetComfortableHint}`}
                  </p>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {dict.generator.budgetWholePackageNote}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Mode preset */}
          {step === 3 && (
            <div className="grid grid-cols-1 gap-2">
              {PLAN_MODES.map((modeId) => {
                const Icon = MODE_ICONS[modeId];
                const copy = dict.modes[modeId];
                const isSelected = mode === modeId;

                return (
                  <button
                    key={modeId}
                    id={`wizard-mode-${modeId}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setMode(modeId)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer",
                      isSelected
                        ? "border-primary bg-accent/55 shadow-2xs"
                        : "border-border bg-card hover:bg-secondary/50"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {copy.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={isSelected ? "default" : "secondary"}>
                            {copy.badge}
                          </Badge>
                          {isSelected && (
                            <Check className="h-4 w-4 text-primary" />
                          )}
                        </div>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {copy.shortDescription}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* STEP 4: Exclusions & Generate */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{dict.generator.quickAllergensLabel}</Label>
                <div className="flex flex-wrap gap-2">
                  {dict.generator.quickAllergens.map((allergen) => {
                    const active = excludedIngredients.includes(
                      allergen.toLowerCase()
                    );
                    return (
                      <button
                        key={allergen}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleQuickAllergen(allergen)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:bg-secondary"
                        )}
                      >
                        {allergen}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="wizard-exclusion-input">
                  {dict.generator.exclusionsLabel}
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="wizard-exclusion-input"
                    value={newExclusion}
                    maxLength={40}
                    placeholder={dict.generator.exclusionsPlaceholder}
                    onChange={(e) => {
                      setNewExclusion(e.target.value);
                      setExclusionError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (addExclusion(newExclusion)) {
                          setNewExclusion("");
                        }
                      }
                    }}
                  />
                  <Button
                    id="wizard-add-exclusion-button"
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label={dict.generator.addExclusionAria}
                    onClick={() => {
                      if (addExclusion(newExclusion)) {
                        setNewExclusion("");
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                {exclusionError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-destructive"
                  >
                    {exclusionError}
                  </p>
                )}

                {excludedIngredients.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {excludedIngredients.map((item) => (
                      <Badge
                        key={item}
                        variant="secondary"
                        className="gap-1 py-1"
                      >
                        <span>{item}</span>
                        <button
                          type="button"
                          onClick={() => removeExclusion(item)}
                          aria-label={item}
                          className="rounded-full p-0.5 hover:bg-border cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}

                {dietConflict === "vege_restrictive" && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{dict.generator.conflictVegeWarning}</span>
                  </div>
                )}

                {dietConflict === "high_protein_restrictive" && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{dict.generator.conflictHighProteinWarning}</span>
                  </div>
                )}
              </div>

              <Card className="border-primary/20 bg-secondary/45 shadow-none">
                <CardHeader className="p-3 pb-1.5">
                  <CardTitle className="text-sm">
                    {dict.generator.summaryTitle}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1.5 p-3 pt-1">
                  <Badge variant="outline">
                    {dict.storeChoices[store].label}
                  </Badge>
                  <Badge variant="outline">
                    {formatDaysCount(daysCount, locale)}
                  </Badge>
                  <Badge variant="outline">
                    {householdSize} {dict.profile.householdUnit}
                  </Badge>
                  <Badge variant="accent">{dict.modes[mode].label}</Badge>
                  {includeStaples && (
                    <Badge variant="secondary">
                      {dict.generator.staplesSummaryBadge}
                    </Badge>
                  )}
                  {weeklyBudget.trim() !== "" && (
                    <Badge variant="savings">
                      ≤ {weeklyBudget} {dict.shopping.currency}
                    </Badge>
                  )}
                </CardContent>
              </Card>

              {weeklyBudget.trim() !== "" && !isBudgetBlocked && (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {dict.generator.budgetWholePackageNote}
                </p>
              )}

              {isBudgetBlocked && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {budgetEval.status === "too_low"
                      ? `${dict.generator.budgetTooLowErrorPrefix} ${budgetEval.minRequiredPln} ${dict.shopping.currency}.`
                      : budgetEval.status === "too_high"
                        ? `${dict.generator.budgetTooHighErrorPrefix} ${budgetEval.maxAllowedPln} ${dict.shopping.currency}.`
                        : dict.generator.errors.invalidRequest}
                  </span>
                </div>
              )}

              {isPlanLimitReached && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{dict.quota.planLimitReachedHint}</span>
                </div>
              )}

              {!isAuthenticated && (
                <CardDescription className="text-center text-xs">
                  {dict.generator.loginRequiredHint}
                </CardDescription>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Wizard navigation buttons */}
      <div className="flex gap-2.5">
        {step > 1 && (
          <Button
            id="wizard-back-button"
            type="button"
            variant="outline"
            size="lg"
            disabled={isGenerating}
            onClick={() =>
              setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1))
            }
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{dict.generator.backCta}</span>
          </Button>
        )}

        {step < 4 ? (
          <Button
            id="wizard-next-button"
            type="button"
            size="lg"
            className="flex-1"
            disabled={
              (step === 1 && selectedStoreDealsCount === 0) ||
              (step === 2 && isBudgetBlocked)
            }
            onClick={() =>
              setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : 4))
            }
          >
            <span>{dict.generator.nextCta}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : isAuthenticated ? (
          <Button
            id="wizard-generate-button"
            type="button"
            size="lg"
            className="flex-1"
            disabled={isGenerating || isPlanLimitReached || isBudgetBlocked}
            onClick={handleGenerate}
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>
              {isGenerating
                ? dict.generator.generatingCta
                : dict.generator.generateCta}
            </span>
          </Button>
        ) : (
          <Link
            id="wizard-login-cta"
            href="/login?next=/plan"
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#155738]"
          >
            <span>{dict.generator.loginRequiredCta}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
