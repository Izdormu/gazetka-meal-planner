"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PlanGeneratorWizard } from "./plan-generator-wizard";
import { PlanViewer } from "./plan-viewer";
import { persistSelectedPlanId } from "@/lib/selected-plan";
import type { UserProfileRow } from "@/types/database";
import type {
  ActiveFlyerCounts,
  DealSummary,
  SavedPlanBundle,
} from "@/types/plan-view";

interface PlanShellProps {
  isAuthenticated: boolean;
  initialProfile: UserProfileRow | null;
  activeFlyerCounts: ActiveFlyerCounts;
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
  activeFlyerCounts,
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
    deals: DealSummary[]
  ) {
    setDealsById((prev) => {
      const next = { ...prev };
      for (const deal of deals) {
        next[deal.id] = deal;
      }
      return next;
    });
    setPlans((prev) => [bundle, ...prev]);
    setSelectedPlanId(bundle.plan.id);
    persistSelectedPlanId(bundle.plan.id);
    setShowWizard(false);
    router.refresh();
  }

  function handlePlanUpdated(
    updatedBundle: SavedPlanBundle,
    newDeals?: DealSummary[]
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
    setPlans((prev) =>
      prev.map((entry) =>
        entry.plan.id === updatedBundle.plan.id ? updatedBundle : entry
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
    if (remaining.length === 0) {
      setShowWizard(true);
    }
    router.refresh();
  }

  if (showWizard || plans.length === 0) {
    return (
      <PlanGeneratorWizard
        isAuthenticated={isAuthenticated}
        initialProfile={initialProfile}
        activeFlyerCounts={activeFlyerCounts}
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
      onSelectPlan={handleSelectPlan}
      onPlanUpdated={handlePlanUpdated}
      onPlanDeleted={handlePlanDeleted}
      onStartNewPlan={() => setShowWizard(true)}
    />
  );
}
