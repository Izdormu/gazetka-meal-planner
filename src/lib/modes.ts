import type { PlanMode } from "@/types/database";

export const PLAN_MODES: readonly PlanMode[] = [
  "budget",
  "high_protein",
  "airfryer_15m",
  "student",
  "vege",
  "lactose_free",
] as const;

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
