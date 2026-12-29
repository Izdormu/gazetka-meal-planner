"use client";

import { useState } from "react";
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
  const [householdSize, setHouseholdSize] = useState<number>(
    initialProfile?.household_size ?? 1
  );
  const [weeklyBudget, setWeeklyBudget] = useState<string>(
    initialProfile?.weekly_budget_pln
      ? String(initialProfile.weekly_budget_pln)
      : ""
  );
  const [mode, setMode] = useState<PlanMode>(() =>
    normalizePlanMode(initialProfile?.default_mode)
  );
  const [excludedIngredients, setExcludedIngredients] = useState<string[]>(
    initialProfile?.excluded_ingredients ?? []
  );
  const [includeStaples, setIncludeStaples] = useState<boolean>(false);
  const [newExclusion, setNewExclusion] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function addExclusion(raw: string) {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return;
    setExcludedIngredients((prev) =>
      prev.includes(trimmed) ? prev : [...prev, trimmed]
    );
    setErrorMessage(null);
  }

  function toggleQuickAllergen(allergen: string) {
    const normalized = allergen.toLowerCase();
    setExcludedIngredients((prev) =>
      prev.includes(normalized)
        ? prev.filter((item) => item !== normalized)
        : [...prev, normalized]
    );
    setErrorMessage(null);
  }

  function removeExclusion(item: string) {
    setExcludedIngredients((prev) => prev.filter((x) => x !== item));
  }

  function activeCountForChoice(choice: PlanStoreChoice): number {
    if (choice === "mix") {
      return activeFlyerCounts.biedronka + activeFlyerCounts.lidl;
    }
    return activeFlyerCounts[choice];
  }

  async function handleGenerate() {
    setErrorMessage(null);
    const parsedBudget = weeklyBudget.trim()
      ? Number(weeklyBudget.replace(",", "."))
      : null;

    if (
      parsedBudget !== null &&
      (Number.isNaN(parsedBudget) || parsedBudget <= 0)
    ) {
      setErrorMessage(dict.generator.errors.invalidRequest);
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          store,
          days_count: daysCount,
          household_size: householdSize,
          weekly_budget_pln: parsedBudget,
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
            quota?: UserAiQuota;
            error?: string;
          } | null)
        : null;

      if (payload?.quota) {
        onQuotaChange?.(payload.quota);
      }

      if (response.status === 504 || response.status === 408) {
        setErrorMessage(dict.generator.errors.timeout);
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
          return;
        }
        setErrorMessage(payload?.error || dict.generator.errors.generic);
        return;
      }

      onPlanGenerated(
        {
          plan: payload.plan,
          meals: payload.meals,
          shoppingItems: payload.shoppingItems,
          lowDealsWarning: Boolean(payload.lowDealsWarning),
        },
        payload.deals ?? [],
        payload.quota
      );
    } catch {
      setErrorMessage(dict.generator.errors.generic);
    } finally {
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
          className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs leading-relaxed text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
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
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={flyerCount > 0 ? "accent" : "secondary"}
                          >
                            {flyerCount > 0
                              ? `${flyerCount} ${dict.generator.activeFlyersBadge}`
                              : dict.generator.noActiveFlyersBadge}
                          </Badge>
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
                      aria-label={dict.profile.decreaseHouseholdAria}
                      onClick={() =>
                        setHouseholdSize((prev) => Math.max(1, prev - 1))
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-secondary cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {householdSize} {dict.profile.householdUnit}
                    </span>
                    <button
                      id="wizard-household-increase"
                      type="button"
                      aria-label={dict.profile.increaseHouseholdAria}
                      onClick={() =>
                        setHouseholdSize((prev) => Math.min(12, prev + 1))
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-secondary cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wizard-budget-input">
                    {dict.generator.budgetLabel}
                  </Label>
                  <Input
                    id="wizard-budget-input"
                    type="number"
                    min={1}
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

              <p className="text-xs text-muted-foreground">
                {dict.generator.budgetOptionalHint}
              </p>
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
                    placeholder={dict.generator.exclusionsPlaceholder}
                    onChange={(e) => setNewExclusion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addExclusion(newExclusion);
                        setNewExclusion("");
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
                      addExclusion(newExclusion);
                      setNewExclusion("");
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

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
            disabled={isGenerating || isPlanLimitReached}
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
