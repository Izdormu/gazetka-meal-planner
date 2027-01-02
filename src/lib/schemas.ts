import { z } from "zod";
import {
  evaluatePlanBudget,
  EXCLUSION_TERM_REGEX,
  MAX_DAYS,
  MAX_EXCLUSIONS_COUNT,
  MAX_HOUSEHOLD_SIZE,
  MAX_INGREDIENT_AMOUNT_G,
  MAX_PLAN_BUDGET_PLN,
  MIN_DAYS,
  MIN_EXCLUSION_LENGTH,
  MAX_EXCLUSION_LENGTH,
  MIN_HOUSEHOLD_SIZE,
  MIN_PROFILE_BUDGET_PLN,
} from "./plan-validation";

export const StoreSlugSchema = z.enum(["biedronka", "lidl"]);

export const PlanStoreChoiceSchema = z.enum(["biedronka", "lidl", "mix"]);

export const FlyerStatusSchema = z.enum([
  "draft",
  "active",
  "published",
  "archived",
]);

export const PlanModeSchema = z.enum([
  "high_protein",
  "airfryer_15m",
  "budget",
  "student",
  "vege",
  "lactose_free",
]);

export const UniversalModeSchema = z.enum([
  "high_protein",
  "airfryer_15m",
  "airfryer_15min",
  "budget",
  "student",
  "vege",
  "vegetarian",
  "lactose_free",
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

export const UpdateFlyerDatesSchema = z
  .object({
    store: StoreSlugSchema.optional(),
    valid_from: IsoDateStringSchema,
    valid_to: IsoDateStringSchema,
  })
  .refine((data) => data.valid_to >= data.valid_from, {
    message: "valid_to must be on or after valid_from.",
    path: ["valid_to"],
  });

export const UpdateFlyerSchema = UpdateFlyerDatesSchema;

export const RecipeStepSchema = z.object({
  step_number: z.number().int().positive(),
  instruction: z.string().trim().min(1),
});

/**
 * Enforces Core Product Rule #1 (100% Flyer-Driven by default, or optional
 * static basic store staples when include_staples is enabled):
 * Every meal ingredient must reference EXACTLY ONE of:
 * - an active flyer deal_id,
 * - one of the four allowed basic pantry staples (salt, pepper, oil, water), or
 * - an allowed static store staple_id (only permitted when include_staples=true).
 */
export const IngredientUsedSchema = z
  .object({
    deal_id: z.string().uuid().nullable(),
    pantry_staple: PantryStapleSchema.nullable().optional(),
    staple_id: z.string().trim().min(1).nullable().optional(),
    name: z.string().trim().min(1),
    amount_g: z.number().finite().positive().max(MAX_INGREDIENT_AMOUNT_G),
  })
  .refine(
    (item) =>
      [
        Boolean(item.deal_id),
        Boolean(item.pantry_staple),
        Boolean(item.staple_id),
      ].filter(Boolean).length === 1,
    {
      message:
        "Ingredient must reference exactly one of deal_id, pantry_staple, or staple_id.",
    }
  );

export const GeneratedMealSchema = z.object({
  day_number: z.number().int().min(MIN_DAYS).max(MAX_DAYS),
  meal_type: MealTypeSchema,
  title: z.string().trim().min(2),
  prep_time_min: z.number().int().positive(),
  recipe_steps: z.array(RecipeStepSchema).min(1),
  ingredients_used: z.array(IngredientUsedSchema).min(1),
  macros: MacrosSchema,
});

export const GeneratedPlanOutputSchema = z.object({
  meals: z.array(GeneratedMealSchema).min(1),
});

export const GeneratedPlanSchema = z.object({
  days_count: z.number().int().min(MIN_DAYS).max(MAX_DAYS),
  mode: UniversalModeSchema,
  meals: z.array(GeneratedMealSchema).min(1),
});

export const AppLanguageSchema = z.enum(["pl", "ua"]);

export const SanitizedExclusionSchema = z
  .string()
  .trim()
  .min(MIN_EXCLUSION_LENGTH)
  .max(MAX_EXCLUSION_LENGTH)
  .regex(EXCLUSION_TERM_REGEX, "Invalid exclusion characters.");

export const GeneratePlanRequestSchema = z
  .object({
    store: PlanStoreChoiceSchema,
    days_count: z.number().int().min(MIN_DAYS).max(MAX_DAYS),
    household_size: z.number().int().min(MIN_HOUSEHOLD_SIZE).max(MAX_HOUSEHOLD_SIZE),
    weekly_budget_pln: z
      .number()
      .finite()
      .positive()
      .max(MAX_PLAN_BUDGET_PLN)
      .nullable(),
    mode: PlanModeSchema,
    excluded_ingredients: z
      .array(SanitizedExclusionSchema)
      .max(MAX_EXCLUSIONS_COUNT)
      .default([]),
    include_staples: z.boolean().default(false),
    language: AppLanguageSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const budgetEval = evaluatePlanBudget({
      budgetPln: data.weekly_budget_pln,
      daysCount: data.days_count,
      householdSize: data.household_size,
      mode: data.mode,
    });
    if (
      budgetEval.status === "invalid" ||
      budgetEval.status === "too_low" ||
      budgetEval.status === "too_high"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["weekly_budget_pln"],
        message:
          budgetEval.status === "too_low"
            ? `Budget too low (minimum ${budgetEval.minRequiredPln} PLN for selected plan).`
            : budgetEval.status === "too_high"
              ? `Budget too high (maximum ${budgetEval.maxAllowedPln} PLN for selected plan).`
              : "Invalid budget value.",
      });
    }
  });

export const UpdateShoppingItemSchema = z
  .object({
    is_bought: z.boolean().optional(),
    already_at_home: z.boolean().optional(),
    packages_count: z.number().int().min(1).max(20).optional(),
  })
  .refine(
    (value) =>
      value.is_bought !== undefined ||
      value.already_at_home !== undefined ||
      value.packages_count !== undefined,
    { message: "Provide at least one updatable field." }
  );

export const AddManualShoppingItemSchema = z.object({
  planId: z.string().uuid(),
  dealId: z.string().uuid(),
  packagesCount: z.number().int().min(1).max(20).optional().default(1),
});

export const SwapMealStrategySchema = z.enum(["auto", "library", "ai"]);

export const SwapMealRequestSchema = z.object({
  plan_id: z.string().uuid(),
  meal_id: z.string().uuid(),
  language: AppLanguageSchema.optional(),
  strategy: SwapMealStrategySchema.optional().default("auto"),
});

export const CookTwoDaysRequestSchema = z.object({
  plan_id: z.string().uuid(),
  meal_id: z.string().uuid(),
});

export const MealFeedbackRequestSchema = z.object({
  vote: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
});

export const SwappedMealOutputSchema = z.object({
  meal: GeneratedMealSchema,
});

export const MagicLinkFormSchema = z.object({
  email: z.string().trim().email(),
});

export const UserProfileFormSchema = z.object({
  preferred_stores: z.array(StoreSlugSchema).min(1),
  default_mode: UniversalModeSchema,
  excluded_ingredients: z
    .array(SanitizedExclusionSchema)
    .max(MAX_EXCLUSIONS_COUNT),
  household_size: z
    .number()
    .int()
    .min(MIN_HOUSEHOLD_SIZE)
    .max(MAX_HOUSEHOLD_SIZE),
  weekly_budget_pln: z
    .number()
    .finite()
    .min(MIN_PROFILE_BUDGET_PLN)
    .max(MAX_PLAN_BUDGET_PLN)
    .nullable(),
  language: AppLanguageSchema.optional(),
});

export const AiTaskSchema = z.enum([
  "parse_flyer",
  "generate_plan",
  "swap_meal",
]);

export const UpdateAiTaskSettingSchema = z.object({
  task: AiTaskSchema,
  override_model: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-zA-Z0-9._-]+$/, "Invalid model ID")
    .nullable(),
});

export const UpdateAiModelLimitSchema = z
  .object({
    model: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[a-zA-Z0-9._-]+$/, "Invalid model ID"),
    daily_rpd_limit: z.number().int().min(1).max(1_000_000).nullable().optional(),
    used_today: z.number().int().min(0).max(1_000_000).nullable().optional(),
    reset: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.reset === true ||
      v.daily_rpd_limit !== undefined ||
      v.used_today !== undefined,
    { message: "Provide daily_rpd_limit, used_today, or reset." }
  );

export const RecipeStatusSchema = z.enum(["candidate", "approved", "archived"]);

export const RecipeSourceSchema = z.enum(["seed", "ai_promoted", "admin"]);

export const CookMethodSchema = z.enum([
  "pan",
  "oven",
  "airfryer",
  "pot",
  "no_cook",
]);

export const RecipeIngredientRoleSchema = z.enum([
  "main",
  "carb",
  "veg",
  "pantry",
]);

export const RecipeIngredientSchema = z.object({
  ingredient_key: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9_]+$/, "Use lowercase letters, digits, and underscores."),
  name_sample: z.string().trim().max(120).optional(),
  amount_g: z.number().int().min(1).max(2000),
  role: RecipeIngredientRoleSchema,
  optional: z.boolean().optional(),
});

export const AdminRecipesSortSchema = z.enum([
  "newest",
  "quality_score",
  "likes",
  "repeats",
  "swap_outs",
]);

export const AdminRecipesQuerySchema = z.object({
  status: z.enum(["all", "candidate", "approved", "archived"]).default("all"),
  mode: PlanModeSchema.optional(),
  slot: MealTypeSchema.optional(),
  source: RecipeSourceSchema.optional(),
  q: z.string().trim().max(80).optional(),
  sort: AdminRecipesSortSchema.default("newest"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export const AdminCreateRecipeSchema = z.object({
  title_pl: z.string().trim().max(160).nullable().optional(),
  title_ua: z.string().trim().max(160).nullable().optional(),
  steps_pl: z.array(RecipeStepSchema).max(12).optional().default([]),
  steps_ua: z.array(RecipeStepSchema).max(12).optional().default([]),
  slot_types: z.array(MealTypeSchema).min(1).max(4),
  mode_tags: z.array(PlanModeSchema).max(6).optional().default([]),
  prep_time_min: z.number().int().min(1).max(240).nullable().optional(),
  cook_method: CookMethodSchema.nullable().optional(),
  allergen_flags: z.array(z.string().trim().min(1).max(40)).max(12).optional().default([]),
  ingredients: z.array(RecipeIngredientSchema).min(1).max(40),
  status: RecipeStatusSchema.optional().default("candidate"),
});

export const AdminUpdateRecipeSchema = z
  .object({
    title_pl: z.string().trim().max(160).nullable().optional(),
    title_ua: z.string().trim().max(160).nullable().optional(),
    steps_pl: z.array(RecipeStepSchema).max(12).optional(),
    steps_ua: z.array(RecipeStepSchema).max(12).optional(),
    slot_types: z.array(MealTypeSchema).max(4).optional(),
    mode_tags: z.array(PlanModeSchema).max(6).optional(),
    prep_time_min: z.number().int().min(1).max(240).nullable().optional(),
    cook_method: CookMethodSchema.nullable().optional(),
    allergen_flags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
    ingredients: z.array(RecipeIngredientSchema).max(40).optional(),
    status: RecipeStatusSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update.",
  });

export type DealMacrosPer100g = z.infer<typeof DealMacrosPer100gSchema>;
export type ParsedDeal = z.infer<typeof ParsedDealSchema>;
export type ParsedFlyerResponse = z.infer<typeof ParsedFlyerResponseSchema>;
export type PublishFlyerRequest = z.infer<typeof PublishFlyerRequestSchema>;
export type UpdateFlyerDatesInput = z.infer<typeof UpdateFlyerDatesSchema>;
export type GeneratePlanRequest = z.infer<typeof GeneratePlanRequestSchema>;
export type GeneratedPlanOutput = z.infer<typeof GeneratedPlanOutputSchema>;
export type GeneratedMeal = z.infer<typeof GeneratedMealSchema>;
export type GeneratedPlan = z.infer<typeof GeneratedPlanSchema>;
export type UpdateShoppingItemInput = z.infer<typeof UpdateShoppingItemSchema>;
export type AddManualShoppingItemInput = z.infer<
  typeof AddManualShoppingItemSchema
>;
export type SwapMealRequest = z.infer<typeof SwapMealRequestSchema>;
export type CookTwoDaysRequest = z.infer<typeof CookTwoDaysRequestSchema>;
export type MealFeedbackRequest = z.infer<typeof MealFeedbackRequestSchema>;
export type SwappedMealOutput = z.infer<typeof SwappedMealOutputSchema>;
export type UserProfileFormValues = z.infer<typeof UserProfileFormSchema>;
export type AiTaskInput = z.infer<typeof AiTaskSchema>;
export type UpdateAiTaskSettingInput = z.infer<
  typeof UpdateAiTaskSettingSchema
>;
export type UpdateAiModelLimitInput = z.infer<typeof UpdateAiModelLimitSchema>;
export type AdminRecipesSort = z.infer<typeof AdminRecipesSortSchema>;
export type AdminRecipesQuery = z.infer<typeof AdminRecipesQuerySchema>;
export type AdminCreateRecipeInput = z.infer<typeof AdminCreateRecipeSchema>;
export type AdminUpdateRecipeInput = z.infer<typeof AdminUpdateRecipeSchema>;
