"use client";

import { useState } from "react";
import { PlanGeneratorWizard } from "./plan-generator-wizard";
import { PlanViewer } from "./plan-viewer";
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
}

export function PlanShell({
  isAuthenticated,
  initialProfile,
  activeFlyerCounts,
  initialPlans,
  initialDealsById,
}: PlanShellProps) {
  const [plans, setPlans] = useState<SavedPlanBundle[]>(initialPlans);
  const [dealsById, setDealsById] =
    useState<Record<string, DealSummary>>(initialDealsById);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    initialPlans[0]?.plan.id ?? ""
  );
  const [showWizard, setShowWizard] = useState<boolean>(
    initialPlans.length === 0
  );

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
    setShowWizard(false);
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
      onSelectPlan={setSelectedPlanId}
      onPlanUpdated={handlePlanUpdated}
      onStartNewPlan={() => setShowWizard(true)}
    />
  );
}
