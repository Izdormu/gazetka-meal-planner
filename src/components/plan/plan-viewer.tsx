"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CopyPlus,
  Heart,
  Info,
  Loader2,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useLocale } from "@/components/i18n/locale-provider";
import { QuotaBadge } from "@/components/quota/quota-badge";
import { formatDaysCount } from "@/lib/i18n";
import { normalizePlanMode } from "@/lib/modes";
import { readPlanTargetBudget } from "@/lib/selected-plan";
import { getStoreStapleById } from "@/lib/store-staples";
import { cn } from "@/lib/utils";
import type {
  MealPlanRow,
  MealRow,
  RecipeVoteValue,
  ShoppingItemRow,
} from "@/types/database";
import type {
  DealSummary,
  GenerationSource,
  MealView,
  SavedPlanBundle,
} from "@/types/plan-view";
import type { UserAiQuota } from "@/types/quota";

function formatPln(amount: number): string {
  return Number(amount).toFixed(2).replace(".", ",");
}

function formatPlanDate(iso: string, locale: "pl" | "ua"): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat(locale === "ua" ? "uk-UA" : "pl-PL", {
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

interface PlanViewerProps {
  plans: SavedPlanBundle[];
  selectedPlanId: string;
  dealsById: Record<string, DealSummary>;
  quota: UserAiQuota | null;
  isAuthenticated?: boolean;
  profileWeeklyBudgetPln?: number | null;
  onQuotaChange?: (quota: UserAiQuota) => void;
  onSelectPlan: (planId: string) => void;
  onPlanUpdated: (
    updatedBundle: SavedPlanBundle,
    newDeals?: DealSummary[],
    nextQuota?: UserAiQuota
  ) => void;
  onMealFeedbackUpdated?: (
    planId: string,
    mealId: string,
    patch: {
      recipe_id: string | null;
      user_vote: RecipeVoteValue | null;
      is_community_hit: boolean;
    }
  ) => void;
  onPlanDeleted: (planId: string) => void;
  onStartNewPlan: () => void;
}

export function PlanViewer({
  plans,
  selectedPlanId,
  dealsById,
  quota,
  isAuthenticated = true,
  profileWeeklyBudgetPln = null,
  onQuotaChange,
  onSelectPlan,
  onPlanUpdated,
  onMealFeedbackUpdated,
  onPlanDeleted,
  onStartNewPlan,
}: PlanViewerProps) {
  const { locale, dict } = useLocale();
  const activeBundle =
    plans.find((entry) => entry.plan.id === selectedPlanId) ?? plans[0];

  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [expandedMealIds, setExpandedMealIds] = useState<Record<string, boolean>>(
    {}
  );
  const [swappingMealId, setSwappingMealId] = useState<string | null>(null);
  const [copyingMealId, setCopyingMealId] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState<boolean>(false);
  const [isDeletingPlan, setIsDeletingPlan] = useState<boolean>(false);
  const [storedTargetBudget, setStoredTargetBudget] = useState<{
    planId: string;
    value: number | null;
  } | null>(null);
  const actionInFlightRef = useRef<boolean>(false);
  const votingMealIdsRef = useRef<Set<string>>(new Set());
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
    aiRetryMeal?: MealView;
  } | null>(null);

  const activePlanId = activeBundle?.plan.id ?? "";
  useEffect(() => {
    if (!activePlanId) return;
    const saved = readPlanTargetBudget(activePlanId);
    const frameId = window.requestAnimationFrame(() => {
      setStoredTargetBudget({ planId: activePlanId, value: saved });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [activePlanId]);

  if (!activeBundle) {
    return null;
  }

  const { plan, meals } = activeBundle;
  const safeDay =
    selectedDay >= 1 && selectedDay <= plan.days_count ? selectedDay : 1;
  const dayMeals = meals
    .filter((meal) => meal.day_number === safeDay)
    .sort((a, b) => {
      const order: Record<string, number> = {
        breakfast: 0,
        lunch: 1,
        dinner: 2,
        snack: 3,
      };
      return (order[a.meal_type] ?? 9) - (order[b.meal_type] ?? 9);
    });

  const normalizedMode = normalizePlanMode(plan.mode);

  const inferredSource: GenerationSource = (() => {
    if (activeBundle.generationSource) {
      return activeBundle.generationSource;
    }
    const linkedCount = meals.filter((m) => Boolean(m.recipe_id)).length;
    if (meals.length > 0 && linkedCount === meals.length) return "library";
    if (linkedCount > 0) return "hybrid";
    return "ai";
  })();

  function toggleMealSteps(mealId: string) {
    setExpandedMealIds((prev) => ({ ...prev, [mealId]: !prev[mealId] }));
  }

  async function handleSwapMeal(
    meal: MealView,
    strategy: "auto" | "ai" = "auto"
  ) {
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    setActionFeedback(null);
    setSwappingMealId(meal.id);

    try {
      const response = await fetch("/api/swap-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_id: plan.id,
          meal_id: meal.id,
          language: locale,
          strategy,
        }),
      });

      const contentType = response.headers.get("content-type") ?? "";
      const isJson = contentType.includes("application/json");
      const payload = isJson
        ? ((await response.json().catch(() => null)) as {
            plan?: MealPlanRow;
            meal?: MealView;
            shoppingItems?: ShoppingItemRow[];
            deals?: DealSummary[];
            quota?: UserAiQuota;
            swapSource?: "library" | "ai";
            error?: string;
          } | null)
        : null;

      if (payload?.quota) {
        onQuotaChange?.(payload.quota);
      }

      if (response.status === 504 || response.status === 408) {
        setActionFeedback({
          type: "error",
          message: dict.planView.swapTimeout,
        });
        return;
      }

      if (
        !response.ok ||
        !payload?.plan ||
        !payload.meal ||
        !payload.shoppingItems
      ) {
        setActionFeedback({
          type: "error",
          message:
            !response.ok && !payload?.error && response.status >= 500 && !isJson
              ? dict.planView.swapTimeout
              : payload?.error || dict.planView.swapFailed,
        });
        return;
      }

      const updatedMealView: MealView = {
        ...payload.meal,
        user_vote: payload.meal.user_vote ?? null,
        is_community_hit: Boolean(payload.meal.is_community_hit),
      };

      const nextMeals = activeBundle.meals.map((m) =>
        m.id === updatedMealView.id ? updatedMealView : m
      );

      onPlanUpdated(
        {
          ...activeBundle,
          plan: payload.plan,
          meals: nextMeals,
          shoppingItems: payload.shoppingItems,
        },
        payload.deals,
        payload.quota
      );

      if (payload.swapSource === "library") {
        setActionFeedback({
          type: "success",
          message: dict.planView.swappedLibrarySuccess,
          aiRetryMeal: updatedMealView,
        });
      } else {
        setActionFeedback({
          type: "success",
          message: dict.planView.swappedSuccess,
        });
      }
    } catch {
      setActionFeedback({
        type: "error",
        message: dict.planView.swapFailed,
      });
    } finally {
      actionInFlightRef.current = false;
      setSwappingMealId(null);
    }
  }

  async function handleCookTwoDays(meal: MealView) {
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    setActionFeedback(null);
    setCopyingMealId(meal.id);

    try {
      const response = await fetch("/api/meals/cook-two-days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_id: plan.id,
          meal_id: meal.id,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        plan?: MealPlanRow;
        meals?: MealRow[];
        shoppingItems?: ShoppingItemRow[];
        targetDay?: number;
        error?: string;
      } | null;

      if (
        !response.ok ||
        !payload?.plan ||
        !payload.meals ||
        !payload.shoppingItems
      ) {
        setActionFeedback({
          type: "error",
          message: payload?.error || dict.planView.cookTwoDaysFailed,
        });
        return;
      }

      const prevById = new Map(activeBundle.meals.map((m) => [m.id, m]));
      const targetDay = payload.targetDay ?? meal.day_number + 1;
      const mergedMeals: MealView[] = payload.meals.map((m) => {
        if (m.id === meal.id || (m.day_number === targetDay && m.meal_type === meal.meal_type)) {
          return {
            ...m,
            user_vote: meal.user_vote ?? null,
            is_community_hit: meal.is_community_hit ?? false,
          };
        }
        const previous = prevById.get(m.id);
        return {
          ...m,
          user_vote: previous?.user_vote ?? null,
          is_community_hit: previous?.is_community_hit ?? false,
        };
      });

      onPlanUpdated({
        ...activeBundle,
        plan: payload.plan,
        meals: mergedMeals,
        shoppingItems: payload.shoppingItems,
      });

      setActionFeedback({
        type: "success",
        message: `${dict.planView.cookTwoDaysSuccessPrefix} ${dict.planView.dayPrefix} ${targetDay} ${dict.planView.cookTwoDaysSuccessSuffix}`,
      });
    } catch {
      setActionFeedback({
        type: "error",
        message: dict.planView.cookTwoDaysFailed,
      });
    } finally {
      actionInFlightRef.current = false;
      setCopyingMealId(null);
    }
  }

  async function handleVoteMeal(meal: MealView, targetVote: RecipeVoteValue) {
    if (!isAuthenticated) {
      setActionFeedback({
        type: "error",
        message: dict.planView.feedbackLoginRequired,
      });
      return;
    }

    if (votingMealIdsRef.current.has(meal.id)) return;
    votingMealIdsRef.current.add(meal.id);

    const prevVote: RecipeVoteValue | null = meal.user_vote ?? null;
    const prevRecipeId: string | null = meal.recipe_id ?? null;
    const prevHit = Boolean(meal.is_community_hit);
    const nextVote: -1 | 0 | 1 = prevVote === targetVote ? 0 : targetVote;

    setActionFeedback(null);
    onMealFeedbackUpdated?.(plan.id, meal.id, {
      recipe_id: prevRecipeId,
      user_vote: nextVote === 0 ? null : nextVote,
      is_community_hit: prevHit,
    });

    try {
      const response = await fetch(`/api/meals/${meal.id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vote: nextVote }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        recipeId?: string | null;
        userVote?: RecipeVoteValue | null;
        isCommunityHit?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        onMealFeedbackUpdated?.(plan.id, meal.id, {
          recipe_id: prevRecipeId,
          user_vote: prevVote,
          is_community_hit: prevHit,
        });
        setActionFeedback({
          type: "error",
          message:
            response.status === 401
              ? dict.planView.feedbackLoginRequired
              : payload?.error || dict.planView.feedbackFailed,
        });
        return;
      }

      onMealFeedbackUpdated?.(plan.id, meal.id, {
        recipe_id: payload.recipeId ?? prevRecipeId,
        user_vote: payload.userVote ?? null,
        is_community_hit: Boolean(payload.isCommunityHit),
      });
    } catch {
      onMealFeedbackUpdated?.(plan.id, meal.id, {
        recipe_id: prevRecipeId,
        user_vote: prevVote,
        is_community_hit: prevHit,
      });
      setActionFeedback({
        type: "error",
        message: dict.planView.feedbackFailed,
      });
    } finally {
      votingMealIdsRef.current.delete(meal.id);
    }
  }

  async function handleDeletePlan() {
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    setActionFeedback(null);
    setIsDeletingPlan(true);

    try {
      const response = await fetch(`/api/meal-plans/${plan.id}`, {
        method: "DELETE",
      });

      const payload = (await response.json().catch(() => null)) as {
        deletedId?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.deletedId) {
        setActionFeedback({
          type: "error",
          message: payload?.error || dict.planView.deletePlanFailed,
        });
        return;
      }

      setConfirmingDelete(false);
      onPlanDeleted(plan.id);
    } catch {
      setActionFeedback({
        type: "error",
        message: dict.planView.deletePlanFailed,
      });
    } finally {
      actionInFlightRef.current = false;
      setIsDeletingPlan(false);
    }
  }

  const isSwapLimitReached = Boolean(
    quota && !quota.isUnlimited && quota.swaps.remaining <= 0
  );
  const anyBusy = swappingMealId !== null || copyingMealId !== null;

  return (
    <div className="flex flex-col gap-4">
      {/* Header + New Plan / Delete Plan buttons */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{dict.modes[normalizedMode].label}</Badge>
            <Badge
              variant={inferredSource === "library" ? "outline" : "secondary"}
              className="gap-1 px-2 py-0.5 text-[11px] font-medium"
            >
              {inferredSource !== "library" && (
                <Sparkles className="h-3 w-3 text-primary" />
              )}
              <span>{dict.planView.sourceBadges[inferredSource]}</span>
            </Badge>
            <span className="text-xs text-muted-foreground">
              {formatDaysCount(plan.days_count, locale)}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {dict.plan.title}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            id="plan-delete-plan-button"
            type="button"
            variant="outline"
            size="icon"
            aria-label={dict.planView.deletePlanCta}
            title={dict.planView.deletePlanCta}
            disabled={isDeletingPlan}
            onClick={() => {
              setConfirmingDelete((prev) => !prev);
              setActionFeedback(null);
            }}
            className="h-9 w-9 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button
            id="plan-new-plan-button"
            type="button"
            variant="outline"
            size="sm"
            onClick={onStartNewPlan}
          >
            <Plus className="h-4 w-4" />
            <span>{dict.planView.newPlanCta}</span>
          </Button>
        </div>
      </div>

      {quota && (
        <div className="space-y-2">
          <QuotaBadge quota={quota} variant="compact" />
          {isSwapLimitReached && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{dict.quota.swapLimitReachedHint}</span>
            </div>
          )}
        </div>
      )}

      {/* Inline Delete Plan Confirmation */}
      {confirmingDelete && (
        <div
          role="alert"
          className="space-y-2.5 rounded-2xl border border-destructive/35 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <p className="font-semibold leading-relaxed">
            {dict.planView.deletePlanConfirmTitle}
          </p>
          <div className="flex gap-2">
            <Button
              id="plan-confirm-delete-button"
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeletingPlan}
              onClick={handleDeletePlan}
              className="h-8 text-xs"
            >
              {isDeletingPlan ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>
                {isDeletingPlan
                  ? dict.planView.deletingPlanCta
                  : dict.planView.deletePlanConfirmCta}
              </span>
            </Button>
            <Button
              id="plan-cancel-delete-button"
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeletingPlan}
              onClick={() => setConfirmingDelete(false)}
              className="h-8 text-xs"
            >
              {dict.planView.deletePlanCancelCta}
            </Button>
          </div>
        </div>
      )}

      {/* Plan switcher */}
      {plans.length > 1 && (
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            {dict.planView.switcherLabel}
          </span>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {plans.map((entry) => {
              const isSelected = entry.plan.id === plan.id;
              const entryMode = normalizePlanMode(entry.plan.mode);
              return (
                <button
                  key={entry.plan.id}
                  type="button"
                  onClick={() => {
                    onSelectPlan(entry.plan.id);
                    setSelectedDay(1);
                    setConfirmingDelete(false);
                    setActionFeedback(null);
                  }}
                  className={cn(
                    "shrink-0 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                    isSelected
                      ? "border-primary bg-accent/60 font-semibold text-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary/60"
                  )}
                >
                  <div>{dict.modes[entryMode].label}</div>
                  <div className="mt-0.5 font-mono text-[11px] opacity-80">
                    {formatDaysCount(entry.plan.days_count, locale)} ·{" "}
                    {formatPlanDate(entry.plan.created_at, locale)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Receipt & Savings Summary */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ReceiptText className="h-3.5 w-3.5 text-primary" />
              <span>{dict.planView.estimatedReceiptLabel}</span>
            </div>
            <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-foreground">
              {formatPln(plan.total_estimated_pln)} {dict.shopping.currency}
            </p>
          </CardContent>
        </Card>

        <Card className="border-savings/25 bg-savings-soft/45">
          <CardContent className="p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-savings">
              <Package className="h-3.5 w-3.5" />
              <span>{dict.planView.estimatedSavingsLabel}</span>
            </div>
            <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-savings">
              {formatPln(plan.total_saved_pln)} {dict.shopping.currency}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Subtle whole-package budget overrun info note */}
      {(() => {
        const localSavedBudget =
          storedTargetBudget && storedTargetBudget.planId === plan.id
            ? storedTargetBudget.value
            : null;
        const resolvedTargetBudget =
          (typeof activeBundle.targetBudgetPln === "number" &&
          activeBundle.targetBudgetPln > 0
            ? activeBundle.targetBudgetPln
            : null) ??
          localSavedBudget ??
          (plan.days_count >= 5 &&
          typeof profileWeeklyBudgetPln === "number" &&
          profileWeeklyBudgetPln > 0
            ? profileWeeklyBudgetPln
            : null);

        if (
          !resolvedTargetBudget ||
          plan.total_estimated_pln <= resolvedTargetBudget * 1.05
        ) {
          return null;
        }

        return (
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-2xl border border-border bg-secondary/55 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              {dict.planView.budgetOverrunNotePrefix}
              {formatPln(resolvedTargetBudget)} {dict.shopping.currency}
              {dict.planView.budgetOverrunNoteSuffix}
            </span>
          </div>
        );
      })()}

      {/* Low-deals soft warning banner */}
      {activeBundle.lowDealsWarning && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{dict.planView.lowDealsWarning}</span>
        </div>
      )}

      {/* Inline swap / cook-two-days feedback */}
      {actionFeedback && (
        <div
          role={actionFeedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-3 text-xs leading-relaxed",
            actionFeedback.type === "error"
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-primary/25 bg-accent/60 text-foreground"
          )}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            {actionFeedback.type === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            )}
            <span>{actionFeedback.message}</span>
          </div>
          {actionFeedback.aiRetryMeal && (
            <Button
              id="plan-swap-with-ai-button"
              type="button"
              variant="outline"
              size="sm"
              disabled={anyBusy || isSwapLimitReached}
              title={
                isSwapLimitReached
                  ? dict.quota.swapLimitReachedHint
                  : undefined
              }
              onClick={() =>
                handleSwapMeal(actionFeedback.aiRetryMeal!, "ai")
              }
              className="h-8 shrink-0 gap-1.5 border-primary/35 bg-background text-xs font-medium"
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>{dict.planView.swapWithAiCta}</span>
            </Button>
          )}
        </div>
      )}

      {/* Go to shopping link */}
      <Link
        id="plan-go-to-shopping-link"
        href={`/shopping?plan=${plan.id}`}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#155738]"
      >
        <ShoppingBasket className="h-4 w-4" />
        <span>{dict.planView.goToShoppingCta}</span>
        <ArrowRight className="h-4 w-4" />
      </Link>

      {/* Day selector pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {Array.from({ length: plan.days_count }, (_, idx) => idx + 1).map(
          (day) => {
            const active = day === safeDay;
            return (
              <button
                key={day}
                id={`plan-day-${day}`}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedDay(day)}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-secondary"
                )}
              >
                {dict.planView.dayPrefix} {day}
              </button>
            );
          }
        )}
      </div>

      {/* Meals for selected day */}
      <div className="flex flex-col gap-3">
        {dayMeals.length === 0 ? (
          <Card>
            <CardContent className="p-4 text-center text-sm text-muted-foreground">
              {dict.planView.emptyMealsTitle}
            </CardContent>
          </Card>
        ) : (
          dayMeals.map((meal) => {
            const isExpanded = Boolean(expandedMealIds[meal.id]);
            const isSwapping = swappingMealId === meal.id;
            const isCopying = copyingMealId === meal.id;
            const canCookTwoDays = meal.day_number < plan.days_count;

            return (
              <Card key={meal.id}>
                <CardHeader className="p-4 pb-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">
                        {dict.mealTypes[meal.meal_type]}
                      </Badge>
                      {meal.user_vote === 1 && (
                        <Badge
                          variant="outline"
                          className="gap-1 border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          <Heart className="h-3 w-3 fill-current" />
                          <span>{dict.planView.favoriteBadge}</span>
                        </Badge>
                      )}
                      {meal.is_community_hit && (
                        <Badge
                          variant="outline"
                          className="gap-1 border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200"
                        >
                          <Award className="h-3 w-3" />
                          <span>{dict.planView.communityHitBadge}</span>
                        </Badge>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        {meal.prep_time_min} {dict.planView.prepTimeSuffix}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          id={`meal-like-${meal.id}`}
                          type="button"
                          aria-label={dict.planView.likeMealAria}
                          aria-pressed={meal.user_vote === 1}
                          onClick={() => handleVoteMeal(meal, 1)}
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer",
                            meal.user_vote === 1
                              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                          )}
                        >
                          <ThumbsUp
                            className={cn(
                              "h-3.5 w-3.5",
                              meal.user_vote === 1 && "fill-current"
                            )}
                          />
                        </button>
                        <button
                          id={`meal-dislike-${meal.id}`}
                          type="button"
                          aria-label={dict.planView.dislikeMealAria}
                          aria-pressed={meal.user_vote === -1}
                          onClick={() => handleVoteMeal(meal, -1)}
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer",
                            meal.user_vote === -1
                              ? "border-rose-500/50 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                          )}
                        >
                          <ThumbsDown
                            className={cn(
                              "h-3.5 w-3.5",
                              meal.user_vote === -1 && "fill-current"
                            )}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                  <CardTitle className="mt-1.5 text-base">
                    {meal.title}
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3 p-4 pt-0">
                  {/* Macros row */}
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {dict.planView.servingsMacrosHint}
                    </p>
                    <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-secondary/60 p-2 text-center font-mono text-xs">
                      <div>
                        <span className="font-semibold text-foreground">
                          {Math.round(meal.macros.kcal)}
                        </span>
                        <span className="ml-0.5 text-[10px] text-muted-foreground">
                          {dict.planView.macroLabels.kcal}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-foreground">
                          {Math.round(meal.macros.protein_g)}g
                        </span>
                        <span className="ml-0.5 text-[10px] text-muted-foreground">
                          {dict.planView.macroLabels.protein}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-foreground">
                          {Math.round(meal.macros.fat_g)}g
                        </span>
                        <span className="ml-0.5 text-[10px] text-muted-foreground">
                          {dict.planView.macroLabels.fat}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-foreground">
                          {Math.round(meal.macros.carbs_g)}g
                        </span>
                        <span className="ml-0.5 text-[10px] text-muted-foreground">
                          {dict.planView.macroLabels.carbs}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Linked deals + store staples + pantry staples */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-foreground">
                      {dict.planView.ingredientsTitle}
                    </p>
                    <ul className="space-y-1.5">
                      {meal.ingredients_used.map((ingredient, idx) => {
                        const linkedDeal = ingredient.deal_id
                          ? dealsById[ingredient.deal_id]
                          : undefined;
                        const linkedStaple =
                          !linkedDeal && ingredient.staple_id
                            ? getStoreStapleById(ingredient.staple_id)
                            : undefined;

                        return (
                          <li
                            key={`${meal.id}-ing-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-background px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="font-medium text-foreground">
                                {linkedDeal
                                  ? linkedDeal.name
                                  : linkedStaple
                                    ? linkedStaple.name
                                    : ingredient.name}
                              </span>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                {linkedDeal ? (
                                  <>
                                    <span className="inline-flex items-center gap-1">
                                      <span
                                        className={cn(
                                          "h-1.5 w-1.5 rounded-full",
                                          linkedDeal.store === "biedronka"
                                            ? "bg-[#E1251B]"
                                            : "bg-[#0050AA]"
                                        )}
                                      />
                                      {dict.stores[linkedDeal.store]}
                                    </span>
                                    <span>·</span>
                                    <span className="font-mono">
                                      {formatPln(linkedDeal.promo_price_pln)}{" "}
                                      {dict.shopping.currency} /{" "}
                                      {linkedDeal.package_weight_g} g
                                    </span>
                                  </>
                                ) : ingredient.staple_id ? (
                                  <>
                                    <Badge
                                      variant="outline"
                                      className="border-amber-500/40 bg-amber-500/10 px-2 py-0 text-[10px] text-amber-800 dark:text-amber-200"
                                    >
                                      {dict.planView.offFlyerStapleBadge}
                                    </Badge>
                                    {linkedStaple && (
                                      <span className="font-mono">
                                        ~{formatPln(linkedStaple.estimated_price_pln)}{" "}
                                        {dict.shopping.currency} /{" "}
                                        {linkedStaple.package_weight_g} g
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <Badge
                                    variant="secondary"
                                    className="px-2 py-0 text-[10px]"
                                  >
                                    {dict.planView.pantryBadge}
                                  </Badge>
                                )}
                              </div>
                            </div>

                            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                              {Math.round(ingredient.amount_g)} g
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Smart Swap & Cook for 2 Days actions */}
                  <div
                    className={cn(
                      "grid gap-2",
                      canCookTwoDays ? "grid-cols-2" : "grid-cols-1"
                    )}
                  >
                    <Button
                      id={`meal-swap-${meal.id}`}
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={anyBusy}
                      onClick={() => handleSwapMeal(meal, "auto")}
                      className="h-9 text-xs"
                    >
                      {isSwapping ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isSwapping
                          ? dict.planView.swappingMealCta
                          : dict.planView.swapMealCta}
                      </span>
                    </Button>

                    {canCookTwoDays && (
                      <Button
                        id={`meal-cook-two-days-${meal.id}`}
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={anyBusy}
                        onClick={() => handleCookTwoDays(meal)}
                        className="h-9 text-xs"
                      >
                        {isCopying ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CopyPlus className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {isCopying
                            ? dict.planView.cookingTwoDaysCta
                            : dict.planView.cookTwoDaysCta}
                        </span>
                      </Button>
                    )}
                  </div>

                  {/* Recipe steps toggle */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleMealSteps(meal.id)}
                      className="flex h-9 w-full items-center justify-between rounded-xl bg-secondary/70 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary cursor-pointer"
                    >
                      <span>
                        {isExpanded
                          ? dict.planView.hideStepsCta
                          : dict.planView.showStepsCta}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {isExpanded && (
                      <ol className="mt-2.5 space-y-2 pl-4 text-xs leading-relaxed text-foreground list-decimal">
                        {meal.recipe_steps.map((step) => (
                          <li key={step.step_number}>{step.instruction}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Estimate disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-secondary/55 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>{dict.planView.disclaimer}</span>
      </div>
    </div>
  );
}
