"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PlanGeneratorWizard } from "./plan-generator-wizard";
import { PlanViewer } from "./plan-viewer";
import {
  persistSelectedPlanId,
  removePlanTargetBudget,
  savePlanTargetBudget,
} from "@/lib/selected-plan";
import type { UserProfileRow } from "@/types/database";
import type {
  ActiveDealCounts,
  ActiveFlyerCounts,
  DealSummary,
  SavedPlanBundle,
} from "@/types/plan-view";
import type { UserAiQuota } from "@/types/quota";

interface PlanShellProps {
  isAuthenticated: boolean;
  initialProfile: UserProfileRow | null;
  initialQuota: UserAiQuota | null;
  activeFlyerCounts: ActiveFlyerCounts;
  activeDealCounts: ActiveDealCounts;
  initialPlans: SavedPlanBundle[];
  initialDealsById: Record<string, DealSummary>;
  initialSelectedPlanId?: string;
}

function resolveValidPlanId(
  plans: SavedPlanBundle[],
  candidate?: string
): string {
  if (candidate && plans.some((entry) => entry.plan.id === candidate)) {
    return candidate;
  }
  return plans[0]?.plan.id ?? "";
}

export function PlanShell({
  isAuthenticated,
  initialProfile,
  initialQuota,
  activeFlyerCounts,
  activeDealCounts,
  initialPlans,
  initialDealsById,
  initialSelectedPlanId,
}: PlanShellProps) {
  const router = useRouter();
  const [plans, setPlans] = useState<SavedPlanBundle[]>(initialPlans);
  const [prevInitialPlans, setPrevInitialPlans] = useState(initialPlans);
  const [dealsById, setDealsById] =
    useState<Record<string, DealSummary>>(initialDealsById);
  const [prevInitialDeals, setPrevInitialDeals] = useState(initialDealsById);
  const [quota, setQuota] = useState<UserAiQuota | null>(initialQuota);
  const [prevInitialQuota, setPrevInitialQuota] = useState(initialQuota);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() =>
    resolveValidPlanId(initialPlans, initialSelectedPlanId)
  );
  const [showWizard, setShowWizard] = useState<boolean>(
    initialPlans.length === 0
  );

  // Sync local state cleanly when router.refresh() returns fresh server props.
  if (initialPlans !== prevInitialPlans) {
    setPrevInitialPlans(initialPlans);
    setPlans(initialPlans);
    setSelectedPlanId((current) =>
      resolveValidPlanId(initialPlans, current || initialSelectedPlanId)
    );
    if (initialPlans.length === 0) {
      setShowWizard(true);
    }
  }

  if (initialDealsById !== prevInitialDeals) {
    setPrevInitialDeals(initialDealsById);
    setDealsById(initialDealsById);
  }

  if (initialQuota !== prevInitialQuota) {
    setPrevInitialQuota(initialQuota);
    setQuota(initialQuota);
  }

  useEffect(() => {
    if (selectedPlanId) {
      persistSelectedPlanId(selectedPlanId);
    }
  }, [selectedPlanId]);

  function handleSelectPlan(planId: string) {
    setSelectedPlanId(planId);
    persistSelectedPlanId(planId);
  }

  function handlePlanGenerated(
    bundle: SavedPlanBundle,
    deals: DealSummary[],
    nextQuota?: UserAiQuota
  ) {
    setDealsById((prev) => {
      const next = { ...prev };
      for (const deal of deals) {
        next[deal.id] = deal;
      }
      return next;
    });
    if (nextQuota) {
      setQuota(nextQuota);
    }
    setPlans((prev) => [bundle, ...prev]);
    setSelectedPlanId(bundle.plan.id);
    persistSelectedPlanId(bundle.plan.id);
    savePlanTargetBudget(bundle.plan.id, bundle.targetBudgetPln ?? null);
    setShowWizard(false);
    router.refresh();
  }

  function handlePlanUpdated(
    updatedBundle: SavedPlanBundle,
    newDeals?: DealSummary[],
    nextQuota?: UserAiQuota
  ) {
    if (newDeals && newDeals.length > 0) {
      setDealsById((prev) => {
        const next = { ...prev };
        for (const deal of newDeals) {
          next[deal.id] = deal;
        }
        return next;
      });
    }
    if (nextQuota) {
      setQuota(nextQuota);
    }
    setPlans((prev) =>
      prev.map((entry) =>
        entry.plan.id === updatedBundle.plan.id
          ? { ...updatedBundle, targetBudgetPln: entry.targetBudgetPln }
          : entry
      )
    );
    persistSelectedPlanId(updatedBundle.plan.id);
    router.refresh();
  }

  function handlePlanDeleted(deletedPlanId: string) {
    const remaining = plans.filter((entry) => entry.plan.id !== deletedPlanId);
    const nextPlanId = remaining[0]?.plan.id ?? "";
    setPlans(remaining);
    setSelectedPlanId(nextPlanId);
    persistSelectedPlanId(nextPlanId || null);
    removePlanTargetBudget(deletedPlanId);
    if (remaining.length === 0) {
      setShowWizard(true);
    }
    router.refresh();
  }

  function handleMealFeedbackUpdated(
    planId: string,
    mealId: string,
    patch: {
      recipe_id: string | null;
      user_vote: -1 | 1 | null;
      is_community_hit: boolean;
    }
  ) {
    setPlans((prev) =>
      prev.map((entry) => {
        if (entry.plan.id !== planId) return entry;
        return {
          ...entry,
          meals: entry.meals.map((meal) => {
            if (meal.id === mealId) {
              return {
                ...meal,
                recipe_id: patch.recipe_id,
                user_vote: patch.user_vote,
                is_community_hit: patch.is_community_hit,
              };
            }
            if (
              patch.recipe_id &&
              meal.recipe_id &&
              meal.recipe_id === patch.recipe_id
            ) {
              return {
                ...meal,
                user_vote: patch.user_vote,
                is_community_hit: patch.is_community_hit,
              };
            }
            return meal;
          }),
        };
      })
    );
  }

  if (showWizard || plans.length === 0) {
    return (
      <PlanGeneratorWizard
        isAuthenticated={isAuthenticated}
        initialProfile={initialProfile}
        quota={quota}
        onQuotaChange={setQuota}
        activeFlyerCounts={activeFlyerCounts}
        activeDealCounts={activeDealCounts}
        hasSavedPlans={plans.length > 0}
        onCancel={plans.length > 0 ? () => setShowWizard(false) : undefined}
        onPlanGenerated={handlePlanGenerated}
      />
    );
  }

  return (
    <PlanViewer
      plans={plans}
      selectedPlanId={selectedPlanId}
      dealsById={dealsById}
      quota={quota}
      isAuthenticated={isAuthenticated}
      profileWeeklyBudgetPln={initialProfile?.weekly_budget_pln ?? null}
      onQuotaChange={setQuota}
      onSelectPlan={handleSelectPlan}
      onPlanUpdated={handlePlanUpdated}
      onMealFeedbackUpdated={handleMealFeedbackUpdated}
      onPlanDeleted={handlePlanDeleted}
      onStartNewPlan={() => setShowWizard(true)}
    />
  );
}
