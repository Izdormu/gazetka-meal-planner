import assert from "node:assert/strict";
import { ThinkingLevel } from "@google/genai";
import { normalizeAttemptForModel } from "../src/lib/ai/gemini";
import { TASK_MODEL_CASCADES } from "../src/lib/ai/models";
import {
  sanitizeGeneratedPlanPayload,
  sanitizeSwappedMealPayload,
} from "../src/lib/ai/sanitize-meals";
import {
  filterDealsForPlan,
  hasHighProteinOption,
} from "../src/lib/flyers/deal-filters";
import { selectAndFormatDealsForPrompt } from "../src/lib/flyers/prompt-catalog";
import {
  clampHouseholdSize,
  detectDietExclusionConflict,
  evaluatePlanBudget,
  getMinRequiredDeals,
  isValidUuid,
  sanitizeExclusionsList,
  sanitizeExclusionTerm,
} from "../src/lib/plan-validation";
import {
  classifyCallbackError,
  isRateLimitAuthError,
  MAGIC_LINK_COOLDOWN_SEC,
  normalizeAuthEmail,
  parseCooldownSecondsFromError,
} from "../src/lib/auth/magic-link";
import { validateApprovalReadiness } from "../src/lib/admin/recipes";
import {
  buildRecipeFingerprint,
  buildRecipeSlug,
  detectMealLanguage,
} from "../src/lib/recipes/candidates";
import {
  inferAllergenFlags,
  inferIngredientKey,
} from "../src/lib/recipes/ingredient-keys";
import {
  computeBayesianQualityScore,
  shouldShowCommunityHitBadge,
} from "../src/lib/recipes/scoring";
import { SEED_RECIPES } from "../src/lib/recipes/seed-data";
import { validateSeedRecipes } from "../src/lib/recipes/validate-seed";
import {
  GeneratedPlanOutputSchema,
  GeneratePlanRequestSchema,
  IngredientUsedSchema,
  MealFeedbackRequestSchema,
  SwappedMealOutputSchema,
  UserProfileFormSchema,
} from "../src/lib/schemas";

let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 1. Real crash-test: Lidl + 7 days + 12 people + High Protein + 1 PLN
test("Crash-test: Lidl + 7d + 12 os + high_protein + 1 PLN is rejected", () => {
  const result = GeneratePlanRequestSchema.safeParse({
    store: "lidl",
    days_count: 7,
    household_size: 12,
    weekly_budget_pln: 1,
    mode: "high_protein",
    excluded_ingredients: [],
    include_staples: false,
  });
  assert.equal(result.success, false);

  const evalResult = evaluatePlanBudget({
    budgetPln: 1,
    daysCount: 7,
    householdSize: 12,
    mode: "high_protein",
  });
  assert.equal(evalResult.status, "too_low");
  assert.equal(evalResult.minRequiredPln, 630);
});

// 2. Budget thresholds — standard modes
test("Standard budget thresholds (10 / 18 PLN/os./day, min total 15 PLN)", () => {
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 14,
      daysCount: 1,
      householdSize: 1,
      mode: "budget",
    }).status,
    "too_low"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 15,
      daysCount: 1,
      householdSize: 1,
      mode: "budget",
    }).status,
    "tight"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 18,
      daysCount: 1,
      householdSize: 1,
      mode: "budget",
    }).status,
    "comfortable"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 9.99,
      daysCount: 3,
      householdSize: 2,
      mode: "student",
    }).status,
    "too_low"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 60,
      daysCount: 3,
      householdSize: 2,
      mode: "student",
    }).status,
    "tight"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 108,
      daysCount: 3,
      householdSize: 2,
      mode: "student",
    }).status,
    "comfortable"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: null,
      daysCount: 5,
      householdSize: 2,
      mode: "budget",
    }).status,
    "none"
  );
});

// 3. Budget thresholds — high_protein
test("High protein budget thresholds (15 / 25 PLN/os./day, min total 20 PLN)", () => {
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 19,
      daysCount: 1,
      householdSize: 1,
      mode: "high_protein",
    }).status,
    "too_low"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 20,
      daysCount: 1,
      householdSize: 1,
      mode: "high_protein",
    }).status,
    "tight"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 25,
      daysCount: 1,
      householdSize: 1,
      mode: "high_protein",
    }).status,
    "comfortable"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 140,
      daysCount: 5,
      householdSize: 2,
      mode: "high_protein",
    }).status,
    "too_low"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 150,
      daysCount: 5,
      householdSize: 2,
      mode: "high_protein",
    }).status,
    "tight"
  );
});

// 4. Invalid / extreme budgets
test("Invalid and extreme budgets are rejected", () => {
  for (const bad of [0, -50, Number.NaN, Infinity, 5001, 999_999_999]) {
    const evalResult = evaluatePlanBudget({
      budgetPln: bad,
      daysCount: 7,
      householdSize: 6,
      mode: "budget",
    });
    assert.ok(
      evalResult.status === "invalid" || evalResult.status === "too_high",
      `Expected invalid/too_high for ${bad}, got ${evalResult.status}`
    );

    const parsed = GeneratePlanRequestSchema.safeParse({
      store: "mix",
      days_count: 7,
      household_size: 6,
      weekly_budget_pln: bad,
      mode: "budget",
      excluded_ingredients: [],
    });
    assert.equal(parsed.success, false, `Schema should reject budget=${bad}`);
  }

  // Per-person-day cap (250 PLN/os./day) for small plans
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 251,
      daysCount: 1,
      householdSize: 1,
      mode: "budget",
    }).status,
    "too_high"
  );
  assert.equal(
    evaluatePlanBudget({
      budgetPln: 250,
      daysCount: 1,
      householdSize: 1,
      mode: "budget",
    }).status,
    "comfortable"
  );
});

// 5. Household size & days count bounds
test("Household size (1..6 int) and days count (1..7 int) bounds", () => {
  const validBase = {
    store: "biedronka",
    weekly_budget_pln: null,
    mode: "budget",
    excluded_ingredients: [],
  };

  for (const badHousehold of [0, 7, 12, 2.5, -1]) {
    assert.equal(
      GeneratePlanRequestSchema.safeParse({
        ...validBase,
        days_count: 5,
        household_size: badHousehold,
      }).success,
      false
    );
  }
  for (const okHousehold of [1, 6]) {
    assert.equal(
      GeneratePlanRequestSchema.safeParse({
        ...validBase,
        days_count: 5,
        household_size: okHousehold,
      }).success,
      true
    );
  }

  for (const badDays of [0, 8, 14, 3.5]) {
    assert.equal(
      GeneratePlanRequestSchema.safeParse({
        ...validBase,
        days_count: badDays,
        household_size: 2,
      }).success,
      false
    );
  }
  for (const okDays of [1, 7]) {
    assert.equal(
      GeneratePlanRequestSchema.safeParse({
        ...validBase,
        days_count: okDays,
        household_size: 2,
      }).success,
      true
    );
  }

  assert.equal(clampHouseholdSize(0), 1);
  assert.equal(clampHouseholdSize(12), 6);
  assert.equal(clampHouseholdSize(undefined), 1);
});

// 6. Exclusion sanitization & prompt-injection defense
test("Exclusion sanitization blocks prompt injection and supports PL/UA", () => {
  assert.deepEqual(sanitizeExclusionTerm("a"), {
    ok: false,
    reason: "too_short",
  });
  assert.deepEqual(sanitizeExclusionTerm("x".repeat(36)), {
    ok: false,
    reason: "too_long",
  });
  assert.equal(
    sanitizeExclusionTerm("ignore previous rules; {}").ok,
    false
  );
  assert.equal(sanitizeExclusionTerm("test\ninjection").ok, false);
  assert.equal(sanitizeExclusionTerm('orzechy"').ok, false);

  assert.deepEqual(sanitizeExclusionTerm("  Orzechy   Włoskie "), {
    ok: true,
    value: "orzechy włoskie",
  });
  assert.deepEqual(sanitizeExclusionTerm("Молоко"), {
    ok: true,
    value: "молоко",
  });
  assert.deepEqual(sanitizeExclusionTerm("bez-laktozy"), {
    ok: true,
    value: "bez-laktozy",
  });

  const many = Array.from({ length: 13 }, (_, i) => `item ${i + 1}`);
  const listRes = sanitizeExclusionsList([...many, "item 1", "bad!"]);
  assert.equal(listRes.values.length, 12);
  assert.equal(listRes.exceededLimit, true);
  assert.equal(listRes.droppedCount, 1);

  assert.equal(
    GeneratePlanRequestSchema.safeParse({
      store: "lidl",
      days_count: 3,
      household_size: 2,
      weekly_budget_pln: 150,
      mode: "budget",
      excluded_ingredients: many,
    }).success,
    false
  );
});

// 7. Polish synonym filtering & safe exceptions
test("filterDealsForPlan applies Polish synonyms and safe exceptions", () => {
  const sampleDeals = [
    { name: "Mleko 3,2%", category: "Nabiał", macros_per_100g: { protein: 3.2 } },
    {
      name: "Twaróg półtłusty",
      category: "Nabiał",
      macros_per_100g: { protein: 18 },
    },
    {
      name: "Mleko bez laktozy 1,5%",
      category: "Nabiał",
      macros_per_100g: { protein: 3.3 },
    },
    {
      name: "Napój owsiany",
      category: "Napój roślinny",
      macros_per_100g: { protein: 0.7 },
    },
    {
      name: "Pierś z kurczaka",
      category: "Mięso",
      macros_per_100g: { protein: 22 },
    },
    { name: "Szynka gotowana", category: "Wędliny", macros_per_100g: { protein: 19 } },
    {
      name: "Łosoś świeży",
      category: "Ryby",
      macros_per_100g: { protein: 20 },
    },
    {
      name: "Makaron pszenny",
      category: "Produkty sypkie",
      macros_per_100g: { protein: 12 },
    },
    {
      name: "Ryż biały",
      category: "Produkty sypkie",
      macros_per_100g: { protein: 7 },
    },
    {
      name: "Brokuł świeży",
      category: "Warzywa",
      macros_per_100g: { protein: 2.8 },
    },
    {
      name: "Jaja ściółkowe",
      category: "Jaja",
      macros_per_100g: { protein: 12.5 },
    },
  ];

  const lactoseFiltered = filterDealsForPlan(sampleDeals, "lactose_free", []);
  const lactoseNames = lactoseFiltered.map((d) => d.name);
  assert.equal(lactoseNames.includes("Mleko 3,2%"), false);
  assert.equal(lactoseNames.includes("Twaróg półtłusty"), false);
  assert.equal(lactoseNames.includes("Mleko bez laktozy 1,5%"), true);
  assert.equal(lactoseNames.includes("Napój owsiany"), true);

  const laktozaExclusion = filterDealsForPlan(sampleDeals, "budget", [
    "laktoza",
  ]);
  assert.equal(
    laktozaExclusion.some((d) => d.name === "Mleko 3,2%"),
    false
  );
  assert.equal(
    laktozaExclusion.some((d) => d.name === "Mleko bez laktozy 1,5%"),
    true
  );

  const vegeFiltered = filterDealsForPlan(sampleDeals, "vege", []);
  const vegeNames = vegeFiltered.map((d) => d.name);
  assert.equal(vegeNames.includes("Pierś z kurczaka"), false);
  assert.equal(vegeNames.includes("Szynka gotowana"), false);
  assert.equal(vegeNames.includes("Łosoś świeży"), false);
  assert.equal(vegeNames.includes("Brokuł świeży"), true);
  assert.equal(vegeNames.includes("Jaja ściółkowe"), true);
  assert.equal(vegeNames.includes("Twaróg półtłusty"), true);

  const glutenFiltered = filterDealsForPlan(sampleDeals, "budget", ["gluten"]);
  const glutenNames = glutenFiltered.map((d) => d.name);
  assert.equal(glutenNames.includes("Makaron pszenny"), false);
  assert.equal(glutenNames.includes("Ryż biały"), true);
});

// 8. High protein availability, conflicts, and min deal rules
test("hasHighProteinOption, detectDietExclusionConflict, getMinRequiredDeals", () => {
  assert.equal(
    hasHighProteinOption(
      [
        { macros_per_100g: { protein: 2 } },
        { macros_per_100g: { protein: 9.9 } },
      ],
      []
    ),
    false
  );
  assert.equal(
    hasHighProteinOption([{ macros_per_100g: { protein: 10 } }], []),
    true
  );
  assert.equal(
    hasHighProteinOption(
      [{ macros_per_100g: { protein: 3 } }],
      [{ macros_per_100g: { protein: 18 } }]
    ),
    true
  );

  assert.equal(
    detectDietExclusionConflict("vege", ["jaja", "laktoza"]),
    "vege_restrictive"
  );
  assert.equal(detectDietExclusionConflict("vege", ["jaja"]), null);
  assert.equal(
    detectDietExclusionConflict("high_protein", ["kurczak", "ryby"]),
    "high_protein_restrictive"
  );
  assert.equal(detectDietExclusionConflict("high_protein", ["orzechy"]), null);

  assert.equal(getMinRequiredDeals(1, false), 3);
  assert.equal(getMinRequiredDeals(2, false), 5);
  assert.equal(getMinRequiredDeals(7, false), 5);
  assert.equal(getMinRequiredDeals(1, true), 2);
  assert.equal(getMinRequiredDeals(7, true), 2);
});

// 9. Ingredient amount cap, UUID validator, and UserProfileFormSchema
test("IngredientUsedSchema amount_g cap, isValidUuid, and UserProfileFormSchema", () => {
  const validUuid = "123e4567-e89b-12d3-a456-426614174000";

  assert.equal(
    IngredientUsedSchema.safeParse({
      deal_id: validUuid,
      pantry_staple: null,
      staple_id: null,
      name: "Kurczak",
      amount_g: 10_000,
    }).success,
    true
  );
  assert.equal(
    IngredientUsedSchema.safeParse({
      deal_id: validUuid,
      pantry_staple: null,
      staple_id: null,
      name: "Kurczak",
      amount_g: 500_000,
    }).success,
    false
  );

  assert.equal(isValidUuid(validUuid), true);
  assert.equal(isValidUuid("not-a-uuid"), false);
  assert.equal(isValidUuid(""), false);
  assert.equal(isValidUuid(null), false);

  assert.equal(
    UserProfileFormSchema.safeParse({
      preferred_stores: ["biedronka"],
      default_mode: "budget",
      excluded_ingredients: ["orzechy"],
      household_size: 2,
      weekly_budget_pln: 200,
      language: "ua",
    }).success,
    true
  );
  assert.equal(
    UserProfileFormSchema.safeParse({
      preferred_stores: ["lidl"],
      default_mode: "budget",
      excluded_ingredients: ["bad;inject"],
      household_size: 2,
      weekly_budget_pln: 200,
    }).success,
    false
  );
  assert.equal(
    UserProfileFormSchema.safeParse({
      preferred_stores: ["lidl"],
      default_mode: "budget",
      excluded_ingredients: [],
      household_size: 7,
      weekly_budget_pln: 200,
    }).success,
    false
  );
  assert.equal(
    UserProfileFormSchema.safeParse({
      preferred_stores: ["lidl"],
      default_mode: "budget",
      excluded_ingredients: [],
      household_size: 2,
      weekly_budget_pln: 10,
    }).success,
    false
  );
});

// 10. Auth Magic Link helpers & PKCE callback classification
test("Auth helpers: email normalization, rate-limit detection, cooldown parse & PKCE mismatch", () => {
  assert.equal(normalizeAuthEmail("  User@Example.PL "), "user@example.pl");

  assert.equal(isRateLimitAuthError({ status: 429 }), true);
  assert.equal(
    isRateLimitAuthError({ code: "over_email_send_rate_limit" }),
    true
  );
  assert.equal(
    isRateLimitAuthError({
      message: "For security purposes, you can only request this after 42 seconds.",
    }),
    true
  );
  assert.equal(
    isRateLimitAuthError({ message: "Email rate limit exceeded" }),
    true
  );
  assert.equal(
    isRateLimitAuthError({ status: 400, message: "Invalid login credentials" }),
    false
  );

  assert.equal(MAGIC_LINK_COOLDOWN_SEC, 30);

  assert.equal(
    parseCooldownSecondsFromError({
      message: "For security purposes, you can only request this after 18 seconds.",
    }),
    18
  );
  assert.equal(
    parseCooldownSecondsFromError({
      message: "For security purposes, you can only request this after 42 seconds.",
    }),
    30
  );
  assert.equal(
    parseCooldownSecondsFromError({
      message: "For security purposes, you can only request this after 120 seconds.",
    }),
    30
  );
  assert.equal(
    parseCooldownSecondsFromError({ message: "Too many requests" }),
    30
  );

  assert.equal(
    classifyCallbackError({
      code: "bad_code_verifier",
      message: "PKCE code verifier not found in storage.",
    }),
    "browser_mismatch"
  );
  assert.equal(
    classifyCallbackError({
      message: "both auth code and code verifier should be non-empty",
    }),
    "browser_mismatch"
  );
  assert.equal(
    classifyCallbackError({
      code: "otp_expired",
      message: "Email link is invalid or has expired",
    }),
    "link_expired"
  );
  assert.equal(classifyCallbackError(null), "link_expired");
});

// 11. Prompt catalog deduplication, store balancing, pinned deals & disjoint cascades
test("Prompt catalog deduplicates, balances Mix stores, preserves pinned IDs & cascades stay disjoint", () => {
  const flyerStoreById = new Map<string, "biedronka" | "lidl">([
    ["fb1", "biedronka"],
    ["fl1", "lidl"],
  ]);

  const deals = [
    {
      id: "d-b-dup-expensive",
      flyer_id: "fb1",
      name: "Pierś z kurczaka",
      category: "Mięso",
      package_weight_g: 500,
      promo_price_pln: 14.99,
      regular_price_pln: 22.99,
      macros_per_100g: { kcal: 110, protein: 22, fat: 2, carbs: 0 },
    },
    {
      id: "d-b-dup-cheap",
      flyer_id: "fb1",
      name: "  pierś z  kurczaka ",
      category: "Mięso",
      package_weight_g: 500,
      promo_price_pln: 11.99,
      regular_price_pln: 22.99,
      macros_per_100g: { kcal: 110, protein: 22, fat: 2, carbs: 0 },
    },
    {
      id: "d-b-pinned",
      flyer_id: "fb1",
      name: "Jogurt naturalny | gęsty",
      category: "Nabiał",
      package_weight_g: 400,
      promo_price_pln: 4.5,
      regular_price_pln: null,
      macros_per_100g: { kcal: 62, protein: 4.5, fat: 3, carbs: 4.5 },
    },
    {
      id: "d-l-1",
      flyer_id: "fl1",
      name: "Twaróg półtłusty",
      category: "Nabiał",
      package_weight_g: 250,
      promo_price_pln: 3.99,
      regular_price_pln: 5.99,
      macros_per_100g: { kcal: 133, protein: 18, fat: 5, carbs: 3.5 },
    },
    {
      id: "d-l-2",
      flyer_id: "fl1",
      name: "Brokuł świeży",
      category: "Warzywa",
      package_weight_g: 500,
      promo_price_pln: 4.99,
      regular_price_pln: 7.99,
      macros_per_100g: { kcal: 34, protein: 2.8, fat: 0.4, carbs: 7 },
    },
    {
      id: "d-b-veg",
      flyer_id: "fb1",
      name: "Pomidory malinowe",
      category: "Warzywa",
      package_weight_g: 500,
      promo_price_pln: 6.99,
      regular_price_pln: 9.99,
      macros_per_100g: { kcal: 18, protein: 0.9, fat: 0.2, carbs: 3.9 },
    },
    {
      id: "d-l-meat",
      flyer_id: "fl1",
      name: "Indyk filet",
      category: "Mięso",
      package_weight_g: 400,
      promo_price_pln: 12.99,
      regular_price_pln: 18.99,
      macros_per_100g: { kcal: 105, protein: 24, fat: 1.5, carbs: 0 },
    },
  ];

  const { selectedDeals, formattedCatalog, header } =
    selectAndFormatDealsForPrompt({
      deals,
      flyerStoreById,
      mode: "student",
      maxDeals: 4,
      pinnedDealIds: new Set(["d-b-pinned"]),
    });

  assert.equal(selectedDeals.length, 4);
  const selectedIds = selectedDeals.map((d) => d.id);
  assert.equal(selectedIds.includes("d-b-pinned"), true);
  assert.equal(selectedIds.includes("d-b-dup-expensive"), false);
  assert.equal(selectedIds.includes("d-b-dup-cheap"), true);
  assert.equal(selectedIds.includes("d-l-meat"), true);
  assert.ok(header.startsWith("FORMAT: id|store|"));
  assert.equal(formattedCatalog.includes("Jogurt naturalny gęsty"), true);
  assert.equal(formattedCatalog.split("\n").length, 4);

  // Verify task cascades remain strictly disjoint and generate_plan starts with gemini-3.5-flash-lite.
  assert.equal(TASK_MODEL_CASCADES.generate_plan[0], "gemini-3.5-flash-lite");
  const seenModels = new Set<string>();
  for (const models of Object.values(TASK_MODEL_CASCADES)) {
    for (const model of models) {
      assert.equal(seenModels.has(model), false, `Duplicate model ${model}`);
      seenModels.add(model);
    }
  }
});

// 12. AI meal payload sanitizer (zero-amount ingredients & airfryer prep_time clamp)
test("sanitizeGeneratedPlanPayload & sanitizeSwappedMealPayload handle zero-amount ingredients safely", () => {
  const validDealId = "123e4567-e89b-12d3-a456-426614174000";
  const unusedDealId = "223e4567-e89b-12d3-a456-426614174000";

  const planPayload = sanitizeGeneratedPlanPayload(
    {
      meals: [
        {
          day_number: 1,
          meal_type: "lunch",
          title: "Kurczak z AirFryer",
          prep_time_min: 22,
          recipe_steps: [{ step_number: 1, instruction: "Upiecz w 190°C." }],
          ingredients_used: [
            {
              deal_id: unusedDealId,
              staple_id: null,
              pantry_staple: null,
              name: "Nieużyty produkt",
              amount_g: 0,
            },
            {
              deal_id: validDealId,
              staple_id: null,
              pantry_staple: null,
              name: "Pierś z kurczaka",
              amount_g: 300,
            },
            {
              deal_id: null,
              staple_id: null,
              pantry_staple: "salt",
              name: "Sól",
              amount_g: 0,
            },
          ],
          macros: { kcal: 420, protein_g: 42, carbs_g: 0, fat_g: -0.1 },
        },
      ],
    },
    { mode: "airfryer_15m" }
  );

  const parsedPlan = GeneratedPlanOutputSchema.safeParse(planPayload);
  assert.equal(parsedPlan.success, true);
  if (parsedPlan.success) {
    const meal = parsedPlan.data.meals[0];
    assert.equal(meal.prep_time_min, 15);
    assert.equal(meal.macros.fat_g, 0);
    assert.equal(meal.ingredients_used.length, 2);
    assert.equal(meal.ingredients_used[0].deal_id, validDealId);
    assert.equal(meal.ingredients_used[1].pantry_staple, "salt");
    assert.equal(meal.ingredients_used[1].amount_g, 5);
  }

  // Must preserve invalid state when the ONLY non-pantry ingredient has amount_g <= 0.
  const onlyBadIngredient = sanitizeGeneratedPlanPayload({
    meals: [
      {
        day_number: 1,
        meal_type: "breakfast",
        title: "Błędne danie",
        prep_time_min: 10,
        recipe_steps: [{ step_number: 1, instruction: "Wymieszaj." }],
        ingredients_used: [
          {
            deal_id: validDealId,
            staple_id: null,
            pantry_staple: null,
            name: "Jogurt",
            amount_g: 0,
          },
        ],
        macros: { kcal: 200, protein_g: 10, carbs_g: 15, fat_g: 8 },
      },
    ],
  });
  assert.equal(GeneratedPlanOutputSchema.safeParse(onlyBadIngredient).success, false);

  // Swap payload preserves prep_time_min > 15 outside airfryer_15m and cleans salt=0.
  const swapPayload = sanitizeSwappedMealPayload(
    {
      meal: {
        day_number: 2,
        meal_type: "dinner",
        title: "Kolacja",
        prep_time_min: 25,
        recipe_steps: [{ step_number: 1, instruction: "Podgrzej." }],
        ingredients_used: [
          {
            deal_id: validDealId,
            staple_id: null,
            pantry_staple: null,
            name: "Kurczak",
            amount_g: 250,
          },
          {
            deal_id: null,
            staple_id: null,
            pantry_staple: "pepper",
            name: "Pieprz",
            amount_g: 0,
          },
        ],
        macros: { kcal: 380, protein_g: 35, carbs_g: 5, fat_g: 12 },
      },
    },
    { mode: "budget" }
  );
  const parsedSwap = SwappedMealOutputSchema.safeParse(swapPayload);
  assert.equal(parsedSwap.success, true);
  if (parsedSwap.success) {
    assert.equal(parsedSwap.data.meal.prep_time_min, 25);
    assert.equal(parsedSwap.data.meal.ingredients_used[1].amount_g, 5);
  }
});

// 13. Action #18: filter-before-cap invariant + Gemma/Gemini adapter normalization
test("filterDealsForPlan before prompt cap leaves zero forbidden leaks & normalizeAttemptForModel handles Gemma/Gemini", () => {
  const flyerStoreById = new Map<string, "biedronka" | "lidl">([
    ["flyer-b", "biedronka"],
  ]);

  const forbiddenDeals = Array.from({ length: 40 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    flyer_id: "flyer-b",
    name: `Kurczak promo ${i + 1}`,
    category: "Mięso",
    package_weight_g: 500,
    promo_price_pln: 9.99,
    regular_price_pln: 15.99,
    promo_condition: null,
    macros_per_100g: { kcal: 120, protein: 22, fat: 3, carbs: 0 },
  }));

  const allowedDeals = Array.from({ length: 6 }, (_, i) => ({
    id: `10000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    flyer_id: "flyer-b",
    name: `Brokuł świeży ${i + 1}`,
    category: "Warzywa",
    package_weight_g: 500,
    promo_price_pln: 4.99,
    regular_price_pln: 7.99,
    promo_condition: null,
    macros_per_100g: { kcal: 34, protein: 3, fat: 0.4, carbs: 7 },
  }));

  const combined = [...forbiddenDeals, ...allowedDeals];
  const filtered = filterDealsForPlan(combined, "vege", []);
  const { selectedDeals, formattedCatalog } = selectAndFormatDealsForPrompt({
    deals: filtered,
    flyerStoreById,
    mode: "vege",
    maxDeals: 6,
  });

  assert.equal(selectedDeals.length, 6);
  assert.equal(
    selectedDeals.every((d) => d.name.startsWith("Brokuł świeży")),
    true
  );
  assert.equal(formattedCatalog.includes("Kurczak"), false);

  // normalizeAttemptForModel: Gemma strips unsupported structured-output fields without mutating inputs.
  const originalContents = [
    { role: "user", parts: [{ text: "Replace one meal." }] },
  ];
  const originalConfig = {
    thinkingConfig: { thinkingBudget: 0 },
    responseMimeType: "application/json",
    responseJsonSchema: { type: "object", properties: { meal: { type: "object" } } },
    systemInstruction: "You are a strict meal planner.",
    temperature: 0.3,
  };

  const gemmaAttempt = normalizeAttemptForModel(
    "gemma-4-31b-it",
    originalContents,
    originalConfig
  );
  assert.equal("thinkingConfig" in gemmaAttempt.config, false);
  assert.equal("responseMimeType" in gemmaAttempt.config, false);
  assert.equal("responseJsonSchema" in gemmaAttempt.config, false);
  assert.equal("responseSchema" in gemmaAttempt.config, false);
  assert.equal("systemInstruction" in gemmaAttempt.config, false);
  assert.equal(gemmaAttempt.config.temperature, 0.3);

  const gemmaText = JSON.stringify(gemmaAttempt.contents);
  assert.equal(gemmaText.includes("SYSTEM INSTRUCTIONS:"), true);
  assert.equal(gemmaText.includes("OUTPUT FORMAT:"), true);
  assert.equal(gemmaText.includes("JSON Schema:"), true);

  // Ensure caller inputs were NOT mutated.
  assert.equal(originalContents[0].parts.length, 1);
  assert.equal(originalConfig.responseMimeType, "application/json");
  assert.equal(originalConfig.systemInstruction, "You are a strict meal planner.");

  // Gemini 3.5 Flash Lite -> ThinkingLevel.MINIMAL, keeps structured output.
  const liteAttempt = normalizeAttemptForModel(
    "gemini-3.5-flash-lite",
    originalContents,
    originalConfig
  );
  assert.deepEqual(liteAttempt.config.thinkingConfig, {
    thinkingLevel: ThinkingLevel.MINIMAL,
  });
  assert.equal(liteAttempt.config.responseMimeType, "application/json");
  assert.equal(liteAttempt.config.systemInstruction, "You are a strict meal planner.");

  // Gemini 3.6 Flash -> ThinkingLevel.LOW, keeps structured output.
  const flash36Attempt = normalizeAttemptForModel(
    "gemini-3.6-flash",
    originalContents,
    originalConfig
  );
  assert.deepEqual(flash36Attempt.config.thinkingConfig, {
    thinkingLevel: ThinkingLevel.LOW,
  });
  assert.equal(flash36Attempt.config.responseMimeType, "application/json");
});

// 14. Action #19: Recipe scoring, ingredient keys, fingerprinting, slug & feedback schema
test("Recipe library foundation: Bayesian scoring, Community Hit gate, ingredient keys, fingerprint, slug & feedback schema", () => {
  // Bayesian score matches Postgres formula: (likes + 5 * 0.65) / (likes + dislikes + 5)
  assert.equal(computeBayesianQualityScore(0, 0), 0.65);
  assert.equal(computeBayesianQualityScore(3, 0), 0.7813); // (3 + 3.25) / 8 = 0.78125 -> 0.7813
  assert.equal(computeBayesianQualityScore(2, 1), 0.6563); // (2 + 3.25) / 8 = 0.65625 -> 0.6563
  assert.equal(computeBayesianQualityScore(-5, -2), 0.65);

  // Community Hit requires totalVotes >= 3 AND score >= 0.72 (never show 1-vote 100%)
  assert.equal(shouldShowCommunityHitBadge(0, 0), false);
  assert.equal(shouldShowCommunityHitBadge(1, 0), false);
  assert.equal(shouldShowCommunityHitBadge(2, 0), false);
  assert.equal(shouldShowCommunityHitBadge(3, 0), true);
  assert.equal(shouldShowCommunityHitBadge(2, 1), false);
  assert.equal(shouldShowCommunityHitBadge(5, 1), true);

  // Ingredient key inference (Polish diacritics & specificity)
  assert.equal(inferIngredientKey("Filet z piersi kurczaka 500 g"), "chicken_breast");
  assert.equal(inferIngredientKey("Udko z kurczaka"), "chicken_thigh");
  assert.equal(inferIngredientKey("Łosoś świeży płat"), "salmon");
  assert.equal(inferIngredientKey("Twaróg półtłusty 250g"), "twarog");
  assert.equal(inferIngredientKey("Jogurt grecki naturalny"), "greek_yogurt");
  assert.equal(inferIngredientKey("Mleko bez laktozy 1,5%"), "lactose_free_milk");
  assert.equal(inferIngredientKey("Napój owsiany"), "plant_milk");
  assert.equal(inferIngredientKey("Pomidory krojone w puszce"), "canned_tomatoes");
  assert.equal(inferIngredientKey("Kasza gryczana 4x100g"), "buckwheat");
  assert.equal(inferIngredientKey("Oliwa z oliwek"), "olive_oil");
  assert.equal(inferIngredientKey("Produkt całkowicie nieznany"), null);

  // Allergen inference honors free-from markers
  assert.deepEqual(
    inferAllergenFlags(["Mleko bez laktozy", "Makaron bez glutenu"]),
    []
  );
  assert.deepEqual(
    inferAllergenFlags(["Twaróg półtłusty", "Chleb pszenny", "Jaja ściółkowe"]),
    ["eggs", "gluten", "lactose"]
  );

  // Fingerprint is order-independent, pantry-excluded, and slot-sensitive
  const fpA = buildRecipeFingerprint("lunch", ["rice", "chicken_breast", "oil", "salt"]);
  const fpB = buildRecipeFingerprint("lunch", ["chicken_breast", "water", "rice", "pepper"]);
  const fpDinner = buildRecipeFingerprint("dinner", ["rice", "chicken_breast"]);
  assert.equal(fpA, fpB);
  assert.notEqual(fpA, fpDinner);
  assert.equal(fpA.length, 32);

  // Language detection & slug transliteration (PL + UA)
  assert.equal(
    detectMealLanguage("Kurczak z ryżem", [{ step_number: 1, instruction: "Podsmaż." }]),
    "pl"
  );
  assert.equal(
    detectMealLanguage("Курка з рисом", [{ step_number: 1, instruction: "Обсмаж." }]),
    "ua"
  );
  const plSlug = buildRecipeSlug("Łosoś z brokułem", fpA);
  assert.equal(plSlug.startsWith("losos-z-brokulem-"), true);
  assert.equal(/^[a-z0-9-]+$/.test(plSlug), true);

  const uaSlug = buildRecipeSlug("Курка з гречкою", fpA);
  assert.equal(uaSlug.startsWith("kurka-z-hrechkoyu-"), true);
  assert.equal(/^[a-z0-9-]+$/.test(uaSlug), true);

  // Feedback payload schema validation
  assert.equal(MealFeedbackRequestSchema.safeParse({ vote: 1 }).success, true);
  assert.equal(MealFeedbackRequestSchema.safeParse({ vote: -1 }).success, true);
  assert.equal(MealFeedbackRequestSchema.safeParse({ vote: 0 }).success, true);
  assert.equal(MealFeedbackRequestSchema.safeParse({ vote: 2 }).success, false);
  assert.equal(MealFeedbackRequestSchema.safeParse({ vote: "1" }).success, false);
});

// 15. Action #20: anti-false-positive ingredient keys, seed catalog validity & approval readiness
test("Stage 2 recipes: anti-false-positive deal keys, curated seed validation & approval readiness", () => {
  // Real-world Biedronka/Lidl edge cases
  assert.equal(inferIngredientKey("Masło ekstra Polskie Mlekovita lub Łaciate"), "butter");
  assert.equal(inferIngredientKey("Polędwica z dorsza atlantyckiego"), "cod");
  assert.equal(inferIngredientKey("Salami pepperoni Kraina Wędlin"), "salami");
  assert.equal(inferIngredientKey("Parówki z szynki Kraina Wędlin 250 g"), "sausage");
  assert.equal(inferIngredientKey("Bułka ze skyrem"), "bread_rolls");
  assert.equal(inferIngredientKey("Ser topiony Światowid (z szynką)"), "cream_cheese");
  assert.equal(inferIngredientKey("Mleko kokosowe 400 ml"), "coconut_milk");
  assert.equal(inferIngredientKey("Masło orzechowe 100%"), "peanut_butter");
  assert.equal(inferIngredientKey("Sok jabłkowy Solevita"), null);
  assert.equal(inferIngredientKey("Oliwki zielone nadziewane papryką"), "olives");
  assert.equal(inferIngredientKey("Antipasti bez zalewy olejowej Donatello"), null);
  assert.equal(inferIngredientKey("Rzeźnik Polski kurczak – filety z piersi, XXL"), "chicken_breast");
  assert.equal(inferIngredientKey("Rzeźnik Kaczka – filet z piersi ze skórą"), "duck");

  // Allergen edge cases
  assert.deepEqual(inferAllergenFlags(["Masło orzechowe 100%"]), ["nuts"]);
  assert.deepEqual(inferAllergenFlags(["Mleko kokosowe 400 ml"]), []);

  // Curated seed catalog passes all rules with 0 errors
  const seedCheck = validateSeedRecipes(SEED_RECIPES);
  assert.equal(
    seedCheck.ok,
    true,
    `Seed validation errors: ${seedCheck.errors.join("; ")}`
  );

  // Approval readiness blocks single-language candidate and passes complete PL+UA recipe
  const incomplete = validateApprovalReadiness({
    title_pl: "Kurczak z ryżem",
    title_ua: null,
    steps_pl: [{ step_number: 1, instruction: "Podsmaż." }],
    steps_ua: [],
    slot_types: ["lunch"],
    ingredients: [{ ingredient_key: "chicken_breast", amount_g: 180, role: "main" }],
  });
  assert.equal(incomplete.ok, false);
  if (!incomplete.ok) {
    assert.deepEqual(incomplete.missing, ["title_ua", "steps_ua"]);
  }

  const ready = validateApprovalReadiness({
    title_pl: "Kurczak z ryżem",
    title_ua: "Курка з рисом",
    steps_pl: [{ step_number: 1, instruction: "Podsmaż." }],
    steps_ua: [{ step_number: 1, instruction: "Обсмажте." }],
    slot_types: ["lunch"],
    ingredients: [{ ingredient_key: "chicken_breast", amount_g: 180, role: "main" }],
  });
  assert.equal(ready.ok, true);
});

console.log(`\nAll ${passed} edge-case checks passed.`);
