"use client";

import { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Info,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import { AdminNavTabs } from "@/components/admin/admin-nav-tabs";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  AdminUsageReport,
  QuotaMetric,
  UsagePeriod,
  UsageSort,
} from "@/lib/admin/usage";
import { getDictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const dict = getDictionary("pl");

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

interface AdminUsageClientProps {
  adminEmail: string;
  initialReport: AdminUsageReport;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pl-PL").format(value);
}

function formatDateTime(iso: string | null): string {
  if (!iso) return dict.adminUsage.neverActive;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return dict.adminUsage.neverActive;
  return new Intl.DateTimeFormat("pl-PL", {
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

function QuotaProgressCard({
  title,
  icon: Icon,
  metric,
}: {
  title: string;
  icon: typeof Activity;
  metric: QuotaMetric;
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
              {formatNumber(metric.used)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">
              {dict.adminUsage.remainingLabel}
            </p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-primary">
              {formatNumber(metric.remaining)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">{dict.adminUsage.limitLabel}</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
              {formatNumber(metric.limit)}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function AdminUsageClient({
  adminEmail,
  initialReport,
}: AdminUsageClientProps) {
  const [report, setReport] = useState<AdminUsageReport>(initialReport);
  const [period, setPeriod] = useState<UsagePeriod>(initialReport.period);
  const [sort, setSort] = useState<UsageSort>(initialReport.sort);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function fetchReport(nextPeriod: UsagePeriod, nextSort: UsageSort) {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch(
        `/api/admin/usage?period=${encodeURIComponent(nextPeriod)}&sort=${encodeURIComponent(nextSort)}`,
        { cache: "no-store" }
      );
      const payload = (await response.json().catch(() => null)) as
        | AdminUsageReport
        | { error?: string }
        | null;

      if (!response.ok || !payload || !("quota" in payload)) {
        setErrorMessage(
          (payload && "error" in payload && payload.error) ||
            dict.adminUsage.loadFailed
        );
        return;
      }

      setReport(payload);
    } catch {
      setErrorMessage(dict.adminUsage.loadFailed);
    } finally {
      setIsLoading(false);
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
        />
        <QuotaProgressCard
          title={dict.adminUsage.tokensCardTitle}
          icon={Sparkles}
          metric={report.quota.tokens}
        />
      </section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-secondary/55 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>{dict.adminUsage.estimateNote}</span>
      </div>

      {/* Period totals strip */}
      <section className="grid grid-cols-3 gap-2.5">
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">
              {dict.adminUsage.totalUsersLabel}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
              {formatNumber(report.usersCount)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">
              {dict.adminUsage.totalRequestsLabel}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
              {formatNumber(report.periodTotals.requestsCount)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">
              {dict.adminUsage.totalTokensLabel}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-primary">
              {formatNumber(report.periodTotals.totalTokens)}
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
              onClick={() => void fetchReport(period, sort)}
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
                        {formatNumber(user.total_tokens)} tok.
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-secondary/55 p-2 text-center text-xs">
                      <div>
                        <p className="text-[10px] text-muted-foreground">
                          {dict.adminUsage.columns.requests}
                        </p>
                        <p className="font-mono font-semibold tabular-nums text-foreground">
                          {formatNumber(user.requests_count)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">
                          {dict.adminUsage.columns.inputTokens}
                        </p>
                        <p className="font-mono font-semibold tabular-nums text-foreground">
                          {formatNumber(user.input_tokens)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">
                          {dict.adminUsage.columns.outputTokens}
                        </p>
                        <p className="font-mono font-semibold tabular-nums text-foreground">
                          {formatNumber(user.output_tokens)}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-muted-foreground">
                      {dict.adminUsage.columns.lastActive}:{" "}
                      <span className="font-mono text-foreground">
                        {formatDateTime(user.last_active_at)}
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
                          {formatNumber(user.requests_count)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {formatNumber(user.input_tokens)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {formatNumber(user.output_tokens)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-primary">
                          {formatNumber(user.total_tokens)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">
                          {formatDateTime(user.last_active_at)}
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
