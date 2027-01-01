import type {
  MealPlanRow,
  MealRow,
  ShoppingItemRow,
  StoreSlug,
} from "@/types/database";

export type DealSummary = {
  id: string;
  name: string;
  category: string;
  package_weight_g: number;
  promo_price_pln: number;
  regular_price_pln: number | null;
  promo_condition: string | null;
  store: StoreSlug;
};

export type ActiveFlyerCounts = Record<StoreSlug, number>;
export type ActiveDealCounts = Record<StoreSlug, number>;

export type SavedPlanBundle = {
  plan: MealPlanRow;
  meals: MealRow[];
  shoppingItems: ShoppingItemRow[];
  lowDealsWarning?: boolean;
  targetBudgetPln?: number | null;
};
