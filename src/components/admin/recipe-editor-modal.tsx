"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Loader2, Plus, Trash2, X } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PLAN_MODES } from "@/lib/modes";
import { CANONICAL_INGREDIENT_KEYS } from "@/lib/recipes/ingredient-keys";
import { cn } from "@/lib/utils";
import type {
  CookMethod,
  MealType,
  PlanMode,
  RecipeIngredient,
  RecipeIngredientRole,
  RecipeRow,
  RecipeStatus,
} from "@/types/database";

const ALL_SLOTS: readonly MealType[] = ["breakfast", "lunch", "dinner", "snack"];
const ALL_COOK_METHODS: readonly CookMethod[] = [
  "pan",
  "oven",
  "airfryer",
  "pot",
  "no_cook",
];
const ALL_ROLES: readonly RecipeIngredientRole[] = [
  "main",
  "carb",
  "veg",
  "pantry",
];

function stepsToText(steps: { instruction: string }[] | undefined): string {
  return (steps ?? []).map((s) => s.instruction).join("\n");
}

function textToSteps(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((instruction, idx) => ({
      step_number: idx + 1,
      instruction,
    }));
}

interface RecipeEditorModalProps {
  recipe: RecipeRow | null;
  onClose: () => void;
  onSaved: (saved: RecipeRow, isNew: boolean) => void;
}

export function RecipeEditorModal({
  recipe,
  onClose,
  onSaved,
}: RecipeEditorModalProps) {
  const { dict } = useLocale();
  const isNew = recipe === null;

  const [titlePl, setTitlePl] = useState(recipe?.title_pl ?? "");
  const [titleUa, setTitleUa] = useState(recipe?.title_ua ?? "");
  const [stepsPlText, setStepsPlText] = useState(stepsToText(recipe?.steps_pl));
  const [stepsUaText, setStepsUaText] = useState(stepsToText(recipe?.steps_ua));
  const [slotTypes, setSlotTypes] = useState<MealType[]>(
    recipe?.slot_types ?? ["lunch"]
  );
  const [modeTags, setModeTags] = useState<PlanMode[]>(recipe?.mode_tags ?? []);
  const [prepTimeMin, setPrepTimeMin] = useState<string>(
    recipe?.prep_time_min ? String(recipe.prep_time_min) : ""
  );
  const [cookMethod, setCookMethod] = useState<CookMethod | "">(
    recipe?.cook_method ?? "pan"
  );
  const [allergensText, setAllergensText] = useState(
    (recipe?.allergen_flags ?? []).join(", ")
  );
  const [status, setStatus] = useState<RecipeStatus>(
    recipe?.status ?? "candidate"
  );
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(
    recipe?.ingredients && recipe.ingredients.length > 0
      ? recipe.ingredients.map((item) => ({ ...item }))
      : [{ ingredient_key: "chicken_breast", name_sample: "", amount_g: 150, role: "main" }]
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  function toggleSlot(slot: MealType) {
    setSlotTypes((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
    );
  }

  function toggleMode(mode: PlanMode) {
    setModeTags((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]
    );
  }

  function updateIngredient(
    index: number,
    patch: Partial<RecipeIngredient>
  ) {
    setIngredients((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function addIngredient() {
    setIngredients((prev) => [
      ...prev,
      { ingredient_key: "", name_sample: "", amount_g: 100, role: "veg" },
    ]);
  }

  function removeIngredient(index: number) {
    setIngredients((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function submit(overrideStatus?: RecipeStatus) {
    if (submittingRef.current) return;
    setErrorMessage(null);

    const targetStatus = overrideStatus ?? status;
    const cleanIngredients = ingredients
      .map((item) => ({
        ingredient_key: item.ingredient_key.trim().toLowerCase(),
        ...(item.name_sample?.trim()
          ? { name_sample: item.name_sample.trim() }
          : {}),
        amount_g: Math.round(Number(item.amount_g) || 0),
        role: item.role,
        ...(item.optional ? { optional: true } : {}),
      }))
      .filter((item) => item.ingredient_key.length > 0 && item.amount_g > 0);

    const payload = {
      title_pl: titlePl.trim() || null,
      title_ua: titleUa.trim() || null,
      steps_pl: textToSteps(stepsPlText),
      steps_ua: textToSteps(stepsUaText),
      slot_types: slotTypes,
      mode_tags: modeTags,
      prep_time_min:
        prepTimeMin.trim() === "" ? null : Math.round(Number(prepTimeMin)),
      cook_method: cookMethod === "" ? null : cookMethod,
      allergen_flags: allergensText
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 0),
      ingredients: cleanIngredients,
      status: targetStatus,
    };

    if (
      targetStatus === "approved" &&
      (!payload.title_pl ||
        !payload.title_ua ||
        payload.steps_pl.length === 0 ||
        payload.steps_ua.length === 0 ||
        payload.slot_types.length === 0 ||
        payload.ingredients.length === 0)
    ) {
      setErrorMessage(dict.adminRecipes.approveFailed);
      return;
    }

    submittingRef.current = true;
    setIsSaving(true);
    try {
      const response = await fetch(
        isNew ? "/api/admin/recipes" : `/api/admin/recipes/${recipe.id}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = (await response.json().catch(() => null)) as {
        recipe?: RecipeRow;
        error?: string;
      } | null;

      if (!response.ok || !data?.recipe) {
        setErrorMessage(data?.error || dict.adminRecipes.saveFailed);
        return;
      }

      onSaved(data.recipe, isNew);
    } catch {
      setErrorMessage(dict.adminRecipes.saveFailed);
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? dict.adminRecipes.createTitle : dict.adminRecipes.editTitle}
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-base font-bold text-foreground">
            {isNew ? dict.adminRecipes.createTitle : dict.adminRecipes.editTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.adminRecipes.closeAria}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed text-destructive"
            >
              {errorMessage}
            </p>
          )}

          {/* Titles */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="recipe-title-pl">{dict.adminRecipes.titlePlLabel}</Label>
              <Input
                id="recipe-title-pl"
                value={titlePl}
                onChange={(e) => setTitlePl(e.target.value)}
                maxLength={160}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recipe-title-ua">{dict.adminRecipes.titleUaLabel}</Label>
              <Input
                id="recipe-title-ua"
                value={titleUa}
                onChange={(e) => setTitleUa(e.target.value)}
                maxLength={160}
              />
            </div>
          </div>

          {/* Steps */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="recipe-steps-pl">{dict.adminRecipes.stepsPlLabel}</Label>
              <textarea
                id="recipe-steps-pl"
                rows={4}
                value={stepsPlText}
                onChange={(e) => setStepsPlText(e.target.value)}
                placeholder={dict.adminRecipes.stepsHint}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recipe-steps-ua">{dict.adminRecipes.stepsUaLabel}</Label>
              <textarea
                id="recipe-steps-ua"
                rows={4}
                value={stepsUaText}
                onChange={(e) => setStepsUaText(e.target.value)}
                placeholder={dict.adminRecipes.stepsHint}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          {/* Meta row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="recipe-status">{dict.adminRecipes.statusLabel}</Label>
              <select
                id="recipe-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as RecipeStatus)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground"
              >
                <option value="candidate">{dict.adminRecipes.statusTabs.candidate}</option>
                <option value="approved">{dict.adminRecipes.statusTabs.approved}</option>
                <option value="archived">{dict.adminRecipes.statusTabs.archived}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recipe-prep-time">{dict.adminRecipes.prepTimeLabel}</Label>
              <Input
                id="recipe-prep-time"
                type="number"
                min={1}
                max={240}
                value={prepTimeMin}
                onChange={(e) => setPrepTimeMin(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recipe-cook-method">{dict.adminRecipes.cookMethodLabel}</Label>
              <select
                id="recipe-cook-method"
                value={cookMethod}
                onChange={(e) => setCookMethod(e.target.value as CookMethod | "")}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground"
              >
                <option value="">—</option>
                {ALL_COOK_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {dict.adminRecipes.cookMethods[method]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Slots */}
          <div className="space-y-1.5">
            <Label>{dict.adminRecipes.slotsLabel}</Label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_SLOTS.map((slot) => {
                const active = slotTypes.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSlot(slot)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary"
                    )}
                  >
                    {dict.mealTypes[slot]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modes */}
          <div className="space-y-1.5">
            <Label>{dict.adminRecipes.modesLabel}</Label>
            <div className="flex flex-wrap gap-1.5">
              {PLAN_MODES.map((mode) => {
                const active = modeTags.includes(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleMode(mode)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-accent text-accent-foreground"
                        : "border-border bg-card text-muted-foreground hover:bg-secondary"
                    )}
                  >
                    {dict.modes[mode].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Allergens */}
          <div className="space-y-1.5">
            <Label htmlFor="recipe-allergens">{dict.adminRecipes.allergensLabel}</Label>
            <Input
              id="recipe-allergens"
              value={allergensText}
              onChange={(e) => setAllergensText(e.target.value)}
              placeholder={dict.adminRecipes.allergensHint}
            />
          </div>

          {/* Structured Ingredients */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{dict.adminRecipes.ingredientsLabel}</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addIngredient}
                className="h-8 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{dict.adminRecipes.addIngredientCta}</span>
              </Button>
            </div>

            <datalist id="canonical-ingredient-keys">
              {CANONICAL_INGREDIENT_KEYS.map((key) => (
                <option key={key} value={key} />
              ))}
            </datalist>

            <div className="space-y-2">
              {ingredients.map((item, idx) => (
                <div
                  key={`ing-${idx}`}
                  className="grid grid-cols-12 items-center gap-1.5 rounded-xl border border-border bg-secondary/40 p-2"
                >
                  <Input
                    list="canonical-ingredient-keys"
                    aria-label={dict.adminRecipes.ingredientKeyLabel}
                    placeholder={dict.adminRecipes.ingredientKeyLabel}
                    value={item.ingredient_key}
                    onChange={(e) =>
                      updateIngredient(idx, { ingredient_key: e.target.value })
                    }
                    className="col-span-5 h-9 font-mono text-xs sm:col-span-3"
                  />
                  <Input
                    aria-label={dict.adminRecipes.ingredientNameLabel}
                    placeholder={dict.adminRecipes.ingredientNameLabel}
                    value={item.name_sample ?? ""}
                    onChange={(e) =>
                      updateIngredient(idx, { name_sample: e.target.value })
                    }
                    className="col-span-7 h-9 text-xs sm:col-span-3"
                  />
                  <Input
                    type="number"
                    min={1}
                    max={2000}
                    aria-label={dict.adminRecipes.ingredientAmountLabel}
                    value={item.amount_g}
                    onChange={(e) =>
                      updateIngredient(idx, {
                        amount_g: Number(e.target.value) || 0,
                      })
                    }
                    className="col-span-3 h-9 font-mono text-xs sm:col-span-2"
                  />
                  <select
                    aria-label={dict.adminRecipes.ingredientRoleLabel}
                    value={item.role}
                    onChange={(e) =>
                      updateIngredient(idx, {
                        role: e.target.value as RecipeIngredientRole,
                      })
                    }
                    className="col-span-4 h-9 rounded-lg border border-input bg-background px-2 text-xs sm:col-span-2"
                  >
                    {ALL_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {dict.adminRecipes.roles[role]}
                      </option>
                    ))}
                  </select>
                  <label className="col-span-3 flex items-center gap-1 text-[11px] text-muted-foreground sm:col-span-1">
                    <input
                      type="checkbox"
                      checked={Boolean(item.optional)}
                      onChange={(e) =>
                        updateIngredient(idx, { optional: e.target.checked })
                      }
                    />
                    <span className="truncate">Opt</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeIngredient(idx)}
                    aria-label={dict.adminRecipes.deleteCta}
                    className="col-span-2 flex h-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-secondary/35 px-5 py-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={onClose}
          >
            {dict.adminRecipes.cancelCta}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSaving}
            onClick={() => submit()}
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {isSaving ? dict.adminRecipes.savingCta : dict.adminRecipes.saveCta}
            </span>
          </Button>
          {status !== "approved" && (
            <Button
              type="button"
              size="sm"
              disabled={isSaving}
              onClick={() => submit("approved")}
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{dict.adminRecipes.approveCta}</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
