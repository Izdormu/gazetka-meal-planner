import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { filterDealsForPlan } from "../src/lib/flyers/deal-filters";
import { calculateWholePackageShopping } from "../src/lib/meal-plan-calculator";
import {
  CANONICAL_INGREDIENT_KEY_SET,
  LACTOSE_DAIRY_INGREDIENT_KEYS,
  MEAT_AND_FISH_INGREDIENT_KEYS,
} from "../src/lib/recipes/ingredient-keys";
import {
  isHybridMatcherEnabled,
  matchPlanFromRecipes,
  matchSwapFromRecipes,
  type MatcherDeal,
  type MatcherRecipe,
} from "../src/lib/recipes/matcher";
import {
  getAvailableStoreStaples,
  resolveStapleIngredientKey,
  STORE_STAPLES,
} from "../src/lib/store-staples";
import { createAdminClient } from "../src/lib/supabase/admin";
import type { PlanMode, PlanStoreChoice, StoreSlug } from "../src/types/database";

function loadEnvLocal() {
  if (!existsSync(".env.local")) return;
  for (const rawLine of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = rawLine.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

function makeRecipe(overrides: Partial<MatcherRecipe> & { id: string; slug: string }): MatcherRecipe {
  return {
    status: "approved",
    title_pl: `Danie ${overrides.slug}`,
    title_ua: `Страва ${overrides.slug}`,
    steps_pl: [{ step_number: 1, instruction: "Wymieszaj i podaj." }],
    steps_ua: [{ step_number: 1, instruction: "Перемішай і подавай." }],
    slot_types: ["lunch", "dinner"],
    mode_tags: ["budget", "student", "lactose_free"],
    prep_time_min: 20,
    cook_method: "pan",
    allergen_flags: [],
    ingredients: [
      { ingredient_key: "chicken_breast", name_sample: "Pierś z kurczaka", amount_g: 150, role: "main" },
      { ingredient_key: "rice", name_sample: "Ryż biały", amount_g: 80, role: "carb" },
      { ingredient_key: "salt", name_sample: "Sól", amount_g: 2, role: "pantry" },
      { ingredient_key: "oil", name_sample: "Olej", amount_g: 5, role: "pantry" },
    ],
    likes_count: 0,
    dislikes_count: 0,
    repeat_count: 0,
    swap_out_count: 0,
    quality_score: 0.65,
    ...overrides,
  };
}

function makeDeal(overrides: Partial<MatcherDeal> & { id: string; name: string; ingredient_key: string }): MatcherDeal {
  return {
    category: "Mięso",
    package_weight_g: 500,
    promo_price_pln: 12.99,
    regular_price_pln: 17.99,
    promo_condition: null,
    macros_per_100g: { kcal: 120, protein: 22, fat: 3, carbs: 0 },
    ...overrides,
  };
}

function runUnitAssertions() {
  console.log("=== Unit Assertions: Hybrid Recipe Matcher ===");

  // 1. Kill-switch env helper
  const prevFlag = process.env.HYBRID_RECIPE_MATCHER_ENABLED;
  delete process.env.HYBRID_RECIPE_MATCHER_ENABLED;
  assert.equal(isHybridMatcherEnabled(), true, "Default should be enabled");
  process.env.HYBRID_RECIPE_MATCHER_ENABLED = "false";
  assert.equal(isHybridMatcherEnabled(), false, "'false' should disable matcher");
  process.env.HYBRID_RECIPE_MATCHER_ENABLED = "FALSE";
  assert.equal(isHybridMatcherEnabled(), false, "Case-insensitive false should disable");
  process.env.HYBRID_RECIPE_MATCHER_ENABLED = "true";
  assert.equal(isHybridMatcherEnabled(), true, "'true' should enable matcher");
  if (prevFlag === undefined) {
    delete process.env.HYBRID_RECIPE_MATCHER_ENABLED;
  } else {
    process.env.HYBRID_RECIPE_MATCHER_ENABLED = prevFlag;
  }
  console.log("  [PASS] 1. isHybridMatcherEnabled() kill-switch");

  // 2. All 16 staples resolve valid canonical keys & UA/PL exclusion hardening
  assert.equal(STORE_STAPLES.length, 16, "Expected 16 store staples");
  for (const staple of STORE_STAPLES) {
    const key = resolveStapleIngredientKey(staple);
    assert.ok(key && CANONICAL_INGREDIENT_KEY_SET.has(key), `Staple ${staple.id} has invalid key: ${key}`);
  }
  const noDairyUa = getAvailableStoreStaples(["молоко"], "budget");
  assert.ok(!noDairyUa.some((s) => s.ingredient_key === "twarog" || s.ingredient_key === "natural_yogurt"), "UA 'молоко' must exclude dairy staples");
  const noEggsUa = getAvailableStoreStaples(["яйця"], "budget");
  assert.ok(!noEggsUa.some((s) => s.ingredient_key === "eggs"), "UA 'яйця' must exclude eggs staple");
  const noGlutenUa = getAvailableStoreStaples(["глютен"], "budget");
  assert.ok(!noGlutenUa.some((s) => s.ingredient_key === "pasta" || s.ingredient_key === "bread"), "UA 'глютен' must exclude gluten staples");
  console.log("  [PASS] 2. Staple canonical keys & PL/UA exclusion hardening");

  // 3. Seasonal duck boost
  const dealsBase: MatcherDeal[] = [
    makeDeal({ id: "00000000-0000-4000-8000-000000000001", name: "Pierś z kurczaka 500 g", ingredient_key: "chicken_breast", promo_price_pln: 11.99 }),
    makeDeal({ id: "00000000-0000-4000-8000-000000000002", name: "Kaczka z jabłkami 1 kg", ingredient_key: "duck", package_weight_g: 1000, promo_price_pln: 24.99 }),
    makeDeal({ id: "00000000-0000-4000-8000-000000000003", name: "Ryż biały 400 g", category: "Produkty sypkie", ingredient_key: "rice", package_weight_g: 400, promo_price_pln: 3.99, macros_per_100g: { kcal: 344, protein: 7, fat: 1, carbs: 79 } }),
  ];
  const chickenRecipe = makeRecipe({ id: "r-chicken", slug: "chicken-rice" });
  const duckRecipe = makeRecipe({
    id: "r-duck",
    slug: "duck-rice",
    ingredients: [
      { ingredient_key: "duck", name_sample: "Kaczka", amount_g: 180, role: "main" },
      { ingredient_key: "rice", name_sample: "Ryż biały", amount_g: 80, role: "carb" },
    ],
  });
  const duckMatch = matchPlanFromRecipes({
    recipes: [chickenRecipe, duckRecipe],
    deals: dealsBase,
    staples: [],
    includeStaples: false,
    daysCount: 1,
    householdSize: 1,
    mode: "budget",
    weeklyBudgetPln: 60,
    exclusions: [],
    language: "pl",
    seed: 42,
  });
  const firstLunch = duckMatch.matchedMeals.find((m) => m.meal_type === "lunch");
  assert.equal(firstLunch?.recipe_id, "r-duck", "Seasonal duck deal should boost duck recipe ahead of chicken");
  console.log("  [PASS] 3. Seasonal promo boost (duck)");

  // 4. Dislike hard-exclude & Like boost
  const dislikedMatch = matchPlanFromRecipes({
    recipes: [chickenRecipe, duckRecipe],
    deals: dealsBase,
    staples: [],
    includeStaples: false,
    daysCount: 1,
    householdSize: 1,
    mode: "budget",
    weeklyBudgetPln: 60,
    exclusions: [],
    language: "pl",
    userVotes: { "r-duck": -1, "r-chicken": 1 },
    seed: 42,
  });
  assert.ok(dislikedMatch.matchedMeals.every((m) => m.recipe_id !== "r-duck"), "Disliked recipe must NEVER be selected");
  assert.equal(dislikedMatch.matchedMeals.find((m) => m.meal_type === "lunch")?.recipe_id, "r-chicken", "Liked recipe should be selected");
  console.log("  [PASS] 4. Dislike hard-exclude & like boost");

  // 5. Diet & allergen exclusions (vege, lactose_free, custom gluten/nuts/UA)
  const mixedRecipes: MatcherRecipe[] = [
    chickenRecipe,
    makeRecipe({
      id: "r-dairy",
      slug: "dairy-bowl",
      mode_tags: ["vege", "budget"],
      allergen_flags: ["lactose"],
      ingredients: [
        { ingredient_key: "skyr", name_sample: "Skyr", amount_g: 150, role: "main" },
        { ingredient_key: "banana", name_sample: "Banan", amount_g: 120, role: "carb" },
      ],
    }),
    makeRecipe({
      id: "r-vegan-gf",
      slug: "tofu-rice",
      mode_tags: ["vege", "lactose_free", "budget"],
      allergen_flags: ["soy"],
      ingredients: [
        { ingredient_key: "tofu", name_sample: "Tofu", amount_g: 150, role: "main" },
        { ingredient_key: "rice", name_sample: "Ryż", amount_g: 80, role: "carb" },
      ],
    }),
  ];
  const dietDeals: MatcherDeal[] = [
    ...dealsBase,
    makeDeal({ id: "00000000-0000-4000-8000-000000000004", name: "Skyr naturalny 150 g", category: "Nabiał", ingredient_key: "skyr", package_weight_g: 150, promo_price_pln: 2.99 }),
    makeDeal({ id: "00000000-0000-4000-8000-000000000005", name: "Banany 1 kg", category: "Owoce", ingredient_key: "banana", package_weight_g: 1000, promo_price_pln: 5.99 }),
    makeDeal({ id: "00000000-0000-4000-8000-000000000006", name: "Tofu naturalne 180 g", category: "Produkty roślinne", ingredient_key: "tofu", package_weight_g: 180, promo_price_pln: 4.99 }),
  ];
  const vegeLf = matchPlanFromRecipes({
    recipes: mixedRecipes,
    deals: filterDealsForPlan(dietDeals, "vege", ["лактоза"]),
    staples: [],
    includeStaples: false,
    daysCount: 1,
    householdSize: 1,
    mode: "vege",
    weeklyBudgetPln: 60,
    exclusions: ["лактоза"],
    language: "ua",
    seed: 1,
  });
  assert.ok(vegeLf.matchedMeals.length > 0, "vege + UA lactose exclusion must match tofu-rice");
  assert.ok(vegeLf.matchedMeals.every((m) => m.recipe_id === "r-vegan-gf"), "vege + UA lactose exclusion must only allow tofu-rice");
  assert.equal(vegeLf.matchedMeals[0]?.title, "Страва tofu-rice", "Language UA must return Ukrainian title");
  console.log("  [PASS] 5. Diet, allergen & UA exclusion filtering");

  // 6. Zero Waste shared deal_id + household_size=4 scaling & per-1-portion macros
  const onePerson = matchPlanFromRecipes({
    recipes: [chickenRecipe],
    deals: dealsBase,
    staples: [],
    includeStaples: false,
    daysCount: 1,
    householdSize: 1,
    mode: "budget",
    weeklyBudgetPln: 100,
    exclusions: [],
    language: "pl",
    seed: 7,
  });
  const fourPeople = matchPlanFromRecipes({
    recipes: [chickenRecipe],
    deals: dealsBase,
    staples: [],
    includeStaples: false,
    daysCount: 1,
    householdSize: 4,
    mode: "budget",
    weeklyBudgetPln: 200,
    exclusions: [],
    language: "pl",
    seed: 7,
  });
  const lunch1 = onePerson.matchedMeals.find((m) => m.meal_type === "lunch")!;
  const lunch4 = fourPeople.matchedMeals.find((m) => m.meal_type === "lunch")!;
  const ch1 = lunch1.ingredients_used.find((i) => i.deal_id === dealsBase[0].id)!;
  const ch4 = lunch4.ingredients_used.find((i) => i.deal_id === dealsBase[0].id)!;
  assert.equal(ch4.amount_g, ch1.amount_g * 4, "household_size=4 must scale main ingredient 4x");
  assert.equal(lunch4.macros.kcal, lunch1.macros.kcal, "Macros must remain per 1 serving");
  const dealsMap = new Map(dealsBase.map((d) => [d.id, d]));
  const calc4 = calculateWholePackageShopping(fourPeople.matchedMeals, dealsMap);
  assert.equal(calc4.ok, true, "calculateWholePackageShopping must succeed for household_size=4");
  if (calc4.ok) {
    const chItem = calc4.shoppingItems.find((s) => s.deal_id === dealsBase[0].id)!;
    // lunch + dinner = 2 * (150 * 4) = 1200g -> ceil(1200 / 500) = 3 packages
    assert.equal(chItem.packages_count, 3, "Expected 3 packages of 500g chicken for 1200g total");
  }
  console.log("  [PASS] 6. Zero Waste sharing, household_size=4 scaling & package math");

  // 7. airfryer_15m allows quick no_cook breakfast & enforces <= 15m lunch/dinner
  const afBreakfast = makeRecipe({
    id: "r-bf-nocook",
    slug: "skyr-banana-quick",
    slot_types: ["breakfast", "snack"],
    mode_tags: ["budget", "high_protein"],
    cook_method: "no_cook",
    prep_time_min: 5,
    ingredients: [
      { ingredient_key: "skyr", name_sample: "Skyr", amount_g: 150, role: "main" },
      { ingredient_key: "banana", name_sample: "Banan", amount_g: 100, role: "carb" },
    ],
  });
  const afDinner = makeRecipe({
    id: "r-af-dinner",
    slug: "af-chicken-rice",
    slot_types: ["lunch", "dinner"],
    mode_tags: ["airfryer_15m", "high_protein"],
    cook_method: "airfryer",
    prep_time_min: 14,
  });
  const slowDinner = makeRecipe({
    id: "r-slow-dinner",
    slug: "slow-chicken-rice",
    slot_types: ["lunch", "dinner"],
    mode_tags: ["budget"],
    cook_method: "oven",
    prep_time_min: 45,
  });
  const afPlan = matchPlanFromRecipes({
    recipes: [afBreakfast, afDinner, slowDinner],
    deals: dietDeals,
    staples: [],
    includeStaples: false,
    daysCount: 7,
    householdSize: 1,
    mode: "airfryer_15m",
    weeklyBudgetPln: 150,
    exclusions: [],
    language: "pl",
    seed: 11,
  });
  assert.equal(afPlan.unfilledSlots.length, 0, "airfryer_15m 7-day plan should fill all 21 slots");
  assert.ok(afPlan.matchedMeals.every((m) => m.prep_time_min <= 15), "All airfryer_15m meals must be <= 15 min");
  assert.ok(afPlan.matchedMeals.every((m) => m.recipe_id !== "r-slow-dinner"), "Slow oven dinner must never be picked in airfryer_15m");
  console.log("  [PASS] 7. airfryer_15m 7-day slot handling (breakfast no_cook + strict lunch/dinner)");

  // 8. Unfilled slots contract
  const partialRes = matchPlanFromRecipes({
    recipes: [chickenRecipe, afBreakfast],
    deals: [dealsBase[0], dealsBase[2]], // no skyr/banana -> breakfast unfilled
    staples: [],
    includeStaples: false,
    daysCount: 1,
    householdSize: 1,
    mode: "budget",
    weeklyBudgetPln: 50,
    exclusions: [],
    language: "pl",
    seed: 3,
  });
  assert.equal(partialRes.matchedMeals.length, 2, "Lunch and dinner should match");
  assert.equal(partialRes.unfilledSlots.length, 1, "Breakfast must be reported as unfilled");
  assert.equal(partialRes.unfilledSlots[0]?.meal_type, "breakfast");
  console.log("  [PASS] 8. Partial / unfilled slots contract");

  // 9. matchSwapFromRecipes excludes outgoing & disliked, keeps recipe_id & honors pinnedDealIds
  const swapRes = matchSwapFromRecipes({
    recipes: [chickenRecipe, duckRecipe, makeRecipe({ id: "r-disliked", slug: "disliked-duck", ingredients: duckRecipe.ingredients })],
    deals: dealsBase,
    staples: [],
    includeStaples: false,
    dayNumber: 1,
    mealType: "lunch",
    householdSize: 2,
    mode: "budget",
    exclusions: [],
    language: "ua",
    userVotes: { "r-disliked": -1 },
    excludeRecipeIds: ["r-chicken"],
    pinnedDealIds: [dealsBase[1].id],
    seed: 5,
  });
  assert.equal(swapRes.ok, true, "Swap should find replacement");
  if (swapRes.ok) {
    assert.equal(swapRes.meal.recipe_id, "r-duck", "Swap must exclude outgoing and disliked recipes");
    assert.equal(swapRes.meal.title, "Страва duck-rice", "Swap must localize title to UA");
    assert.ok(swapRes.meal.bound_deal_ids.includes(dealsBase[1].id), "Swap must bind pinned duck deal");
  }
  console.log("  [PASS] 9. matchSwapFromRecipes() rules & Zero Waste pinning");
}

function getWarsawTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function runLiveMatrix() {
  loadEnvLocal();
  const admin = createAdminClient();
  if (!admin) {
    console.log("\n[SKIP] Live matrix skipped: Supabase env vars missing.");
    return;
  }

  console.log("\n=== Live Read-Only 108-Scenario Matrix (0 writes, 0 Gemini calls) ===");

  const [flyersRes, dealsRes, recipesRes] = await Promise.all([
    admin.from("flyers").select("id, store, status, valid_from, valid_to"),
    admin
      .from("deals")
      .select(
        "id, flyer_id, name, category, package_weight_g, promo_price_pln, regular_price_pln, promo_condition, macros_per_100g, ingredient_key"
      ),
    admin
      .from("recipes")
      .select(
        "id, slug, status, title_pl, title_ua, steps_pl, steps_ua, slot_types, mode_tags, prep_time_min, cook_method, allergen_flags, ingredients, likes_count, dislikes_count, repeat_count, swap_out_count, quality_score"
      )
      .eq("status", "approved"),
  ]);

  if (flyersRes.error || dealsRes.error || recipesRes.error) {
    throw new Error(
      `Live fetch failed: ${flyersRes.error?.message ?? dealsRes.error?.message ?? recipesRes.error?.message}`
    );
  }

  const today = getWarsawTodayIso();
  const allActiveFlyers = (flyersRes.data ?? []).filter(
    (f) => f.status === "active" || f.status === "published"
  );
  const strictlyTodayFlyers = allActiveFlyers.filter(
    (f) => f.valid_from <= today && f.valid_to >= today
  );
  const flyersToUse =
    strictlyTodayFlyers.length > 0 ? strictlyTodayFlyers : allActiveFlyers;

  console.log(
    `Flyers: ${strictlyTodayFlyers.length} valid today (${today}), ${allActiveFlyers.length} total active/published -> using ${flyersToUse.length}`
  );
  console.log(`Approved recipes: ${(recipesRes.data ?? []).length}, Deals total: ${(dealsRes.data ?? []).length}`);

  const flyerStoreById = new Map<string, StoreSlug>();
  for (const f of flyersToUse) {
    flyerStoreById.set(f.id, f.store);
  }

  const modes: PlanMode[] = [
    "budget",
    "high_protein",
    "airfryer_15m",
    "student",
    "vege",
    "lactose_free",
  ];
  const stores: PlanStoreChoice[] = ["biedronka", "lidl", "mix"];
  const daysOptions = [1, 3, 7] as const;
  const staplesOptions = [false, true] as const;

  let fastPathCount = 0;
  let hybridCount = 0;
  let aiFallbackCount = 0;
  let skippedCount = 0;
  let totalDurationMs = 0;
  let totalPromoIngredients = 0;
  let totalMealsMatched = 0;
  let dietViolations = 0;
  let calcFailures = 0;
  const perMode = new Map<
    PlanMode,
    { fast: number; hybrid: number; ai: number; skip: number; avgUnfilled: number; runs: number }
  >();

  for (const mode of modes) {
    perMode.set(mode, { fast: 0, hybrid: 0, ai: 0, skip: 0, avgUnfilled: 0, runs: 0 });
  }

  const recipes = (recipesRes.data ?? []) as MatcherRecipe[];
  const allDeals = (dealsRes.data ?? []) as MatcherDeal[];

  const recipeById = new Map(recipes.map((r) => [r.id, r]));

  for (const mode of modes) {
    const modeStats = perMode.get(mode)!;
    for (const store of stores) {
      const targetStores: StoreSlug[] =
        store === "mix" ? ["biedronka", "lidl"] : [store];
      const storeDeals = allDeals.filter((d) => {
        const s = d.flyer_id ? flyerStoreById.get(d.flyer_id) : undefined;
        return s !== undefined && targetStores.includes(s);
      });
      const filteredDeals = filterDealsForPlan(storeDeals, mode, []);

      for (const daysCount of daysOptions) {
        for (const includeStaples of staplesOptions) {
          if (filteredDeals.length === 0) {
            skippedCount += 1;
            modeStats.skip += 1;
            continue;
          }

          const availableStaples = includeStaples
            ? getAvailableStoreStaples([], mode)
            : [];
          const staplesById = includeStaples
            ? new Map(availableStaples.map((s) => [s.id, s]))
            : undefined;
          const dealsById = new Map(filteredDeals.map((d) => [d.id, d]));

          const res = matchPlanFromRecipes({
            recipes,
            deals: filteredDeals,
            staples: availableStaples,
            includeStaples,
            daysCount,
            householdSize: 2,
            mode,
            weeklyBudgetPln: daysCount * 2 * 25,
            exclusions: [],
            language: "pl",
            seed: 12345,
          });

          totalDurationMs += res.stats.durationMs;
          modeStats.runs += 1;
          modeStats.avgUnfilled += res.stats.unfilledCount;

          const totalSlots = daysCount * 3;
          totalMealsMatched += res.matchedMeals.length;
          totalPromoIngredients += res.matchedMeals.reduce(
            (sum, m) => sum + m.promo_deals_used,
            0
          );

          // Check diet invariants on every matched meal
          for (const meal of res.matchedMeals) {
            const r = recipeById.get(meal.recipe_id);
            if (!r) continue;
            if (mode === "vege") {
              for (const ing of r.ingredients) {
                if (!ing.optional && MEAT_AND_FISH_INGREDIENT_KEYS.has(ing.ingredient_key)) {
                  dietViolations += 1;
                  console.error(`  [VIOLATION] vege meal ${r.slug} has meat/fish key: ${ing.ingredient_key}`);
                }
              }
            }
            if (mode === "lactose_free") {
              if (r.allergen_flags.includes("lactose")) {
                dietViolations += 1;
                console.error(`  [VIOLATION] lactose_free meal ${r.slug} has lactose allergen flag`);
              }
              for (const ing of r.ingredients) {
                if (!ing.optional && LACTOSE_DAIRY_INGREDIENT_KEYS.has(ing.ingredient_key)) {
                  dietViolations += 1;
                  console.error(`  [VIOLATION] lactose_free meal ${r.slug} has dairy key: ${ing.ingredient_key}`);
                }
              }
            }
          }

          if (res.unfilledSlots.length === 0) {
            fastPathCount += 1;
            modeStats.fast += 1;
            const calc = calculateWholePackageShopping(
              res.matchedMeals,
              dealsById,
              staplesById
            );
            if (!calc.ok) {
              calcFailures += 1;
              console.error(
                `  [CALC FAIL] ${mode}/${store}/${daysCount}d/staples=${includeStaples}:`,
                calc
              );
            }
          } else if (res.matchedMeals.length >= Math.ceil(totalSlots * 0.5)) {
            hybridCount += 1;
            modeStats.hybrid += 1;
          } else {
            aiFallbackCount += 1;
            modeStats.ai += 1;
          }
        }
      }
    }
  }

  const executed = fastPathCount + hybridCount + aiFallbackCount;
  const avgMs = executed > 0 ? totalDurationMs / executed : 0;
  const avgPromo = totalMealsMatched > 0 ? totalPromoIngredients / totalMealsMatched : 0;

  console.log("\nMatrix Summary (108 scenarios):");
  console.log(`  Fast Path (library):     ${fastPathCount} (${executed ? ((fastPathCount / executed) * 100).toFixed(1) : "0"}%)`);
  console.log(`  Hybrid Partial (hybrid): ${hybridCount} (${executed ? ((hybridCount / executed) * 100).toFixed(1) : "0"}%)`);
  console.log(`  Full AI Fallback (ai):   ${aiFallbackCount} (${executed ? ((aiFallbackCount / executed) * 100).toFixed(1) : "0"}%)`);
  console.log(`  Skipped (0 deals):       ${skippedCount}`);
  console.log(`  Avg match latency:       ${avgMs.toFixed(2)} ms`);
  console.log(`  Avg promo items/meal:    ${avgPromo.toFixed(2)}`);
  console.log(`  Diet/allergen violations: ${dietViolations}`);
  console.log(`  Fast Path calc failures: ${calcFailures}`);

  console.log("\nPer-mode breakdown (18 scenarios each):");
  for (const [mode, s] of perMode.entries()) {
    const avgUn = s.runs > 0 ? (s.avgUnfilled / s.runs).toFixed(2) : "0";
    console.log(
      `  ${mode.padEnd(14)} -> fast=${s.fast}, hybrid=${s.hybrid}, ai=${s.ai}, skip=${s.skip}, avgUnfilled=${avgUn}`
    );
  }

  assert.equal(dietViolations, 0, "Expected 0 diet/allergen violations across live matrix");
  assert.equal(calcFailures, 0, "Expected 0 calculateWholePackageShopping failures across Fast Path plans");
  console.log("\n[PASS] Live 108-scenario matrix completed cleanly.");
}

async function main() {
  runUnitAssertions();
  if (!process.argv.includes("--skip-live")) {
    await runLiveMatrix();
  }
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
