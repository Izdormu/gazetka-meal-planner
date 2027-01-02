import { SEED_RECIPES } from "../src/lib/recipes/seed-data";
import { validateSeedRecipes } from "../src/lib/recipes/validate-seed";

const result = validateSeedRecipes(SEED_RECIPES);

console.log("=== Recipe Seed Validation ===");
console.log(`Total recipes: ${result.stats.total}`);
console.log(`Duck recipes:  ${result.stats.duckCount}`);
console.log("By slot:", result.stats.bySlot);
console.log("By mode:", result.stats.byMode);

if (!result.ok) {
  console.error(`\nFAILED with ${result.errors.length} error(s):`);
  for (const err of result.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("\nALL SEED RECIPES VALID ✓");
