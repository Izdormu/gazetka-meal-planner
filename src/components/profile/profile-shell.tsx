"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ExternalLink,
  Globe,
  LogIn,
  LogOut,
  MessageSquareHeart,
  Minus,
  Plus,
  ShieldCheck,
  Store,
  UserRound,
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
import { Separator } from "@/components/ui/separator";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useLocale } from "@/components/i18n/locale-provider";
import { QuotaBadge } from "@/components/quota/quota-badge";
import { normalizePlanMode, PLAN_MODES } from "@/lib/modes";
import {
  clampHouseholdSize,
  MAX_EXCLUSIONS_COUNT,
  MAX_HOUSEHOLD_SIZE,
  MAX_PLAN_BUDGET_PLN,
  MIN_PROFILE_BUDGET_PLN,
  sanitizeExclusionTerm,
} from "@/lib/plan-validation";
import { UserProfileFormSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { PlanMode, StoreSlug, UserProfileRow } from "@/types/database";
import type { UserAiQuota } from "@/types/quota";

const STORES: StoreSlug[] = ["biedronka", "lidl"];
const DEFAULT_FEEDBACK_URL =
  "https://github.com/Izdormu/gazetka-meal-planner/issues/new";

function resolveFeedbackUrl(): string {
  const raw = process.env.NEXT_PUBLIC_FEEDBACK_URL?.trim();
  if (!raw) return DEFAULT_FEEDBACK_URL;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:"
    ) {
      return parsed.toString();
    }
  } catch {
    // Ignore malformed feedback URL env vars.
  }
  return DEFAULT_FEEDBACK_URL;
}

const FEEDBACK_URL = resolveFeedbackUrl();

interface ProfileShellProps {
  userId: string | null;
  userEmail: string | null;
  isAdmin?: boolean;
  initialProfile: UserProfileRow | null;
  initialQuota?: UserAiQuota | null;
}

export function ProfileShell({
  userId,
  userEmail,
  isAdmin = false,
  initialProfile,
  initialQuota = null,
}: ProfileShellProps) {
  const router = useRouter();
  const { locale, dict } = useLocale();
  const [preferredStores, setPreferredStores] = useState<StoreSlug[]>(
    initialProfile?.preferred_stores?.length
      ? initialProfile.preferred_stores
      : ["biedronka", "lidl"]
  );
  const [defaultMode, setDefaultMode] = useState<PlanMode>(
    normalizePlanMode(initialProfile?.default_mode)
  );
  const [householdSize, setHouseholdSize] = useState<number>(() =>
    clampHouseholdSize(initialProfile?.household_size)
  );
  const [weeklyBudget, setWeeklyBudget] = useState<string>(
    initialProfile?.weekly_budget_pln
      ? String(initialProfile.weekly_budget_pln)
      : ""
  );
  const [excludedIngredients, setExcludedIngredients] = useState<string[]>(
    initialProfile?.excluded_ingredients ?? []
  );
  const [newExclusion, setNewExclusion] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function toggleStore(store: StoreSlug) {
    setPreferredStores((prev) => {
      if (prev.includes(store)) {
        // Keep at least one store selected
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== store);
      }
      return [...prev, store];
    });
    setStatusMessage(null);
    setErrorMessage(null);
  }

  function addExclusion() {
    const result = sanitizeExclusionTerm(newExclusion);
    if (!result.ok) {
      if (result.reason === "empty") return;
      setErrorMessage(
        result.reason === "too_short"
          ? dict.generator.exclusionTooShort
          : result.reason === "too_long"
            ? dict.generator.exclusionTooLong
            : dict.generator.exclusionInvalidChars
      );
      return;
    }

    if (excludedIngredients.includes(result.value)) {
      setNewExclusion("");
      setErrorMessage(null);
      return;
    }

    if (excludedIngredients.length >= MAX_EXCLUSIONS_COUNT) {
      setErrorMessage(dict.generator.exclusionLimitReached);
      return;
    }

    setExcludedIngredients((prev) => [...prev, result.value]);
    setNewExclusion("");
    setStatusMessage(null);
    setErrorMessage(null);
  }

  function removeExclusion(item: string) {
    setExcludedIngredients((prev) => prev.filter((x) => x !== item));
    setStatusMessage(null);
    setErrorMessage(null);
  }

  async function handleSave() {
    setStatusMessage(null);
    setErrorMessage(null);

    const trimmedBudget = weeklyBudget.trim();
    const parsedBudget =
      trimmedBudget === "" ? null : Number(trimmedBudget.replace(",", "."));

    if (
      parsedBudget !== null &&
      (!Number.isFinite(parsedBudget) ||
        parsedBudget < MIN_PROFILE_BUDGET_PLN ||
        parsedBudget > MAX_PLAN_BUDGET_PLN)
    ) {
      setErrorMessage(dict.profile.invalidBudgetError);
      return;
    }

    const normalizedExclusions = excludedIngredients
      .map((item) => sanitizeExclusionTerm(item))
      .filter((r): r is { ok: true; value: string } => r.ok)
      .map((r) => r.value);

    const validated = UserProfileFormSchema.safeParse({
      preferred_stores: preferredStores,
      default_mode: defaultMode,
      excluded_ingredients: Array.from(new Set(normalizedExclusions)),
      household_size: clampHouseholdSize(householdSize),
      weekly_budget_pln: parsedBudget,
      language: locale,
    });

    if (!validated.success) {
      const fields = validated.error.flatten().fieldErrors;
      if (fields.weekly_budget_pln) {
        setErrorMessage(dict.profile.invalidBudgetError);
      } else if (fields.excluded_ingredients) {
        setErrorMessage(dict.profile.invalidExclusionError);
      } else {
        setErrorMessage(dict.profile.saveFailedError);
      }
      return;
    }

    setIsSaving(true);
    if (userId) {
      const supabase = createClient();
      if (supabase) {
        const { error } = await supabase.from("user_profiles").upsert({
          user_id: userId,
          preferred_stores: validated.data.preferred_stores,
          default_mode: validated.data.default_mode,
          excluded_ingredients: validated.data.excluded_ingredients,
          household_size: validated.data.household_size,
          weekly_budget_pln: validated.data.weekly_budget_pln,
          language: locale,
        });

        setIsSaving(false);
        if (error) {
          setErrorMessage(dict.profile.saveFailedError);
          return;
        }
        setExcludedIngredients(validated.data.excluded_ingredients);
        setStatusMessage(dict.profile.savedSuccess);
        router.refresh();
        return;
      }
    }

    setIsSaving(false);
    setStatusMessage(dict.profile.savedLocallyHint);
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.refresh();
    setIsSigningOut(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {dict.profile.title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {dict.profile.subtitle}
        </p>
      </section>

      {/* Account section */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
              <UserRound className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <CardTitle>
                {userEmail ? dict.profile.signedInAs : dict.profile.guestTitle}
              </CardTitle>
              <CardDescription className="truncate">
                {userEmail ?? dict.profile.guestDescription}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {userEmail ? (
            <Button
              id="profile-signout-button"
              type="button"
              variant="outline"
              className="w-full"
              disabled={isSigningOut}
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4" />
              <span>
                {isSigningOut
                  ? dict.profile.signingOut
                  : dict.profile.signOutCta}
              </span>
            </Button>
          ) : (
            <Link
              id="profile-signin-link"
              href="/login"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#155738]"
            >
              <LogIn className="h-4 w-4" />
              <span>{dict.profile.signInCta}</span>
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Rolling 24h AI quota card */}
      {userId && initialQuota && (
        <QuotaBadge quota={initialQuota} variant="card" />
      )}

      {/* Admin-only navigation entry */}
      {isAdmin && (
        <Card className="border-primary/30 bg-accent/40">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <CardTitle>{dict.profile.adminSectionTitle}</CardTitle>
                <CardDescription>
                  {dict.profile.adminSectionDescription}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Link
              id="profile-admin-flyers-link"
              href="/admin/flyers"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#155738]"
            >
              <span>{dict.profile.adminFlyersCta}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Store & mode preferences */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Store className="h-4 w-4 text-primary" />
            <span>{dict.profile.storesTitle}</span>
          </CardTitle>
          <CardDescription>{dict.profile.storesHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-2.5">
            {STORES.map((store) => {
              const active = preferredStores.includes(store);
              return (
                <button
                  key={store}
                  id={`profile-store-${store}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleStore(store)}
                  className={cn(
                    "flex h-12 items-center justify-between rounded-xl border px-3.5 text-sm font-semibold transition-all cursor-pointer",
                    active
                      ? "border-primary bg-accent/60 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary/50"
                  )}
                >
                  <span>{dict.stores[store]}</span>
                  {active && <Check className="h-4 w-4 text-primary" />}
                </button>
              );
            })}
          </div>

          <Separator />

          {/* Default Universal Mode */}
          <div className="space-y-2.5">
            <Label>{dict.profile.defaultModeTitle}</Label>
            <div className="flex flex-wrap gap-2">
              {PLAN_MODES.map((mode) => {
                const active = defaultMode === mode;
                return (
                  <button
                    key={mode}
                    id={`profile-mode-${mode}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setDefaultMode(mode);
                      setStatusMessage(null);
                    }}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary"
                    )}
                  >
                    {dict.modes[mode].label}
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Household size & weekly budget */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>{dict.profile.householdTitle}</Label>
              <div className="flex h-11 items-center justify-between rounded-xl border border-input bg-card px-2">
                <button
                  id="household-decrease"
                  type="button"
                  disabled={householdSize <= 1}
                  aria-label={dict.profile.decreaseHouseholdAria}
                  onClick={() =>
                    setHouseholdSize((prev) => Math.max(1, prev - 1))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground hover:bg-secondary cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {householdSize} {dict.profile.householdUnit}
                </span>
                <button
                  id="household-increase"
                  type="button"
                  disabled={householdSize >= MAX_HOUSEHOLD_SIZE}
                  aria-label={dict.profile.increaseHouseholdAria}
                  onClick={() =>
                    setHouseholdSize((prev) =>
                      Math.min(MAX_HOUSEHOLD_SIZE, prev + 1)
                    )
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground hover:bg-secondary cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="weekly-budget-input">
                {dict.profile.budgetTitle}
              </Label>
              <Input
                id="weekly-budget-input"
                type="number"
                min={MIN_PROFILE_BUDGET_PLN}
                max={MAX_PLAN_BUDGET_PLN}
                step="10"
                inputMode="decimal"
                placeholder={dict.profile.budgetPlaceholder}
                value={weeklyBudget}
                onChange={(e) => {
                  setWeeklyBudget(e.target.value);
                  setStatusMessage(null);
                  setErrorMessage(null);
                }}
              />
            </div>
          </div>

          <Separator />

          {/* Excluded ingredients */}
          <div className="space-y-2.5">
            <div className="space-y-1">
              <Label htmlFor="excluded-ingredient-input">
                {dict.profile.excludedTitle}
              </Label>
              <p className="text-xs text-muted-foreground">
                {dict.profile.excludedHint}
              </p>
            </div>

            <div className="flex gap-2">
              <Input
                id="excluded-ingredient-input"
                value={newExclusion}
                maxLength={40}
                onChange={(e) => {
                  setNewExclusion(e.target.value);
                  setErrorMessage(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addExclusion();
                  }
                }}
                placeholder={dict.profile.excludedPlaceholder}
              />
              <Button
                id="add-exclusion-button"
                type="button"
                variant="secondary"
                size="icon"
                onClick={addExclusion}
                aria-label={dict.profile.addExclusionAria}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {excludedIngredients.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  {dict.profile.excludedEmpty}
                </span>
              ) : (
                excludedIngredients.map((item) => (
                  <Badge key={item} variant="secondary" className="gap-1 py-1">
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => removeExclusion(item)}
                      className="rounded-full p-0.5 hover:bg-border cursor-pointer"
                      aria-label={item}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))
              )}
            </div>
          </div>

          <Button
            id="save-preferences-button"
            type="button"
            className="w-full"
            disabled={isSaving}
            onClick={handleSave}
          >
            {dict.profile.savePreferencesCta}
          </Button>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed text-destructive"
            >
              {errorMessage}
            </p>
          )}

          {statusMessage && (
            <p
              role="status"
              className="rounded-xl bg-accent px-3.5 py-2.5 text-xs leading-relaxed text-accent-foreground"
            >
              {statusMessage}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Language selector (PL / UA) */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
                <Globe className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {dict.profile.languageTitle}
                </p>
                <p className="text-xs text-muted-foreground">
                  {locale === "ua"
                    ? dict.profile.languageUkrainian
                    : dict.profile.languagePolish}
                </p>
              </div>
            </div>
            <LanguageSwitcher />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {dict.profile.languageSwitchHint}
          </p>
        </CardContent>
      </Card>

      {/* Beta feedback / bug report link */}
      <Card>
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
              <MessageSquareHeart className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                {dict.profile.feedbackTitle}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {dict.profile.feedbackDescription}
              </p>
            </div>
          </div>
          <a
            id="profile-feedback-link"
            href={FEEDBACK_URL}
            target={FEEDBACK_URL.startsWith("mailto:") ? undefined : "_blank"}
            rel={
              FEEDBACK_URL.startsWith("mailto:")
                ? undefined
                : "noopener noreferrer"
            }
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-secondary px-3 text-xs font-semibold text-foreground transition-colors hover:bg-border/70"
          >
            <span>{dict.profile.feedbackCta}</span>
            {!FEEDBACK_URL.startsWith("mailto:") && (
              <ExternalLink className="h-3.5 w-3.5 opacity-75" />
            )}
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
