import { BREAKFAST_RECIPES } from "./breakfasts";
import { FISH_VEGE_RECIPES } from "./mains-fish-vege";
import { POULTRY_MEAT_RECIPES } from "./mains-poultry-meat";
import { SNACK_SIDE_RECIPES } from "./snacks-sides";
import type { SeedRecipeRecord } from "./types";

export type { SeedRecipeRecord, SeedRecipeSpec } from "./types";

export const SEED_RECIPES: readonly SeedRecipeRecord[] = [
  ...BREAKFAST_RECIPES,
  ...POULTRY_MEAT_RECIPES,
  ...FISH_VEGE_RECIPES,
  ...SNACK_SIDE_RECIPES,
];
