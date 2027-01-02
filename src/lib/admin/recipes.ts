import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminRecipesQuery } from "@/lib/schemas";
import type {
  Database,
  MealType,
  RecipeIngredient,
  RecipeRow,
  RecipeStep,
} from "@/types/database";

export type AdminRecipeCounts = {
  candidates: number;
  approved: number;
  archived: number;
  total: number;
};

export type AdminRecipesListResponse = {
  recipes: RecipeRow[];
  totalFiltered: number;
  page: number;
  limit: number;
  counts: AdminRecipeCounts;
};

export function normalizeNullableTitle(
  value: string | null | undefined
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeSteps(steps: readonly RecipeStep[]): RecipeStep[] {
  return steps
    .map((step) => ({
      instruction: step.instruction.trim(),
    }))
    .filter((step) => step.instruction.length > 0)
    .map((step, idx) => ({
      step_number: idx + 1,
      instruction: step.instruction,
    }));
}

export type ApprovalReadinessInput = {
  title_pl: string | null;
  title_ua: string | null;
  steps_pl: readonly RecipeStep[];
  steps_ua: readonly RecipeStep[];
  slot_types: readonly MealType[];
  ingredients: readonly RecipeIngredient[];
};

/**
 * Enforces publication quality rules before setting a recipe's status to 'approved'.
 */
export function validateApprovalReadiness(
  input: ApprovalReadinessInput
): { ok: true } | { ok: false; missing: string[] } {
  const missing: string[] = [];

  if (!input.title_pl || input.title_pl.trim().length === 0) {
    missing.push("title_pl");
  }
  if (!input.title_ua || input.title_ua.trim().length === 0) {
    missing.push("title_ua");
  }
  if (input.steps_pl.length < 1) {
    missing.push("steps_pl");
  }
  if (input.steps_ua.length < 1) {
    missing.push("steps_ua");
  }
  if (input.slot_types.length < 1) {
    missing.push("slot_types");
  }
  if (input.ingredients.length < 1) {
    missing.push("ingredients");
  }

  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

function sanitizeSearchTerm(raw: string): string {
  // Strip PostgREST filter syntax characters (commas, parens, asterisks, wildcards).
  return raw.replace(/[,()*%\\]/g, " ").replace(/\s+/g, " ").trim();
}

export async function listAdminRecipes(
  admin: SupabaseClient<Database>,
  query: AdminRecipesQuery
): Promise<AdminRecipesListResponse> {
  const [candidatesCountRes, approvedCountRes, archivedCountRes] =
    await Promise.all([
      admin
        .from("recipes")
        .select("id", { count: "exact", head: true })
        .eq("status", "candidate"),
      admin
        .from("recipes")
        .select("id", { count: "exact", head: true })
        .eq("status", "approved"),
      admin
        .from("recipes")
        .select("id", { count: "exact", head: true })
        .eq("status", "archived"),
    ]);

  const candidates = candidatesCountRes.count ?? 0;
  const approved = approvedCountRes.count ?? 0;
  const archived = archivedCountRes.count ?? 0;

  let builder = admin
    .from("recipes")
    .select("*", { count: "exact" });

  if (query.status !== "all") {
    builder = builder.eq("status", query.status);
  }
  if (query.mode) {
    builder = builder.contains("mode_tags", [query.mode]);
  }
  if (query.slot) {
    builder = builder.contains("slot_types", [query.slot]);
  }
  if (query.source) {
    builder = builder.eq("source", query.source);
  }
  if (query.q) {
    const cleanQ = sanitizeSearchTerm(query.q);
    if (cleanQ.length > 0) {
      builder = builder.or(
        `title_pl.ilike.%${cleanQ}%,title_ua.ilike.%${cleanQ}%`
      );
    }
  }

  switch (query.sort) {
    case "quality_score":
      builder = builder
        .order("quality_score", { ascending: false })
        .order("likes_count", { ascending: false });
      break;
    case "likes":
      builder = builder
        .order("likes_count", { ascending: false })
        .order("quality_score", { ascending: false });
      break;
    case "repeats":
      builder = builder
        .order("repeat_count", { ascending: false })
        .order("quality_score", { ascending: false });
      break;
    case "swap_outs":
      builder = builder
        .order("swap_out_count", { ascending: false })
        .order("updated_at", { ascending: false });
      break;
    case "newest":
    default:
      builder = builder
        .order("updated_at", { ascending: false })
        .order("created_at", { ascending: false });
      break;
  }

  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;
  const { data, count, error } = await builder.range(from, to);

  if (error) {
    throw new Error(`Failed to list recipes: ${error.message}`);
  }

  return {
    recipes: data ?? [],
    totalFiltered: count ?? 0,
    page: query.page,
    limit: query.limit,
    counts: {
      candidates,
      approved,
      archived,
      total: candidates + approved + archived,
    },
  };
}
