import { z } from "zod";

export const StoreSlugSchema = z.enum(["biedronka", "lidl"]);

export const FlyerStatusSchema = z.enum([
  "draft",
  "active",
  "published",
  "archived",
]);

export const UniversalModeSchema = z.enum([
  "high_protein",
  "airfryer_15min",
  "budget",
  "student",
  "vegetarian",
]);

export const MealTypeSchema = z.enum(["breakfast", "lunch", "dinner", "snack"]);

export const PantryStapleSchema = z.enum(["salt", "pepper", "oil", "water"]);

export const MacrosSchema = z.object({
  kcal: z.number().nonnegative(),
  protein_g: z.number().nonnegative(),
  carbs_g: z.number().nonnegative(),
  fat_g: z.number().nonnegative(),
});

export const DealMacrosPer100gSchema = z.object({
  kcal: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
});

export const ParsedDealSchema = z.object({
  name: z.string().trim().min(1),
  category: z.string().trim().min(1),
  package_weight_g: z.number().int().positive(),
  promo_price_pln: z.number().nonnegative(),
  regular_price_pln: z.number().nonnegative().nullable(),
  promo_condition: z.string().trim().nullable(),
  macros_per_100g: DealMacrosPer100gSchema,
});

export const ParsedFlyerResponseSchema = z.object({
  deals: z.array(ParsedDealSchema).min(1),
});

const IsoDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.");

export const PublishFlyerRequestSchema = z
  .object({
    store: StoreSlugSchema,
    valid_from: IsoDateStringSchema,
    valid_to: IsoDateStringSchema,
    deals: z.array(ParsedDealSchema).min(1),
  })
  .refine((data) => data.valid_to >= data.valid_from, {
    message: "valid_to must be on or after valid_from.",
    path: ["valid_to"],
  });

export const RecipeStepSchema = z.object({
  step_number: z.number().int().positive(),
  instruction: z.string().min(1),
});

/**
 * Enforces Core Product Rule #1 (100% Flyer-Driven):
 * Every meal ingredient must reference an active flyer deal_id OR one of the
 * four allowed basic pantry staples (salt, pepper, oil, water).
 */
export const IngredientUsedSchema = z
  .object({
    deal_id: z.string().uuid().nullable(),
    pantry_staple: PantryStapleSchema.optional(),
    name: z.string().min(1),
    amount_g: z.number().positive(),
  })
  .refine(
    (item) => Boolean(item.deal_id) !== Boolean(item.pantry_staple),
    {
      message:
        "Ingredient must reference either a valid flyer deal_id or a basic pantry staple.",
    }
  );

export const GeneratedMealSchema = z.object({
  day_number: z.number().int().min(1).max(7),
  meal_type: MealTypeSchema,
  title: z.string().min(2),
  prep_time_min: z.number().int().positive(),
  recipe_steps: z.array(RecipeStepSchema).min(1),
  ingredients_used: z.array(IngredientUsedSchema).min(1),
  macros: MacrosSchema,
});

export const GeneratedPlanSchema = z.object({
  days_count: z.number().int().min(1).max(7),
  mode: UniversalModeSchema,
  meals: z.array(GeneratedMealSchema).min(1),
});

export const MagicLinkFormSchema = z.object({
  email: z.string().trim().email(),
});

export const UserProfileFormSchema = z.object({
  preferred_stores: z.array(StoreSlugSchema).min(1),
  default_mode: UniversalModeSchema,
  excluded_ingredients: z.array(z.string().trim().min(1)),
  household_size: z.number().int().min(1).max(12),
  weekly_budget_pln: z.number().positive().nullable(),
});

export type DealMacrosPer100g = z.infer<typeof DealMacrosPer100gSchema>;
export type ParsedDeal = z.infer<typeof ParsedDealSchema>;
export type ParsedFlyerResponse = z.infer<typeof ParsedFlyerResponseSchema>;
export type PublishFlyerRequest = z.infer<typeof PublishFlyerRequestSchema>;
export type GeneratedMeal = z.infer<typeof GeneratedMealSchema>;
export type GeneratedPlan = z.infer<typeof GeneratedPlanSchema>;
export type UserProfileFormValues = z.infer<typeof UserProfileFormSchema>;
