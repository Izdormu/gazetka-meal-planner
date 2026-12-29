"use client";

import { RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { UserAiQuota } from "@/types/quota";

interface QuotaBadgeProps {
  quota: UserAiQuota | null;
  variant?: "compact" | "card";
  className?: string;
}

function compactTextTone(remaining: number): string {
  if (remaining <= 0) return "text-destructive font-semibold";
  if (remaining === 1) {
    return "text-amber-700 dark:text-amber-300 font-semibold";
  }
  return "text-foreground font-semibold";
}

function cardBucketTone(remaining: number): {
  wrapper: string;
  value: string;
  bar: string;
} {
  if (remaining <= 0) {
    return {
      wrapper: "border-destructive/35 bg-destructive/10",
      value: "text-destructive",
      bar: "bg-destructive",
    };
  }
  if (remaining === 1) {
    return {
      wrapper: "border-amber-500/40 bg-amber-500/10",
      value: "text-amber-800 dark:text-amber-300",
      bar: "bg-amber-500",
    };
  }
  return {
    wrapper: "border-primary/25 bg-accent/55",
    value: "text-primary",
    bar: "bg-primary",
  };
}

function remainingPercent(remaining: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.min(100, Math.max(0, (remaining / limit) * 100));
}

export function QuotaBadge({
  quota,
  variant = "compact",
  className,
}: QuotaBadgeProps) {
  const { dict } = useLocale();

  if (!quota) {
    return null;
  }

  if (variant === "compact") {
    if (quota.isUnlimited) {
      return (
        <div
          id="user-quota-badge"
          className={cn(
            "inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/25 bg-accent/65 px-3 py-1 text-xs font-semibold text-primary",
            className
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{dict.quota.adminUnlimited}</span>
        </div>
      );
    }

    const minRemaining = Math.min(quota.plans.remaining, quota.swaps.remaining);
    const containerTone =
      minRemaining <= 0
        ? "border-destructive/35 bg-destructive/10"
        : minRemaining === 1
          ? "border-amber-500/40 bg-amber-500/10"
          : "border-primary/20 bg-secondary/70";

    return (
      <div
        id="user-quota-badge"
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border px-3 py-1.5 text-xs text-muted-foreground",
          containerTone,
          className
        )}
      >
        <span>
          {dict.quota.plansShort}:{" "}
          <span
            className={cn(
              "font-mono tabular-nums",
              compactTextTone(quota.plans.remaining)
            )}
          >
            {quota.plans.remaining}/{quota.plans.limit}
          </span>
        </span>
        <span aria-hidden="true">•</span>
        <span>
          {dict.quota.swapsShort}:{" "}
          <span
            className={cn(
              "font-mono tabular-nums",
              compactTextTone(quota.swaps.remaining)
            )}
          >
            {quota.swaps.remaining}/{quota.swaps.limit}
          </span>
        </span>
        <span className="font-mono text-[11px] opacity-80">
          {dict.quota.windowSuffix}
        </span>
      </div>
    );
  }

  // Card variant for /profile
  const plansTone = cardBucketTone(quota.plans.remaining);
  const swapsTone = cardBucketTone(quota.swaps.remaining);

  return (
    <Card id="profile-quota-card" className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>{dict.quota.title}</span>
            </CardTitle>
            <CardDescription>{dict.quota.rollingWindowHint}</CardDescription>
          </div>
          {quota.isUnlimited && (
            <Badge variant="accent" className="shrink-0 gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{dict.quota.adminUnlimited}</span>
            </Badge>
          )}
        </div>
      </CardHeader>

      {!quota.isUnlimited && (
        <CardContent className="grid grid-cols-2 gap-2.5 pt-0">
          <div className={cn("space-y-2 rounded-2xl border p-3", plansTone.wrapper)}>
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{dict.quota.plansCardLabel}</span>
            </div>
            <div className="flex items-baseline justify-between gap-1">
              <span
                className={cn(
                  "font-mono text-lg font-semibold tabular-nums",
                  plansTone.value
                )}
              >
                {quota.plans.remaining}/{quota.plans.limit}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {dict.quota.remainingLabel}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/70">
              <div
                className={cn("h-full rounded-full transition-all", plansTone.bar)}
                style={{
                  width: `${remainingPercent(quota.plans.remaining, quota.plans.limit)}%`,
                }}
              />
            </div>
          </div>

          <div className={cn("space-y-2 rounded-2xl border p-3", swapsTone.wrapper)}>
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{dict.quota.swapsCardLabel}</span>
            </div>
            <div className="flex items-baseline justify-between gap-1">
              <span
                className={cn(
                  "font-mono text-lg font-semibold tabular-nums",
                  swapsTone.value
                )}
              >
                {quota.swaps.remaining}/{quota.swaps.limit}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {dict.quota.remainingLabel}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/70">
              <div
                className={cn("h-full rounded-full transition-all", swapsTone.bar)}
                style={{
                  width: `${remainingPercent(quota.swaps.remaining, quota.swaps.limit)}%`,
                }}
              />
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
