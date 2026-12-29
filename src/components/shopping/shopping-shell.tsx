"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Home,
  Info,
  LogIn,
  Package,
  ReceiptText,
  ShoppingBasket,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useLocale } from "@/components/i18n/locale-provider";
import { formatDaysCount } from "@/lib/i18n";
import {
  resolveIngredientAmountG,
  resolvePackageWeightG,
} from "@/lib/meal-plan-calculator";
import { normalizePlanMode } from "@/lib/modes";
import { persistSelectedPlanId } from "@/lib/selected-plan";
import { getStoreStapleById } from "@/lib/store-staples";
import { cn } from "@/lib/utils";
import type { ShoppingItemRow } from "@/types/database";
import type { DealSummary, SavedPlanBundle } from "@/types/plan-view";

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

function getItemUnitPrice(
  item: ShoppingItemRow,
  dealsById: Record<string, DealSummary>
): number {
  if (item.deal_id) {
    const deal = dealsById[item.deal_id];
    if (deal) return Number(deal.promo_price_pln);
  }
  if (item.estimated_price_pln !== null) {
    return Number(item.estimated_price_pln);
  }
  if (item.staple_id) {
    const staple = getStoreStapleById(item.staple_id);
    if (staple) return staple.estimated_price_pln;
  }
  return 0;
}

function getItemUnitSavings(
  item: ShoppingItemRow,
  dealsById: Record<string, DealSummary>
): number {
  if (!item.deal_id) return 0;
  const deal = dealsById[item.deal_id];
  if (!deal || deal.regular_price_pln === null) return 0;
  const diff = Number(deal.regular_price_pln) - Number(deal.promo_price_pln);
  return diff > 0 ? diff : 0;
}

function getItemName(
  item: ShoppingItemRow,
  dealsById: Record<string, DealSummary>
): string {
  if (item.deal_id && dealsById[item.deal_id]) {
    return dealsById[item.deal_id].name;
  }
  if (item.custom_name) {
    return item.custom_name;
  }
  if (item.staple_id) {
    const staple = getStoreStapleById(item.staple_id);
    if (staple) return staple.name;
  }
  return "Produkt";
}

function getEffectivePackageWeightG(
  item: ShoppingItemRow,
  dealsById: Record<string, DealSummary>
): number {
  if (item.deal_id && dealsById[item.deal_id]) {
    const deal = dealsById[item.deal_id];
    return resolvePackageWeightG({
      package_weight_g: deal.package_weight_g,
      name: deal.name,
    });
  }
  if (item.staple_id) {
    const staple = getStoreStapleById(item.staple_id);
    return resolvePackageWeightG({
      package_weight_g:
        item.custom_package_weight_g ?? staple?.package_weight_g ?? 0,
      name: item.custom_name ?? staple?.name ?? null,
    });
  }
  return resolvePackageWeightG({
    package_weight_g: item.custom_package_weight_g ?? 0,
    name: item.custom_name,
  });
}

function resolveValidPlanId(
  plans: SavedPlanBundle[],
  candidate?: string
): string {
  if (candidate && plans.some((p) => p.plan.id === candidate)) {
    return candidate;
  }
  return plans[0]?.plan.id ?? "";
}

type ItemUsageInfo = {
  totalRequiredG: number;
  mealUsages: string[];
};

interface ShoppingShellProps {
  isAuthenticated: boolean;
  initialPlans: SavedPlanBundle[];
  initialDealsById: Record<string, DealSummary>;
  initialSelectedPlanId?: string;
}

export function ShoppingShell({
  isAuthenticated,
  initialPlans,
  initialDealsById,
  initialSelectedPlanId,
}: ShoppingShellProps) {
  const router = useRouter();
  const { locale, dict } = useLocale();
  const [plans, setPlans] = useState<SavedPlanBundle[]>(initialPlans);
  const [prevInitialPlans, setPrevInitialPlans] = useState(initialPlans);
  const [dealsById, setDealsById] =
    useState<Record<string, DealSummary>>(initialDealsById);
  const [prevInitialDeals, setPrevInitialDeals] = useState(initialDealsById);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() =>
    resolveValidPlanId(initialPlans, initialSelectedPlanId)
  );
  const [pendingItemIds, setPendingItemIds] = useState<Record<string, boolean>>(
    {}
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Refs read/written strictly inside event handlers & effects (latest-wins race guard).
  const requestSeqRef = useRef<Record<string, number>>({});
  const inFlightItemsRef = useRef<Set<string>>(new Set());
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync cleanly when router.refresh() returns fresh server props without clobbering active toggles.
  if (initialPlans !== prevInitialPlans) {
    setPrevInitialPlans(initialPlans);
    setPlans((currentPlans) => {
      const localItemsById = new Map<string, ShoppingItemRow>();
      for (const bundle of currentPlans) {
        for (const row of bundle.shoppingItems) {
          if (pendingItemIds[row.id]) {
            localItemsById.set(row.id, row);
          }
        }
      }
      if (localItemsById.size === 0) {
        return initialPlans;
      }
      return initialPlans.map((bundle) => ({
        ...bundle,
        shoppingItems: bundle.shoppingItems.map((row) => {
          const pendingLocal = localItemsById.get(row.id);
          return pendingLocal
            ? {
                ...row,
                is_bought: pendingLocal.is_bought,
                already_at_home: pendingLocal.already_at_home,
              }
            : row;
        }),
      }));
    });
    setSelectedPlanId((current) =>
      resolveValidPlanId(initialPlans, current || initialSelectedPlanId)
    );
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

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, []);

  const activeBundle =
    plans.find((entry) => entry.plan.id === selectedPlanId) ?? plans[0];

  // Aggregate required grams and per-meal usages across EVERY meal row
  // (never deduplicating by meal title, so repeated days always sum properly).
  const usageByItemKey = useMemo(() => {
    const map = new Map<string, ItemUsageInfo>();
    if (!activeBundle) return map;

    const sortedMeals = [...activeBundle.meals].sort((a, b) => {
      if (a.day_number !== b.day_number) return a.day_number - b.day_number;
      const order: Record<string, number> = {
        breakfast: 0,
        lunch: 1,
        dinner: 2,
        snack: 3,
      };
      return (order[a.meal_type] ?? 9) - (order[b.meal_type] ?? 9);
    });

    for (const meal of sortedMeals) {
      const gramsInMealByKey = new Map<string, number>();

      for (const ing of meal.ingredients_used) {
        const key = ing.deal_id
          ? `deal:${ing.deal_id}`
          : ing.staple_id
            ? `staple:${ing.staple_id}`
            : null;
        if (!key) continue;

        const amountG = resolveIngredientAmountG(ing);
        gramsInMealByKey.set(
          key,
          (gramsInMealByKey.get(key) ?? 0) + amountG
        );
      }

      for (const [key, amountG] of gramsInMealByKey.entries()) {
        const existing = map.get(key) ?? {
          totalRequiredG: 0,
          mealUsages: [],
        };
        existing.totalRequiredG += amountG;
        const label =
          amountG > 0
            ? `D${meal.day_number}: ${meal.title} (${Math.round(amountG)} g)`
            : `D${meal.day_number}: ${meal.title}`;
        existing.mealUsages.push(label);
        map.set(key, existing);
      }
    }

    return map;
  }, [activeBundle]);

  const itemMetricsById = useMemo(() => {
    const map = new Map<
      string,
      {
        effectiveWeightG: number;
        totalRequiredG: number;
        displayPackagesCount: number;
        mealUsages: string[];
      }
    >();
    if (!activeBundle) return map;

    for (const item of activeBundle.shoppingItems) {
      const itemKey = item.deal_id
        ? `deal:${item.deal_id}`
        : item.staple_id
          ? `staple:${item.staple_id}`
          : null;
      const usage = itemKey ? usageByItemKey.get(itemKey) : undefined;
      const totalRequiredG = Math.round(usage?.totalRequiredG ?? 0);
      const effectiveWeightG = getEffectivePackageWeightG(item, dealsById);
      const displayPackagesCount =
        effectiveWeightG > 0 && totalRequiredG > 0
          ? Math.max(1, Math.ceil(totalRequiredG / effectiveWeightG))
          : Math.max(1, item.packages_count);

      map.set(item.id, {
        effectiveWeightG,
        totalRequiredG,
        displayPackagesCount,
        mealUsages: usage?.mealUsages ?? [],
      });
    }

    return map;
  }, [activeBundle, dealsById, usageByItemKey]);

  const summary = useMemo(() => {
    if (!activeBundle) {
      return {
        checkoutTotal: 0,
        alreadyAtHomeTotal: 0,
        savingsTotal: 0,
        boughtCount: 0,
        totalCount: 0,
      };
    }

    let checkoutTotal = 0;
    let alreadyAtHomeTotal = 0;
    let savingsTotal = 0;
    let boughtCount = 0;
    let toBuyCount = 0;

    for (const item of activeBundle.shoppingItems) {
      const unitPrice = getItemUnitPrice(item, dealsById);
      const pkgCount =
        itemMetricsById.get(item.id)?.displayPackagesCount ??
        item.packages_count;
      const lineTotal = unitPrice * pkgCount;

      if (item.already_at_home) {
        alreadyAtHomeTotal += lineTotal;
      } else {
        toBuyCount += 1;
        if (item.is_bought) {
          boughtCount += 1;
        }
        checkoutTotal += lineTotal;
        savingsTotal += getItemUnitSavings(item, dealsById) * pkgCount;
      }
    }

    return {
      checkoutTotal,
      alreadyAtHomeTotal,
      savingsTotal,
      boughtCount,
      totalCount: toBuyCount,
    };
  }, [activeBundle, dealsById, itemMetricsById]);

  const groupedAisles = useMemo(() => {
    if (!activeBundle) return [];

    const byAisle = new Map<string, ShoppingItemRow[]>();
    for (const item of activeBundle.shoppingItems) {
      const aisle = item.aisle_category || "Inne";
      const list = byAisle.get(aisle) ?? [];
      list.push(item);
      byAisle.set(aisle, list);
    }

    return Array.from(byAisle.entries())
      .sort(([a], [b]) => a.localeCompare(b, "pl"))
      .map(([aisle, items]) => ({
        aisle,
        items: [...items].sort((a, b) =>
          getItemName(a, dealsById).localeCompare(
            getItemName(b, dealsById),
            "pl"
          )
        ),
      }));
  }, [activeBundle, dealsById]);

  function handleSelectPlan(planId: string) {
    setSelectedPlanId(planId);
    persistSelectedPlanId(planId);
    setErrorMessage(null);
  }

  function scheduleDebouncedRefresh() {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      if (inFlightItemsRef.current.size === 0) {
        router.refresh();
      }
    }, 1200);
  }

  async function toggleItemFlag(
    item: ShoppingItemRow,
    field: "is_bought" | "already_at_home"
  ) {
    if (!activeBundle) return;
    setErrorMessage(null);

    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }

    const previousFlags = {
      is_bought: item.is_bought,
      already_at_home: item.already_at_home,
    };
    const nextValue = !item[field];
    // Mutually exclusive: activating one flag clears the other in a single click.
    const patch: { is_bought?: boolean; already_at_home?: boolean } = nextValue
      ? field === "is_bought"
        ? { is_bought: true, already_at_home: false }
        : { already_at_home: true, is_bought: false }
      : { [field]: false };

    const seq = (requestSeqRef.current[item.id] ?? 0) + 1;
    requestSeqRef.current[item.id] = seq;
    inFlightItemsRef.current.add(item.id);
    setPendingItemIds((prev) => ({ ...prev, [item.id]: true }));

    // Optimistic update (buttons remain enabled so rapid taps always register).
    setPlans((prev) =>
      prev.map((bundle) => {
        if (bundle.plan.id !== activeBundle.plan.id) return bundle;
        return {
          ...bundle,
          shoppingItems: bundle.shoppingItems.map((row) =>
            row.id === item.id ? { ...row, ...patch } : row
          ),
        };
      })
    );

    try {
      const response = await fetch(`/api/shopping-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      const payload = (await response.json().catch(() => null)) as {
        item?: ShoppingItemRow;
        error?: string;
      } | null;

      if (!response.ok || !payload?.item) {
        throw new Error(payload?.error || dict.shopping.updateFailed);
      }

      // Only apply if this is still the latest request for this item.
      if (requestSeqRef.current[item.id] === seq) {
        setPlans((prev) =>
          prev.map((bundle) => {
            if (bundle.plan.id !== activeBundle.plan.id) return bundle;
            return {
              ...bundle,
              shoppingItems: bundle.shoppingItems.map((row) =>
                row.id === item.id ? payload.item! : row
              ),
            };
          })
        );
      }
    } catch (err) {
      // Only roll back if no newer tap superseded this request.
      if (requestSeqRef.current[item.id] === seq) {
        setPlans((prev) =>
          prev.map((bundle) => {
            if (bundle.plan.id !== activeBundle.plan.id) return bundle;
            return {
              ...bundle,
              shoppingItems: bundle.shoppingItems.map((row) =>
                row.id === item.id ? { ...row, ...previousFlags } : row
              ),
            };
          })
        );
        setErrorMessage(
          err instanceof Error ? err.message : dict.shopping.updateFailed
        );
      }
    } finally {
      if (requestSeqRef.current[item.id] === seq) {
        inFlightItemsRef.current.delete(item.id);
        setPendingItemIds((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        if (inFlightItemsRef.current.size === 0) {
          scheduleDebouncedRefresh();
        }
      }
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col gap-5">
        <section className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {dict.shopping.title}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {dict.shopping.subtitle}
          </p>
        </section>

        <Card>
          <CardHeader className="items-center text-center">
            <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
              <LogIn className="h-6 w-6" />
            </span>
            <CardTitle>{dict.shopping.loginRequiredTitle}</CardTitle>
            <CardDescription>
              {dict.shopping.loginRequiredDescription}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              id="shopping-login-cta"
              href="/login?next=/shopping"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#155738]"
            >
              <span>{dict.shopping.loginCta}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!activeBundle) {
    return (
      <div className="flex flex-col gap-5">
        <section className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {dict.shopping.title}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {dict.shopping.subtitle}
          </p>
        </section>

        <Card>
          <CardHeader className="items-center text-center">
            <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
              <ShoppingBasket className="h-6 w-6" />
            </span>
            <CardTitle>{dict.shopping.emptyTitle}</CardTitle>
            <CardDescription>{dict.shopping.emptyDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              id="shopping-go-to-plan-cta"
              href="/plan"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#155738]"
            >
              <span>{dict.shopping.goToPlanCta}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {dict.shopping.title}
          </h1>
          <Badge variant="accent" className="font-mono tabular-nums">
            {dict.shopping.boughtProgressLabel}: {summary.boughtCount}/
            {summary.totalCount}
          </Badge>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {dict.shopping.subtitle}
        </p>
      </section>

      {/* Plan switcher */}
      {plans.length > 1 && (
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            {dict.shopping.switcherLabel}
          </span>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {plans.map((entry) => {
              const isSelected = entry.plan.id === activeBundle.plan.id;
              const entryMode = normalizePlanMode(entry.plan.mode);
              return (
                <button
                  key={entry.plan.id}
                  type="button"
                  onClick={() => handleSelectPlan(entry.plan.id)}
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

      {/* Live 3-metric summary bar */}
      <section className="grid grid-cols-3 gap-2">
        <Card className="border-primary/25 bg-accent/35">
          <CardContent className="p-3">
            <div className="flex items-center gap-1 text-[10px] font-medium leading-tight text-foreground">
              <ReceiptText className="h-3 w-3 shrink-0 text-primary" />
              <span className="truncate">
                {dict.shopping.checkoutTotalLabel}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-foreground">
              {formatPln(summary.checkoutTotal)} {dict.shopping.currency}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-1 text-[10px] font-medium leading-tight text-muted-foreground">
              <Home className="h-3 w-3 shrink-0 text-primary" />
              <span className="truncate">
                {dict.shopping.alreadyAtHomeTotalLabel}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-base font-semibold tabular-nums text-muted-foreground">
              {formatPln(summary.alreadyAtHomeTotal)} {dict.shopping.currency}
            </p>
          </CardContent>
        </Card>

        <Card className="border-savings/25 bg-savings-soft/45">
          <CardContent className="p-3">
            <div className="flex items-center gap-1 text-[10px] font-medium leading-tight text-savings">
              <Package className="h-3 w-3 shrink-0" />
              <span className="truncate">{dict.shopping.planSavingsLabel}</span>
            </div>
            <p className="mt-1.5 font-mono text-base font-semibold tabular-nums text-savings">
              {formatPln(summary.savingsTotal)} {dict.shopping.currency}
            </p>
          </CardContent>
        </Card>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Aisle groups */}
      {groupedAisles.length === 0 ? (
        <Card>
          <CardContent className="p-5 text-center text-sm text-muted-foreground">
            {dict.shopping.emptyTitle}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {groupedAisles.map(({ aisle, items }) => (
            <section key={aisle} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {aisle}
                </h2>
                <span className="font-mono text-xs text-muted-foreground">
                  {items.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {items.map((item) => {
                  const linkedDeal = item.deal_id
                    ? dealsById[item.deal_id]
                    : undefined;
                  const name = getItemName(item, dealsById);
                  const metrics = itemMetricsById.get(item.id);
                  const weightG = metrics?.effectiveWeightG ?? 0;
                  const totalRequiredG = metrics?.totalRequiredG ?? 0;
                  const displayPackagesCount =
                    metrics?.displayPackagesCount ?? item.packages_count;
                  const usedInMeals = metrics?.mealUsages ?? [];
                  const unitPrice = getItemUnitPrice(item, dealsById);
                  const lineTotal = unitPrice * displayPackagesCount;
                  const isDimmed = item.is_bought || item.already_at_home;

                  const packageBreakdown =
                    totalRequiredG > 0 && weightG > 0
                      ? `${displayPackagesCount} ${dict.shopping.packagesUnit} • ${dict.shopping.totalNeededPrefix} ${totalRequiredG} g (${dict.shopping.onePackageLabel} = ${weightG} g)`
                      : weightG > 0
                        ? `${displayPackagesCount}× ${weightG} g`
                        : `${displayPackagesCount} ${dict.shopping.packagesUnit}`;

                  return (
                    <Card
                      key={item.id}
                      className={cn(
                        "transition-opacity",
                        isDimmed && "bg-secondary/35 opacity-75"
                      )}
                    >
                      <CardContent className="space-y-2.5 p-3.5">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p
                              className={cn(
                                "text-sm font-semibold leading-snug text-foreground",
                                item.is_bought &&
                                  "line-through text-muted-foreground"
                              )}
                            >
                              {name}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Badge
                                variant="secondary"
                                className="font-mono px-2 py-0 text-[10px]"
                              >
                                {packageBreakdown}
                              </Badge>

                              {linkedDeal ? (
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
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="border-amber-500/40 bg-amber-500/10 px-2 py-0 text-[10px] text-amber-800 dark:text-amber-200"
                                >
                                  {dict.planView.offFlyerStapleBadge}
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 text-right font-mono">
                            <p
                              className={cn(
                                "text-sm font-bold tabular-nums",
                                item.already_at_home
                                  ? "line-through text-muted-foreground"
                                  : "text-foreground"
                              )}
                            >
                              {formatPln(lineTotal)} {dict.shopping.currency}
                            </p>
                            {displayPackagesCount > 1 && (
                              <p className="text-[10px] tabular-nums text-muted-foreground">
                                {formatPln(unitPrice)} {dict.shopping.currency}{" "}
                                {dict.shopping.perPackageLabel}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Meals referencing this ingredient */}
                        {usedInMeals.length > 0 && (
                          <div className="text-[11px] leading-relaxed text-muted-foreground">
                            <span className="font-medium text-foreground/80">
                              {dict.shopping.usedInMealsLabel}{" "}
                            </span>
                            <span>{usedInMeals.join(" · ")}</span>
                          </div>
                        )}

                        {/* Two mutually exclusive persisted toggles (never disabled mid-flight) */}
                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          <button
                            id={`shopping-bought-${item.id}`}
                            type="button"
                            aria-pressed={item.is_bought}
                            onClick={() => toggleItemFlag(item, "is_bought")}
                            className={cn(
                              "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                              item.is_bought
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-foreground hover:bg-secondary"
                            )}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{dict.shopping.boughtLabel}</span>
                          </button>

                          <button
                            id={`shopping-home-${item.id}`}
                            type="button"
                            aria-pressed={item.already_at_home}
                            onClick={() =>
                              toggleItemFlag(item, "already_at_home")
                            }
                            className={cn(
                              "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                              item.already_at_home
                                ? "border-savings bg-savings-soft text-savings"
                                : "border-border bg-card text-foreground hover:bg-secondary"
                            )}
                          >
                            <Home className="h-3.5 w-3.5" />
                            <span>{dict.shopping.alreadyAtHomeLabel}</span>
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Estimate disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-secondary/55 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>{dict.shopping.disclaimer}</span>
      </div>
    </div>
  );
}
