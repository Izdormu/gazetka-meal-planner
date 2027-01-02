import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizePlanMode } from "@/lib/modes";
import { STORE_STAPLES_BY_ID } from "@/lib/store-staples";
import type {
  CookMethod,
  Database,
  MealRow,
  MealType,
  PlanMode,
  RecipeIngredient,
  RecipeStep,
} from "@/types/database";
import {
  inferAllergenFlags,
  inferIngredientKey,
  inferIngredientRole,
  normalizePolishText,
} from "./ingredient-keys";

const PANTRY_EXCLUDE_TOKENS = new Set([
  "salt",
  "pepper",
  "oil",
  "water",
  "olive_oil",
  "sol",
  "pieprz",
  "olej",
  "oliwa",
  "woda",
]);

const CYRILLIC_CHAR_MAP: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "h",
  ґ: "g",
  д: "d",
  е: "e",
  є: "ye",
  ж: "zh",
  з: "z",
  и: "y",
  і: "i",
  ї: "yi",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ь: "",
  ю: "yu",
  я: "ya",
  ы: "y",
  э: "e",
  ё: "yo",
  ъ: "",
};

/**
 * Detects whether a generated meal's title/steps are written in Ukrainian (Cyrillic) or Polish.
 */
export function detectMealLanguage(
  title: string,
  steps: readonly RecipeStep[]
): "pl" | "ua" {
  const sample = `${title} ${steps.map((s) => s.instruction).join(" ")}`;
  return /[\u0400-\u04FF]/.test(sample) ? "ua" : "pl";
}

/**
 * Deterministic deduplication hash from meal slot type and sorted non-pantry
 * ingredient keys (or normalized names when keys are unavailable).
 */
export function buildRecipeFingerprint(
  slotType: MealType,
  ingredientKeysOrNames: readonly string[]
): string {
  const uniqueTokens = new Set<string>();

  for (const raw of ingredientKeysOrNames) {
    const cleaned = normalizePolishText(raw).replace(/\s+/g, "_");
    if (!cleaned || PANTRY_EXCLUDE_TOKENS.has(cleaned)) {
      continue;
    }
    uniqueTokens.add(cleaned);
  }

  const sorted = Array.from(uniqueTokens).sort();
  const payload = `${slotType}:${sorted.join("|")}`;
  return createHash("sha256").update(payload).digest("hex").slice(0, 32);
}

/**
 * Generates a readable, unique URL slug by transliterating Polish diacritics
 * and Ukrainian Cyrillic characters to ASCII kebab-case + fingerprint suffix.
 */
export function buildRecipeSlug(title: string, fingerprint: string): string {
  const lower = title.toLowerCase().replaceAll("ł", "l");
  let transliterated = "";
  for (const ch of lower) {
    if (ch in CYRILLIC_CHAR_MAP) {
      transliterated += CYRILLIC_CHAR_MAP[ch];
    } else {
      transliterated += ch;
    }
  }

  const base = transliterated
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");

  const suffix = fingerprint.slice(0, 8).toLowerCase() || "recipe";
  return `${base || "recipe"}-${suffix}`;
}

/**
 * Infers primary cooking method from plan mode and localized title/steps text.
 */
export function inferCookMethod(
  mode: PlanMode,
  title: string,
  steps: readonly RecipeStep[]
): CookMethod {
  if (mode === "airfryer_15m") {
    return "airfryer";
  }

  const text = `${title} ${steps.map((s) => s.instruction).join(" ")}`.toLowerCase();

  if (/(air\s*fryer|frytkownic|аерогрил)/.test(text)) {
    return "airfryer";
  }
  if (/(piekarnik|zapiek|piecz\s+w|духовк|запік)/.test(text)) {
    return "oven";
  }
  if (/(garnek|garnk|gotuj|zagotuj|zupa|каструл|варит|суп|зваріть|повари)/.test(text)) {
    return "pot";
  }
  if (/(patelni|usmaz|podsma|smaz|сковорід|пательн|обсмаж|посмаж)/.test(text)) {
    return "pan";
  }
  if (/(wymieszaj|bez gotowania|kanapk|jogurt|miska|sałatk|змішай|салат|бутерброд|тост)/.test(text)) {
    return "no_cook";
  }
  return "pan";
}

function clampPrepTime(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < 1) return 1;
  if (rounded > 240) return 240;
  return rounded;
}

function normalizeIngredientKeyFallback(rawName: string): string {
  const normalized = normalizePolishText(rawName)
    .replace(/\s+/g, "_")
    .replace(/-+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return normalized || "ingredient";
}

function unionStrings<T extends string>(
  existing: readonly T[],
  addition: T
): T[] {
  if (existing.includes(addition)) return [...existing];
  return [...existing, addition];
}

export type CandidatePlanContext = {
  userId: string;
  mode: string;
  householdSize: number;
};

/**
 * Lazily ensures a candidate recipe row exists for the given meal, links
 * `meals.recipe_id`, and returns `{ recipeId, created }`.
 *
 * Rules:
 * - Scales ingredient amounts down to 1 portion (divided by householdSize, min 1g).
 * - Preserves existing `approved` recipes untouched (never mutates title/steps).
 * - For existing `candidate` recipes, only backfills missing language title/steps
 *   and unions `slot_types` / `mode_tags`.
 */
export async function ensureCandidateRecipeForMeal(
  supabaseAdmin: SupabaseClient<Database>,
  meal: MealRow,
  planContext: CandidatePlanContext,
  dealNamesById: ReadonlyMap<string, string>
): Promise<{ recipeId: string; created: boolean }> {
  if (meal.recipe_id) {
    return { recipeId: meal.recipe_id, created: false };
  }

  const normalizedMode = normalizePlanMode(planContext.mode);
  const safeHouseholdSize =
    Number.isFinite(planContext.householdSize) && planContext.householdSize >= 1
      ? Math.floor(planContext.householdSize)
      : 1;

  const ingredients: RecipeIngredient[] = [];
  const allergenSourceNames: string[] = [];
  const fingerprintTokens: string[] = [];

  for (const used of meal.ingredients_used) {
    const dealName = used.deal_id ? dealNamesById.get(used.deal_id) : undefined;
    const stapleName = used.staple_id
      ? STORE_STAPLES_BY_ID.get(used.staple_id)?.name
      : undefined;
    const referenceName = dealName ?? stapleName ?? used.name;

    const isPantry = Boolean(used.pantry_staple);
    const inferredKey = isPantry
      ? used.pantry_staple!
      : (inferIngredientKey(referenceName) ??
        inferIngredientKey(used.name) ??
        normalizeIngredientKeyFallback(referenceName));

    const scaledAmountG = Math.max(
      1,
      Math.round((Number(used.amount_g) || 1) / safeHouseholdSize)
    );

    ingredients.push({
      ingredient_key: inferredKey,
      name_sample: referenceName.slice(0, 120),
      amount_g: scaledAmountG,
      role: inferIngredientRole(inferredKey, referenceName, isPantry),
    });

    if (!isPantry) {
      allergenSourceNames.push(referenceName);
      fingerprintTokens.push(inferredKey);
    }
  }

  const fingerprint = buildRecipeFingerprint(
    meal.meal_type,
    fingerprintTokens.length > 0 ? fingerprintTokens : [meal.title]
  );

  const lang = detectMealLanguage(meal.title, meal.recipe_steps);
  const allergenFlags = inferAllergenFlags(allergenSourceNames);
  const cookMethod = inferCookMethod(normalizedMode, meal.title, meal.recipe_steps);
  const prepTimeMin = clampPrepTime(meal.prep_time_min);

  const existingRes = await supabaseAdmin
    .from("recipes")
    .select(
      "id, status, title_pl, title_ua, steps_pl, steps_ua, slot_types, mode_tags"
    )
    .eq("fingerprint", fingerprint)
    .maybeSingle();

  if (existingRes.error) {
    throw new Error(
      `Failed to look up recipe candidate by fingerprint: ${existingRes.error.message}`
    );
  }

  let recipeId: string;
  let created = false;

  if (existingRes.data) {
    recipeId = existingRes.data.id;

    // Never overwrite approved recipes' titles or steps; only backfill candidates.
    if (existingRes.data.status === "candidate") {
      const nextSlots = unionStrings(existingRes.data.slot_types, meal.meal_type);
      const nextModes = unionStrings(existingRes.data.mode_tags, normalizedMode);
      const patch: Database["public"]["Tables"]["recipes"]["Update"] = {};

      if (nextSlots.length !== existingRes.data.slot_types.length) {
        patch.slot_types = nextSlots;
      }
      if (nextModes.length !== existingRes.data.mode_tags.length) {
        patch.mode_tags = nextModes;
      }
      if (lang === "pl" && !existingRes.data.title_pl) {
        patch.title_pl = meal.title.trim();
        patch.steps_pl = meal.recipe_steps;
      } else if (lang === "ua" && !existingRes.data.title_ua) {
        patch.title_ua = meal.title.trim();
        patch.steps_ua = meal.recipe_steps;
      }

      if (Object.keys(patch).length > 0) {
        await supabaseAdmin.from("recipes").update(patch).eq("id", recipeId);
      }
    }
  } else {
    const slug = buildRecipeSlug(meal.title, fingerprint);
    const insertPayload: Database["public"]["Tables"]["recipes"]["Insert"] = {
      slug,
      status: "candidate",
      source: "ai_promoted",
      title_pl: lang === "pl" ? meal.title.trim() : null,
      title_ua: lang === "ua" ? meal.title.trim() : null,
      steps_pl: lang === "pl" ? meal.recipe_steps : [],
      steps_ua: lang === "ua" ? meal.recipe_steps : [],
      slot_types: [meal.meal_type],
      mode_tags: [normalizedMode],
      prep_time_min: prepTimeMin,
      cook_method: cookMethod,
      allergen_flags: allergenFlags,
      ingredients,
      fingerprint,
      created_by_user_id: planContext.userId,
    };

    const insertRes = await supabaseAdmin
      .from("recipes")
      .insert(insertPayload)
      .select("id")
      .single();

    if (insertRes.error) {
      // Handle concurrent insert on unique fingerprint/slug cleanly.
      if (insertRes.error.code === "23505") {
        const retryRes = await supabaseAdmin
          .from("recipes")
          .select("id")
          .eq("fingerprint", fingerprint)
          .single();
        if (retryRes.error || !retryRes.data) {
          throw new Error(
            `Failed to resolve conflicting recipe candidate: ${retryRes.error?.message ?? "not found"}`
          );
        }
        recipeId = retryRes.data.id;
      } else {
        throw new Error(
          `Failed to insert recipe candidate: ${insertRes.error.message}`
        );
      }
    } else {
      recipeId = insertRes.data.id;
      created = true;
    }
  }

  const linkRes = await supabaseAdmin
    .from("meals")
    .update({ recipe_id: recipeId })
    .eq("id", meal.id);

  if (linkRes.error) {
    throw new Error(
      `Failed to link meal ${meal.id} to recipe ${recipeId}: ${linkRes.error.message}`
    );
  }

  return { recipeId, created };
}
