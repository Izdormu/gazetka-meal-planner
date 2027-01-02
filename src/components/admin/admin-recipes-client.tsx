"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { AdminNavTabs } from "@/components/admin/admin-nav-tabs";
import { RecipeEditorModal } from "@/components/admin/recipe-editor-modal";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AdminRecipesListResponse } from "@/lib/admin/recipes";
import { PLAN_MODES } from "@/lib/modes";
import type { AdminRecipesSort } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import type {
  MealType,
  PlanMode,
  RecipeRow,
  RecipeSource,
  RecipeStatus,
} from "@/types/database";

const ALL_SLOTS: readonly MealType[] = ["breakfast", "lunch", "dinner", "snack"];
const STATUS_TABS: readonly ("all" | RecipeStatus)[] = [
  "all",
  "candidate",
  "approved",
  "archived",
];
const SORT_OPTIONS: readonly AdminRecipesSort[] = [
  "newest",
  "quality_score",
  "likes",
  "repeats",
  "swap_outs",
];

interface AdminRecipesClientProps {
  adminEmail: string;
  initialData: AdminRecipesListResponse;
}

export function AdminRecipesClient({
  adminEmail,
  initialData,
}: AdminRecipesClientProps) {
  const { dict } = useLocale();

  const [data, setData] = useState<AdminRecipesListResponse>(initialData);
  const [statusFilter, setStatusFilter] = useState<"all" | RecipeStatus>("all");
  const [modeFilter, setModeFilter] = useState<PlanMode | "">("");
  const [slotFilter, setSlotFilter] = useState<MealType | "">("");
  const [sourceFilter, setSourceFilter] = useState<RecipeSource | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sort, setSort] = useState<AdminRecipesSort>("newest");
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [editingRecipe, setEditingRecipe] = useState<RecipeRow | null | undefined>(
    undefined
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const actionLockRef = useRef<Set<string>>(new Set());
  const isInitialMountRef = useRef(true);

  const fetchRecipes = useCallback(
    async (opts?: { targetPage?: number }) => {
      const targetPage = opts?.targetPage ?? page;
      const params = new URLSearchParams({
        status: statusFilter,
        sort,
        page: String(targetPage),
        limit: String(data.limit || 24),
      });
      if (modeFilter) params.set("mode", modeFilter);
      if (slotFilter) params.set("slot", slotFilter);
      if (sourceFilter) params.set("source", sourceFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      setIsLoading(true);
      try {
        const response = await fetch(`/api/admin/recipes?${params.toString()}`);
        const payload = (await response.json().catch(() => null)) as
          | AdminRecipesListResponse
          | { error?: string }
          | null;

        if (!response.ok || !payload || !("recipes" in payload)) {
          setFeedback({
            type: "error",
            message:
              (payload && "error" in payload ? payload.error : null) ||
              dict.adminRecipes.loadFailed,
          });
          return;
        }
        setData(payload);
      } catch {
        setFeedback({ type: "error", message: dict.adminRecipes.loadFailed });
      } finally {
        setIsLoading(false);
      }
    },
    [
      data.limit,
      dict.adminRecipes.loadFailed,
      modeFilter,
      page,
      searchQuery,
      slotFilter,
      sort,
      sourceFilter,
      statusFilter,
    ]
  );

  // Debounce search input cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    fetchRecipes();
  }, [statusFilter, modeFilter, slotFilter, sourceFilter, searchQuery, sort, page, fetchRecipes]);

  async function handleQuickStatus(recipe: RecipeRow, nextStatus: RecipeStatus) {
    if (actionLockRef.current.has(recipe.id)) return;
    actionLockRef.current.add(recipe.id);
    setBusyId(recipe.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/recipes/${recipe.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload = (await response.json().catch(() => null)) as {
        recipe?: RecipeRow;
        error?: string;
      } | null;

      if (!response.ok || !payload?.recipe) {
        setFeedback({
          type: "error",
          message: payload?.error || dict.adminRecipes.saveFailed,
        });
        return;
      }

      setFeedback({ type: "success", message: dict.adminRecipes.savedSuccess });
      await fetchRecipes();
    } catch {
      setFeedback({ type: "error", message: dict.adminRecipes.saveFailed });
    } finally {
      actionLockRef.current.delete(recipe.id);
      setBusyId(null);
    }
  }

  async function handleDelete(recipeId: string) {
    if (actionLockRef.current.has(recipeId)) return;
    actionLockRef.current.add(recipeId);
    setBusyId(recipeId);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/recipes/${recipeId}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => null)) as {
        deletedId?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.deletedId) {
        setFeedback({
          type: "error",
          message: payload?.error || dict.adminRecipes.deleteFailed,
        });
        return;
      }

      setConfirmDeleteId(null);
      setFeedback({ type: "success", message: dict.adminRecipes.deletedSuccess });
      await fetchRecipes();
    } catch {
      setFeedback({ type: "error", message: dict.adminRecipes.deleteFailed });
    } finally {
      actionLockRef.current.delete(recipeId);
      setBusyId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(data.totalFiltered / (data.limit || 24)));

  return (
    <div className="mx-auto min-h-dvh w-full max-w-5xl space-y-5 bg-background px-4 py-6 shadow-[0_0_40px_rgba(25,29,26,0.06)]">
      <AdminNavTabs
        adminEmail={adminEmail}
        title={dict.adminRecipes.title}
        subtitle={dict.adminRecipes.subtitle}
      />

      {/* KPI Summary Pills */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setStatusFilter("candidate");
            setPage(1);
          }}
          className={cn(
            "rounded-2xl border p-3 text-left transition-colors cursor-pointer",
            statusFilter === "candidate"
              ? "border-amber-500/50 bg-amber-500/10"
              : "border-border bg-card hover:bg-secondary/50"
          )}
        >
          <p className="text-[11px] font-medium text-muted-foreground">
            {dict.adminRecipes.kpiCandidates}
          </p>
          <p className="mt-0.5 font-mono text-xl font-bold text-amber-700 dark:text-amber-300">
            {data.counts.candidates}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("approved");
            setPage(1);
          }}
          className={cn(
            "rounded-2xl border p-3 text-left transition-colors cursor-pointer",
            statusFilter === "approved"
              ? "border-emerald-500/50 bg-emerald-500/10"
              : "border-border bg-card hover:bg-secondary/50"
          )}
        >
          <p className="text-[11px] font-medium text-muted-foreground">
            {dict.adminRecipes.kpiApproved}
          </p>
          <p className="mt-0.5 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-300">
            {data.counts.approved}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("archived");
            setPage(1);
          }}
          className={cn(
            "rounded-2xl border p-3 text-left transition-colors cursor-pointer",
            statusFilter === "archived"
              ? "border-border bg-secondary"
              : "border-border bg-card hover:bg-secondary/50"
          )}
        >
          <p className="text-[11px] font-medium text-muted-foreground">
            {dict.adminRecipes.kpiArchived}
          </p>
          <p className="mt-0.5 font-mono text-xl font-bold text-muted-foreground">
            {data.counts.archived}
          </p>
        </button>
      </div>

      {/* Filters & Actions */}
      <Card>
        <CardContent className="space-y-3 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab);
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    statusFilter === tab
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  {dict.adminRecipes.statusTabs[tab]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={() => fetchRecipes()}
                className="h-9 text-xs"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
                />
              </Button>
              <Button
                id="admin-recipes-new-button"
                type="button"
                size="sm"
                onClick={() => setEditingRecipe(null)}
                className="h-9 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{dict.adminRecipes.newRecipeCta}</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={dict.adminRecipes.searchPlaceholder}
                className="h-9 pl-8 text-xs"
              />
            </div>

            <select
              value={modeFilter}
              onChange={(e) => {
                setModeFilter(e.target.value as PlanMode | "");
                setPage(1);
              }}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
            >
              <option value="">{dict.adminRecipes.allModes}</option>
              {PLAN_MODES.map((m) => (
                <option key={m} value={m}>
                  {dict.modes[m].label}
                </option>
              ))}
            </select>

            <select
              value={slotFilter}
              onChange={(e) => {
                setSlotFilter(e.target.value as MealType | "");
                setPage(1);
              }}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
            >
              <option value="">{dict.adminRecipes.allSlots}</option>
              {ALL_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {dict.mealTypes[s]}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value as RecipeSource | "");
                  setPage(1);
                }}
                className="h-9 rounded-xl border border-input bg-background px-2 text-xs"
              >
                <option value="">{dict.adminRecipes.allSources}</option>
                <option value="seed">{dict.adminRecipes.sources.seed}</option>
                <option value="ai_promoted">
                  {dict.adminRecipes.sources.ai_promoted}
                </option>
                <option value="admin">{dict.adminRecipes.sources.admin}</option>
              </select>

              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as AdminRecipesSort);
                  setPage(1);
                }}
                className="h-9 rounded-xl border border-input bg-background px-2 text-xs"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {dict.adminRecipes.sorts[opt]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "rounded-2xl border px-3.5 py-2.5 text-xs font-medium",
            feedback.type === "error"
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-primary/30 bg-accent/60 text-accent-foreground"
          )}
        >
          {feedback.message}
        </div>
      )}

      {/* Recipe List */}
      {data.recipes.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            {dict.adminRecipes.emptyList}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.recipes.map((recipe) => {
            const isBusy = busyId === recipe.id;
            const isConfirmingDelete = confirmDeleteId === recipe.id;
            return (
              <Card key={recipe.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            recipe.status === "approved"
                              ? "accent"
                              : recipe.status === "candidate"
                                ? "outline"
                                : "secondary"
                          }
                          className={cn(
                            recipe.status === "candidate" &&
                              "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                          )}
                        >
                          {dict.adminRecipes.statusTabs[recipe.status]}
                        </Badge>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {dict.adminRecipes.sources[recipe.source]}
                        </Badge>
                        {recipe.prep_time_min && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {recipe.prep_time_min} {dict.adminRecipes.minSuffix}
                          </span>
                        )}
                        {recipe.cook_method && (
                          <span className="text-[11px] text-muted-foreground">
                            · {dict.adminRecipes.cookMethods[recipe.cook_method]}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-foreground">
                        {recipe.title_pl || (
                          <span className="italic text-muted-foreground">
                            {dict.adminRecipes.missingPlTitle}
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {recipe.title_ua || (
                          <span className="italic">
                            {dict.adminRecipes.missingUaTitle}
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Telemetry */}
                    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary/60 px-2.5 py-1.5 font-mono text-[11px] text-foreground">
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                        <ThumbsUp className="h-3 w-3" />
                        {recipe.likes_count}
                      </span>
                      <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                        <ThumbsDown className="h-3 w-3" />
                        {recipe.dislikes_count}
                      </span>
                      <span title="Repeats">↻ {recipe.repeat_count}</span>
                      <span title="Swap outs">⇄ {recipe.swap_out_count}</span>
                      <span className="font-semibold text-primary">
                        {dict.adminRecipes.scoreLabel}:{" "}
                        {Number(recipe.quality_score).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1">
                    {recipe.slot_types.map((slot) => (
                      <Badge key={slot} variant="secondary" className="text-[10px]">
                        {dict.mealTypes[slot]}
                      </Badge>
                    ))}
                    {recipe.mode_tags.map((mode) => (
                      <Badge key={mode} variant="outline" className="text-[10px]">
                        {dict.modes[mode].label}
                      </Badge>
                    ))}
                    {recipe.allergen_flags.map((flag) => (
                      <Badge
                        key={flag}
                        variant="outline"
                        className="border-destructive/30 bg-destructive/5 text-[10px] text-destructive"
                      >
                        {flag}
                      </Badge>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setEditingRecipe(recipe)}
                      className="h-8 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{dict.adminRecipes.editCta}</span>
                    </Button>

                    {recipe.status !== "approved" && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleQuickStatus(recipe, "approved")}
                        className="h-8 text-xs"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>{dict.adminRecipes.approveCta}</span>
                      </Button>
                    )}

                    {recipe.status !== "archived" && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleQuickStatus(recipe, "archived")}
                        className="h-8 text-xs"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>{dict.adminRecipes.archiveCta}</span>
                      </Button>
                    )}

                    {isConfirmingDelete ? (
                      <>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleDelete(recipe.id)}
                          className="h-8 text-xs"
                        >
                          {dict.adminRecipes.confirmDeleteCta}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 text-xs"
                        >
                          {dict.adminRecipes.cancelCta}
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(recipe.id)}
                        className="ml-auto h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{dict.adminRecipes.deleteCta}</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || isLoading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{dict.adminRecipes.prevPage}</span>
          </Button>
          <span className="font-mono text-xs text-muted-foreground">
            {page} {dict.adminRecipes.pageOf} {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages || isLoading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <span>{dict.adminRecipes.nextPage}</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Editor Modal */}
      {editingRecipe !== undefined && (
        <RecipeEditorModal
          recipe={editingRecipe}
          onClose={() => setEditingRecipe(undefined)}
          onSaved={async () => {
            setEditingRecipe(undefined);
            setFeedback({
              type: "success",
              message: dict.adminRecipes.savedSuccess,
            });
            await fetchRecipes();
          }}
        />
      )}
    </div>
  );
}
