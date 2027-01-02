export type StoreSlug = "biedronka" | "lidl";

export type PlanStoreChoice = StoreSlug | "mix";

export type FlyerStatus = "draft" | "active" | "published" | "archived";

export type AppLanguage = "pl" | "ua";

export type PlanMode =
  | "high_protein"
  | "airfryer_15m"
  | "budget"
  | "student"
  | "vege"
  | "lactose_free";

export type UniversalMode = PlanMode | "airfryer_15min" | "vegetarian";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type PantryStaple = "salt" | "pepper" | "oil" | "water";

export type Macros = {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export type DealMacrosPer100g = {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
};

export type RecipeStep = {
  step_number: number;
  instruction: string;
};

export type IngredientUsed = {
  /** References deals.id when sourced from an active flyer; null for basic pantry or store staples. */
  deal_id: string | null;
  pantry_staple?: PantryStaple;
  staple_id?: string | null;
  name: string;
  amount_g: number;
};

export type FlyerRow = {
  id: string;
  store: StoreSlug;
  valid_from: string;
  valid_to: string;
  status: FlyerStatus;
  created_at: string;
  updated_at: string;
};

export type DealRow = {
  id: string;
  flyer_id: string;
  name: string;
  category: string;
  package_weight_g: number;
  promo_price_pln: number;
  regular_price_pln: number | null;
  promo_condition: string | null;
  macros_per_100g: DealMacrosPer100g;
  ingredient_key?: string | null;
  created_at: string;
  updated_at: string;
};

export type UserProfileRow = {
  user_id: string;
  preferred_stores: StoreSlug[];
  default_mode: UniversalMode;
  excluded_ingredients: string[];
  household_size: number;
  weekly_budget_pln: number | null;
  language: AppLanguage;
  created_at: string;
  updated_at: string;
};

export type MealPlanRow = {
  id: string;
  user_id: string;
  days_count: number;
  mode: UniversalMode;
  total_estimated_pln: number;
  total_saved_pln: number;
  created_at: string;
};

export type MealRow = {
  id: string;
  plan_id: string;
  day_number: number;
  meal_type: MealType;
  title: string;
  prep_time_min: number;
  recipe_steps: RecipeStep[];
  ingredients_used: IngredientUsed[];
  macros: Macros;
  recipe_id?: string | null;
  created_at: string;
};

export type ShoppingItemRow = {
  id: string;
  plan_id: string;
  deal_id: string | null;
  staple_id: string | null;
  custom_name: string | null;
  custom_package_weight_g: number | null;
  estimated_price_pln: number | null;
  packages_count: number;
  aisle_category: string;
  is_bought: boolean;
  already_at_home: boolean;
  is_manual: boolean;
  created_at: string;
};

export type AiUsageAction =
  | "parse_flyer"
  | "generate_plan"
  | "swap_meal"
  | (string & {});

export type AiUsageLogRow = {
  id: string;
  user_id: string | null;
  action: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  created_at: string;
};

export type AiTaskType = "parse_flyer" | "generate_plan" | "swap_meal";

export type AiTaskSettingRow = {
  task: AiTaskType;
  override_model: string | null;
  updated_at: string;
};

export type AiModelLimitRow = {
  model: string;
  daily_rpd_limit: number | null;
  used_offset: number;
  used_offset_pt_date: string | null;
  updated_at: string;
};

export type RecipeStatus = "candidate" | "approved" | "archived";

export type RecipeSource = "seed" | "ai_promoted" | "admin";

export type CookMethod = "pan" | "oven" | "airfryer" | "pot" | "no_cook";

export type RecipeIngredientRole = "main" | "carb" | "veg" | "pantry";

export type RecipeVoteValue = -1 | 1;

export type RecipeIngredient = {
  ingredient_key: string;
  name_sample?: string;
  amount_g: number;
  role: RecipeIngredientRole;
  optional?: boolean;
};

export type RecipeRow = {
  id: string;
  slug: string;
  status: RecipeStatus;
  source: RecipeSource;
  title_pl: string | null;
  title_ua: string | null;
  steps_pl: RecipeStep[];
  steps_ua: RecipeStep[];
  slot_types: MealType[];
  mode_tags: PlanMode[];
  prep_time_min: number | null;
  cook_method: CookMethod | null;
  allergen_flags: string[];
  ingredients: RecipeIngredient[];
  fingerprint: string;
  likes_count: number;
  dislikes_count: number;
  repeat_count: number;
  swap_out_count: number;
  quality_score: number;
  created_by_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type RecipeFeedbackRow = {
  user_id: string;
  recipe_id: string;
  vote: RecipeVoteValue;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      flyers: {
        Row: FlyerRow;
        Insert: {
          id?: string;
          store: StoreSlug;
          valid_from: string;
          valid_to: string;
          status?: FlyerStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store?: StoreSlug;
          valid_from?: string;
          valid_to?: string;
          status?: FlyerStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      deals: {
        Row: DealRow;
        Insert: {
          id?: string;
          flyer_id: string;
          name: string;
          category: string;
          package_weight_g: number;
          promo_price_pln: number;
          regular_price_pln?: number | null;
          promo_condition?: string | null;
          macros_per_100g?: DealMacrosPer100g;
          ingredient_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          flyer_id?: string;
          name?: string;
          category?: string;
          package_weight_g?: number;
          promo_price_pln?: number;
          regular_price_pln?: number | null;
          promo_condition?: string | null;
          macros_per_100g?: DealMacrosPer100g;
          ingredient_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "deals_flyer_id_fkey";
            columns: ["flyer_id"];
            isOneToOne: false;
            referencedRelation: "flyers";
            referencedColumns: ["id"];
          },
        ];
      };
      user_profiles: {
        Row: UserProfileRow;
        Insert: {
          user_id: string;
          preferred_stores?: StoreSlug[];
          default_mode?: UniversalMode;
          excluded_ingredients?: string[];
          household_size?: number;
          weekly_budget_pln?: number | null;
          language?: AppLanguage;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          preferred_stores?: StoreSlug[];
          default_mode?: UniversalMode;
          excluded_ingredients?: string[];
          household_size?: number;
          weekly_budget_pln?: number | null;
          language?: AppLanguage;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      meal_plans: {
        Row: MealPlanRow;
        Insert: {
          id?: string;
          user_id: string;
          days_count?: number;
          mode: UniversalMode;
          total_estimated_pln?: number;
          total_saved_pln?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          days_count?: number;
          mode?: UniversalMode;
          total_estimated_pln?: number;
          total_saved_pln?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      meals: {
        Row: MealRow;
        Insert: {
          id?: string;
          plan_id: string;
          day_number: number;
          meal_type: MealType;
          title: string;
          prep_time_min: number;
          recipe_steps?: RecipeStep[];
          ingredients_used?: IngredientUsed[];
          macros?: Macros;
          recipe_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          plan_id?: string;
          day_number?: number;
          meal_type?: MealType;
          title?: string;
          prep_time_min?: number;
          recipe_steps?: RecipeStep[];
          ingredients_used?: IngredientUsed[];
          macros?: Macros;
          recipe_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meals_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "meal_plans";
            referencedColumns: ["id"];
          },
        ];
      };
      shopping_items: {
        Row: ShoppingItemRow;
        Insert: {
          id?: string;
          plan_id: string;
          deal_id?: string | null;
          staple_id?: string | null;
          custom_name?: string | null;
          custom_package_weight_g?: number | null;
          estimated_price_pln?: number | null;
          packages_count?: number;
          aisle_category: string;
          is_bought?: boolean;
          already_at_home?: boolean;
          is_manual?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          plan_id?: string;
          deal_id?: string | null;
          staple_id?: string | null;
          custom_name?: string | null;
          custom_package_weight_g?: number | null;
          estimated_price_pln?: number | null;
          packages_count?: number;
          aisle_category?: string;
          is_bought?: boolean;
          already_at_home?: boolean;
          is_manual?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shopping_items_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "meal_plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shopping_items_deal_id_fkey";
            columns: ["deal_id"];
            isOneToOne: false;
            referencedRelation: "deals";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_usage_logs: {
        Row: AiUsageLogRow;
        Insert: {
          id?: string;
          user_id?: string | null;
          action: string;
          model: string;
          input_tokens?: number;
          output_tokens?: number;
          total_tokens?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          action?: string;
          model?: string;
          input_tokens?: number;
          output_tokens?: number;
          total_tokens?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      ai_task_settings: {
        Row: AiTaskSettingRow;
        Insert: {
          task: AiTaskType;
          override_model?: string | null;
          updated_at?: string;
        };
        Update: {
          task?: AiTaskType;
          override_model?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_model_limits: {
        Row: AiModelLimitRow;
        Insert: {
          model: string;
          daily_rpd_limit?: number | null;
          used_offset?: number;
          used_offset_pt_date?: string | null;
          updated_at?: string;
        };
        Update: {
          model?: string;
          daily_rpd_limit?: number | null;
          used_offset?: number;
          used_offset_pt_date?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      recipes: {
        Row: RecipeRow;
        Insert: {
          id?: string;
          slug: string;
          status?: RecipeStatus;
          source?: RecipeSource;
          title_pl?: string | null;
          title_ua?: string | null;
          steps_pl?: RecipeStep[];
          steps_ua?: RecipeStep[];
          slot_types?: MealType[];
          mode_tags?: PlanMode[];
          prep_time_min?: number | null;
          cook_method?: CookMethod | null;
          allergen_flags?: string[];
          ingredients?: RecipeIngredient[];
          fingerprint: string;
          likes_count?: number;
          dislikes_count?: number;
          repeat_count?: number;
          swap_out_count?: number;
          quality_score?: number;
          created_by_user_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          status?: RecipeStatus;
          source?: RecipeSource;
          title_pl?: string | null;
          title_ua?: string | null;
          steps_pl?: RecipeStep[];
          steps_ua?: RecipeStep[];
          slot_types?: MealType[];
          mode_tags?: PlanMode[];
          prep_time_min?: number | null;
          cook_method?: CookMethod | null;
          allergen_flags?: string[];
          ingredients?: RecipeIngredient[];
          fingerprint?: string;
          likes_count?: number;
          dislikes_count?: number;
          repeat_count?: number;
          swap_out_count?: number;
          quality_score?: number;
          created_by_user_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      recipe_feedback: {
        Row: RecipeFeedbackRow;
        Insert: {
          user_id: string;
          recipe_id: string;
          vote: RecipeVoteValue;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          recipe_id?: string;
          vote?: RecipeVoteValue;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_feedback_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      recompute_recipe_score: {
        Args: {
          p_recipe_id: string;
        };
        Returns: {
          likes_count: number;
          dislikes_count: number;
          quality_score: number;
        }[];
      };
      increment_recipe_counter: {
        Args: {
          p_recipe_id: string;
          p_column: "repeat_count" | "swap_out_count";
        };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
