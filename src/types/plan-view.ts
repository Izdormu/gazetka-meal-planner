import type {
  MealPlanRow,
  MealRow,
  RecipeVoteValue,
  ShoppingItemRow,
  StoreSlug,
} from "@/types/database";

export type MealView = MealRow & {
  user_vote?: RecipeVoteValue | null;
  is_community_hit?: boolean;
};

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

export type GenerationSource = "library" | "hybrid" | "ai";

export type SavedPlanBundle = {
  plan: MealPlanRow;
  meals: MealView[];
  shoppingItems: ShoppingItemRow[];
  lowDealsWarning?: boolean;
  targetBudgetPln?: number | null;
  generationSource?: GenerationSource;
};
