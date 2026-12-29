import type { PlanMode } from "@/types/database";

export const PLAN_MODES: readonly PlanMode[] = [
  "budget",
  "high_protein",
  "airfryer_15m",
  "student",
  "vege",
  "lactose_free",
] as const;

export const MODE_INSTRUCTIONS: Record<PlanMode, string> = {
  high_protein:
    "Prioritize high-protein meals (aim for >= 30g protein per serving where flyer deals allow) using meats, fish, eggs, dairy, and legumes.",
  airfryer_15m:
    "Every meal MUST have prep_time_min <= 15. For lunches and dinners, use AirFryer-friendly recipes with thin-sliced, diced, or bite-sized portions of raw meat/poultry/vegetables so they cook thoroughly in 10–15 min. For breakfasts and light meals, quick cold/no-cook options (e.g., sandwiches, yogurt with fruit, cottage cheese bowls) are explicitly encouraged.",
  budget:
    "Minimize total receipt cost by selecting the cheapest calorie/nutrient-dense deals and aggressively reusing the same packages.",
  student:
    "Keep recipes extremely simple (max 3-4 short steps), minimal equipment (one pan/pot or no-cook), low cost, and quick prep.",
  vege:
    "STRICTLY vegetarian: NEVER use meat, poultry, or fish deals. Use vegetables, dairy, eggs, grains, and legumes only.",
  lactose_free:
    "STRICTLY lactose-free: avoid milk, cream, standard yogurt, soft cheeses, and lactose-containing dairy unless explicitly labeled lactose-free ('bez laktozy').",
};

export function normalizePlanMode(mode: string | null | undefined): PlanMode {
  switch (mode) {
    case "high_protein":
    case "airfryer_15m":
    case "budget":
    case "student":
    case "vege":
    case "lactose_free":
      return mode;
    case "airfryer_15min":
      return "airfryer_15m";
    case "vegetarian":
      return "vege";
    default:
      return "budget";
  }
}
