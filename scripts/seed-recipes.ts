import { existsSync, readFileSync } from "node:fs";
import { SEED_RECIPES } from "../src/lib/recipes/seed-data";
import { validateSeedRecipes } from "../src/lib/recipes/validate-seed";
import { createAdminClient } from "../src/lib/supabase/admin";

function loadEnvLocal() {
  if (!existsSync(".env.local")) return;
  for (const rawLine of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = rawLine.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

async function main() {
  const validation = validateSeedRecipes(SEED_RECIPES);
  console.log("=== Recipe Seed Validation ===");
  console.log(`Total recipes: ${validation.stats.total}`);
  console.log(`Duck recipes:  ${validation.stats.duckCount}`);
  console.log("By slot:", validation.stats.bySlot);
  console.log("By mode:", validation.stats.byMode);

  if (!validation.ok) {
    console.error(`\nAborting: ${validation.errors.length} validation error(s):`);
    for (const err of validation.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  loadEnvLocal();
  const shouldApply = process.argv.includes("--apply");
  const modeLabel = shouldApply ? "APPLY" : "DRY-RUN";

  const admin = createAdminClient();
  if (!admin) {
    console.error(
      "Missing Supabase env vars (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)."
    );
    process.exit(1);
  }

  const { data: existingRows, error: fetchError } = await admin
    .from("recipes")
    .select("id, slug, fingerprint, source, status");

  if (fetchError) {
    console.error("Failed to fetch existing recipes:", fetchError.message);
    process.exit(1);
  }

  const bySlug = new Map<string, (typeof existingRows)[number]>();
  const byFingerprint = new Map<string, (typeof existingRows)[number]>();
  for (const row of existingRows ?? []) {
    bySlug.set(row.slug, row);
    byFingerprint.set(row.fingerprint, row);
  }

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const recipe of SEED_RECIPES) {
    const existing = bySlug.get(recipe.slug) ?? byFingerprint.get(recipe.fingerprint);

    if (!existing) {
      if (shouldApply) {
        const { error: insertError } = await admin.from("recipes").insert({
          slug: recipe.slug,
          status: "approved",
          source: "seed",
          title_pl: recipe.title_pl,
          title_ua: recipe.title_ua,
          steps_pl: recipe.steps_pl,
          steps_ua: recipe.steps_ua,
          slot_types: recipe.slot_types,
          mode_tags: recipe.mode_tags,
          prep_time_min: recipe.prep_time_min,
          cook_method: recipe.cook_method,
          allergen_flags: recipe.allergen_flags,
          ingredients: recipe.ingredients,
          fingerprint: recipe.fingerprint,
        });
        if (insertError) {
          console.error(
            `Failed to insert "${recipe.slug}":`,
            insertError.message
          );
          process.exit(1);
        }
      }
      inserted += 1;
      continue;
    }

    // Never overwrite admin/ai_promoted rows, archived rows, or voting/telemetry columns.
    if (existing.source !== "seed" || existing.status === "archived") {
      skipped += 1;
      continue;
    }

    if (shouldApply) {
      const { error: updateError } = await admin
        .from("recipes")
        .update({
          title_pl: recipe.title_pl,
          title_ua: recipe.title_ua,
          steps_pl: recipe.steps_pl,
          steps_ua: recipe.steps_ua,
          slot_types: recipe.slot_types,
          mode_tags: recipe.mode_tags,
          prep_time_min: recipe.prep_time_min,
          cook_method: recipe.cook_method,
          allergen_flags: recipe.allergen_flags,
          ingredients: recipe.ingredients,
          fingerprint: recipe.fingerprint,
        })
        .eq("id", existing.id)
        .eq("source", "seed");

      if (updateError) {
        console.error(
          `Failed to update "${recipe.slug}":`,
          updateError.message
        );
        process.exit(1);
      }
    }
    updated += 1;
  }

  console.log(`\n=== Seed Result (${modeLabel}) ===`);
  console.log(`Inserted: ${inserted}`);
  console.log(`Updated:  ${updated}`);
  console.log(`Skipped:  ${skipped}`);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
