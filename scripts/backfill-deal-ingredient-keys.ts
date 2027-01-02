import { existsSync, readFileSync } from "node:fs";
import { inferIngredientKey } from "../src/lib/recipes/ingredient-keys";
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

  const { data: deals, error } = await admin
    .from("deals")
    .select("id, flyer_id, name, category, ingredient_key");

  if (error) {
    console.error("Failed to fetch deals:", error.message);
    process.exit(1);
  }

  const { data: flyers } = await admin
    .from("flyers")
    .select("id, status, valid_to");

  const activeFlyerIds = new Set(
    (flyers ?? [])
      .filter((f) => f.status === "active" || f.status === "published")
      .map((f) => f.id)
  );

  const allDeals = deals ?? [];
  const toUpdate: { id: string; key: string; name: string }[] = [];
  let alreadyTagged = 0;
  let totalMatchedAfter = 0;
  const unmatchedActive = new Map<string, { category: string; count: number }>();

  for (const deal of allDeals) {
    if (deal.ingredient_key) {
      alreadyTagged += 1;
      totalMatchedAfter += 1;
      continue;
    }

    const inferred = inferIngredientKey(deal.name);
    if (inferred) {
      totalMatchedAfter += 1;
      toUpdate.push({ id: deal.id, key: inferred, name: deal.name });
    } else if (activeFlyerIds.has(deal.flyer_id)) {
      const prev = unmatchedActive.get(deal.name);
      unmatchedActive.set(deal.name, {
        category: deal.category,
        count: (prev?.count ?? 0) + 1,
      });
    }
  }

  let updatedCount = 0;
  if (shouldApply && toUpdate.length > 0) {
    const chunkSize = 20;
    for (let i = 0; i < toUpdate.length; i += chunkSize) {
      const chunk = toUpdate.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map((item) =>
          admin
            .from("deals")
            .update({ ingredient_key: item.key })
            .eq("id", item.id)
            .is("ingredient_key", null)
        )
      );

      for (const res of results) {
        if (res.error) {
          console.error("Failed to update deal:", res.error.message);
          process.exit(1);
        }
        updatedCount += 1;
      }
    }
  }

  const total = allDeals.length;
  const coveragePct = total > 0 ? ((totalMatchedAfter / total) * 100).toFixed(1) : "0.0";

  console.log(`\n=== Deal ingredient_key backfill (${modeLabel}) ===`);
  console.log(`Total deals:       ${total}`);
  console.log(`Already tagged:    ${alreadyTagged}`);
  console.log(`Newly matched:     ${toUpdate.length}`);
  if (shouldApply) {
    console.log(`Rows updated:      ${updatedCount}`);
  }
  console.log(`Total coverage:    ${totalMatchedAfter}/${total} (${coveragePct}%)`);

  const topUnmatched = Array.from(unmatchedActive.entries())
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .slice(0, 20);

  if (topUnmatched.length > 0) {
    console.log(`\nTop unmatched active deals (${unmatchedActive.size} unique):`);
    for (const [name, info] of topUnmatched) {
      console.log(`  - [${info.category}] ${name} (x${info.count})`);
    }
  }
}

main().catch((err) => {
  console.error("Backfill failed:", err);
  process.exit(1);
});
