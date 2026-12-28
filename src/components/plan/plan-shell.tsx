"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Dumbbell,
  Flame,
  GraduationCap,
  Leaf,
  RefreshCw,
  Recycle,
  Sparkles,
  Tag,
  Wallet,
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
import { getDictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { UniversalMode } from "@/types/database";

const dict = getDictionary("pl");

const MODE_LIST: {
  id: UniversalMode;
  icon: typeof Dumbbell;
}[] = [
  { id: "budget", icon: Wallet },
  { id: "high_protein", icon: Dumbbell },
  { id: "airfryer_15min", icon: Flame },
  { id: "student", icon: GraduationCap },
  { id: "vegetarian", icon: Leaf },
];

interface PlanShellProps {
  isAuthenticated: boolean;
}

export function PlanShell({ isAuthenticated }: PlanShellProps) {
  const [selectedMode, setSelectedMode] = useState<UniversalMode>("budget");
  const [showSprintHint, setShowSprintHint] = useState(false);

  const activeModeCopy = dict.modes[selectedMode];

  return (
    <div className="flex flex-col gap-5">
      {/* Flyer status header */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {dict.plan.headerEyebrow}
          </span>
          <span className="text-xs text-muted-foreground">
            {dict.plan.flyerCycleHint}
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {dict.plan.title}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {dict.plan.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs font-medium text-muted-foreground">
            {dict.plan.activeFlyersLabel}:
          </span>
          <Badge variant="outline" className="gap-1.5 py-1">
            <span className="h-2 w-2 rounded-full bg-[#E1251B]" />
            {dict.stores.biedronka}
          </Badge>
          <Badge variant="outline" className="gap-1.5 py-1">
            <span className="h-2 w-2 rounded-full bg-[#0050AA]" />
            {dict.stores.lidl}
          </Badge>
        </div>
      </section>

      {/* Universal Modes selector */}
      <section aria-labelledby="modes-heading" className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <h2
            id="modes-heading"
            className="text-sm font-semibold tracking-tight text-foreground"
          >
            {dict.plan.modeSectionTitle}
          </h2>
          <span className="text-xs text-muted-foreground">
            {dict.plan.modeSectionHint}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {MODE_LIST.map(({ id, icon: Icon }) => {
            const copy = dict.modes[id];
            const isSelected = selectedMode === id;

            return (
              <button
                key={id}
                id={`mode-option-${id}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedMode(id);
                  setShowSprintHint(false);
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
                    "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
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
      </section>

      {/* Primary generation CTA card */}
      <Card className="border-primary/25 bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle>{dict.plan.emptyStateTitle}</CardTitle>
            <Badge variant="savings">{activeModeCopy.label}</Badge>
          </div>
          <CardDescription>{dict.plan.emptyStateDescription}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          <Button
            id="generate-plan-cta"
            type="button"
            size="lg"
            className="w-full"
            onClick={() => setShowSprintHint(true)}
          >
            <Sparkles className="h-4 w-4" />
            <span>{dict.plan.generateCta}</span>
          </Button>

          {showSprintHint && (
            <p
              role="status"
              className="rounded-xl bg-accent px-3.5 py-2.5 text-xs leading-relaxed text-accent-foreground"
            >
              {dict.plan.comingNextSprintHint}
            </p>
          )}

          {!isAuthenticated && (
            <Link
              id="plan-login-to-save-link"
              href="/login"
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-secondary/60 px-4 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
            >
              {dict.plan.loginToSaveCta}
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Product rule guarantees */}
      <section className="grid grid-cols-1 gap-2.5">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
            <Tag className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {dict.plan.flyerOnlyRuleTitle}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {dict.plan.flyerOnlyRuleDescription}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-savings-soft text-savings">
            <Recycle className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {dict.plan.zeroWasteTitle}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {dict.plan.zeroWasteDescription}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
            <RefreshCw className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {dict.plan.smartSwapTitle}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {dict.plan.smartSwapDescription}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
