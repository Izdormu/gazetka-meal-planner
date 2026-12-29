import assert from "node:assert/strict";
import {
  calculateWholePackageShopping,
  parseQuantityFromText,
  resolveIngredientAmountG,
  resolvePackageWeightG,
  type DealForCalculation,
} from "../src/lib/meal-plan-calculator";
import type { GeneratedMeal } from "../src/lib/schemas";

// 1. Unit parsing checks
assert.deepEqual(parseQuantityFromText("120 g"), { amount: 120, unit: "g" });
assert.deepEqual(parseQuantityFromText("0,5 kg"), { amount: 500, unit: "g" });
assert.deepEqual(parseQuantityFromText("2x120 g"), { amount: 240, unit: "g" });
assert.deepEqual(parseQuantityFromText("3 plasterki (60 g)"), {
  amount: 60,
  unit: "g",
});
assert.deepEqual(parseQuantityFromText("1,5 l"), { amount: 1500, unit: "ml" });
assert.equal(parseQuantityFromText("1 opak."), null);
assert.equal(parseQuantityFromText("op."), null);

// 2. Fallback from generic unit_size ("1 opak.") + placeholder 1000g to product name ("Szynka 120 g")
assert.equal(
  resolvePackageWeightG({
    package_weight_g: 1000,
    name: "Szynka eksportowa 120 g",
    unit_size: "1 opak.",
  }),
  120
);
assert.equal(
  resolvePackageWeightG({
    package_weight_g: 0,
    name: "Jogurt naturalny 2x120 g",
    unit_size: "op.",
  }),
  240
);
assert.equal(
  resolveIngredientAmountG({
    amount_g: "3 plasterki (60 g)",
    name: "Szynka",
  }),
  60
);
assert.equal(
  resolveIngredientAmountG({
    amount_g: "0,18 kg",
    name: "Szynka",
  }),
  180
);

// 3. Exact user bug scenario: 3 identical meals (60 g each = 180 g total) vs 120 g package => 2 opak.
const hamDealId = "11111111-1111-4111-8111-111111111111";
const chickenDealId = "22222222-2222-4222-8222-222222222222";
const dealsById = new Map<string, DealForCalculation>([
  [
    hamDealId,
    {
      id: hamDealId,
      name: "Szynka eksportowa 120 g",
      unit_size: "1 opak.",
      category: "Mięso i ryby",
      package_weight_g: 1000, // simulates stale/generic placeholder weight in DB
      promo_price_pln: 3.99,
      regular_price_pln: 5.99,
    },
  ],
  [
    chickenDealId,
    {
      id: chickenDealId,
      name: "Filet z kurczaka 500 g",
      category: "Mięso i ryby",
      package_weight_g: 500,
      promo_price_pln: 12.99,
      regular_price_pln: 17.99,
    },
  ],
]);

const makeHamMeal = (day: number): GeneratedMeal => ({
  day_number: day,
  meal_type: "breakfast",
  title: "Kanapki z szynką", // intentionally identical title across consecutive days
  prep_time_min: 5,
  recipe_steps: [{ step_number: 1, instruction: "Połóż szynkę na chlebie." }],
  ingredients_used: [
    {
      deal_id: hamDealId,
      name: "Szynka (3 plasterki (60 g))",
      amount_g: 60,
    },
  ],
  macros: { kcal: 300, protein_g: 20, carbs_g: 30, fat_g: 10 },
});

const chickenMeal: GeneratedMeal = {
  day_number: 1,
  meal_type: "lunch",
  title: "Kurczak AirFryer",
  prep_time_min: 15,
  recipe_steps: [{ step_number: 1, instruction: "Upiecz w AirFryer." }],
  ingredients_used: [
    {
      deal_id: chickenDealId,
      name: "Filet z kurczaka (1,2 kg)",
      amount_g: 1200,
    },
  ],
  macros: { kcal: 600, protein_g: 60, carbs_g: 20, fat_g: 15 },
};

const result = calculateWholePackageShopping(
  [makeHamMeal(1), makeHamMeal(2), makeHamMeal(3), chickenMeal],
  dealsById
);

assert.equal(result.ok, true);
if (result.ok) {
  const hamItem = result.shoppingItems.find((i) => i.deal_id === hamDealId);
  const chickenItem = result.shoppingItems.find(
    (i) => i.deal_id === chickenDealId
  );

  assert.ok(hamItem, "ham shopping item missing");
  assert.equal(hamItem.total_required_g, 180);
  assert.equal(hamItem.packages_count, 2);

  assert.ok(chickenItem, "chicken shopping item missing");
  assert.equal(chickenItem.total_required_g, 1200);
  assert.equal(chickenItem.packages_count, 3);

  // 2 * 3.99 + 3 * 12.99 = 7.98 + 38.97 = 46.95
  assert.equal(result.totalEstimatedPln, 46.95);
  // 2 * (5.99 - 3.99) + 3 * (17.99 - 12.99) = 4.00 + 15.00 = 19.00
  assert.equal(result.totalSavedPln, 19.0);
}

// 4. Multipack package test: "2x120 g" => 240 g pack, 300 g needed => 2 opak.
const multiId = "33333333-3333-4333-8333-333333333333";
const multiDeals = new Map<string, DealForCalculation>([
  [
    multiId,
    {
      id: multiId,
      name: "Ser biały 2x120 g",
      category: "Nabiał i jaja",
      package_weight_g: 1,
      promo_price_pln: 5.0,
      regular_price_pln: 6.5,
    },
  ],
]);
const multiRes = calculateWholePackageShopping(
  [
    {
      day_number: 1,
      meal_type: "breakfast",
      title: "Twarożek",
      prep_time_min: 5,
      recipe_steps: [{ step_number: 1, instruction: "Wymieszaj." }],
      ingredients_used: [{ deal_id: multiId, name: "Ser", amount_g: 300 }],
      macros: { kcal: 250, protein_g: 25, carbs_g: 10, fat_g: 10 },
    },
  ],
  multiDeals
);
assert.equal(multiRes.ok, true);
if (multiRes.ok) {
  assert.equal(multiRes.shoppingItems[0]?.packages_count, 2);
  assert.equal(multiRes.totalEstimatedPln, 10.0);
  assert.equal(multiRes.totalSavedPln, 3.0);
}

console.log("ALL PACKAGE MATH VERIFICATION CHECKS PASSED ✓");
