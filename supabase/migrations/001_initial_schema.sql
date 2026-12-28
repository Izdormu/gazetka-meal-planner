-- ============================================================================
-- Migration: 001_initial_schema.sql
-- Description: Initial schema for GazetkaPlan (flyers, deals, user_profiles,
--              meal_plans, meals, shopping_items) with strict RLS policies.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper trigger function: maintain updated_at timestamps
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. FLYERS
-- Weekly promotional flyers from Biedronka and Lidl.
-- ============================================================================
CREATE TABLE public.flyers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store TEXT NOT NULL CHECK (store IN ('biedronka', 'lidl')),
  valid_from DATE NOT NULL,
  valid_to DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT flyers_valid_date_range CHECK (valid_to >= valid_from)
);

CREATE INDEX idx_flyers_store_status_dates
  ON public.flyers (store, status, valid_from, valid_to);

CREATE TRIGGER trg_flyers_updated_at
  BEFORE UPDATE ON public.flyers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 2. DEALS
-- Promotional grocery items extracted from an active flyer.
-- All recipes must strictly draw from active deals (+ salt, pepper, oil, water).
-- ============================================================================
CREATE TABLE public.deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flyer_id UUID NOT NULL REFERENCES public.flyers(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  category TEXT NOT NULL CHECK (char_length(trim(category)) > 0),
  package_weight_g INTEGER NOT NULL CHECK (package_weight_g > 0),
  promo_price_pln NUMERIC(10, 2) NOT NULL CHECK (promo_price_pln >= 0),
  regular_price_pln NUMERIC(10, 2) CHECK (regular_price_pln IS NULL OR regular_price_pln >= 0),
  promo_condition TEXT,
  macros_per_100g JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(macros_per_100g) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_deals_flyer_id ON public.deals (flyer_id);
CREATE INDEX idx_deals_category ON public.deals (category);

CREATE TRIGGER trg_deals_updated_at
  BEFORE UPDATE ON public.deals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. USER PROFILES
-- Per-user preferences for stores, Universal Mode, exclusions, and budget.
-- ============================================================================
CREATE TABLE public.user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  preferred_stores TEXT[] NOT NULL DEFAULT ARRAY['biedronka', 'lidl']::TEXT[]
    CHECK (preferred_stores <@ ARRAY['biedronka', 'lidl']::TEXT[]),
  default_mode TEXT NOT NULL DEFAULT 'budget'
    CHECK (default_mode IN ('high_protein', 'airfryer_15min', 'budget', 'student', 'vegetarian')),
  excluded_ingredients TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  household_size INTEGER NOT NULL DEFAULT 1 CHECK (household_size BETWEEN 1 AND 12),
  weekly_budget_pln NUMERIC(10, 2) CHECK (weekly_budget_pln IS NULL OR weekly_budget_pln > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Auto-create a default profile row whenever a new auth user signs up.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 4. MEAL PLANS
-- Generated multi-day meal plans scoped to a user and a Universal Mode.
-- ============================================================================
CREATE TABLE public.meal_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  days_count INTEGER NOT NULL DEFAULT 5 CHECK (days_count BETWEEN 1 AND 7),
  mode TEXT NOT NULL
    CHECK (mode IN ('high_protein', 'airfryer_15min', 'budget', 'student', 'vegetarian')),
  total_estimated_pln NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (total_estimated_pln >= 0),
  total_saved_pln NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (total_saved_pln >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_meal_plans_user_created_at
  ON public.meal_plans (user_id, created_at DESC);

-- ============================================================================
-- 5. MEALS
-- Individual daily meals belonging to a meal_plan.
-- ============================================================================
CREATE TABLE public.meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.meal_plans(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number BETWEEN 1 AND 7),
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  prep_time_min INTEGER NOT NULL CHECK (prep_time_min > 0),
  recipe_steps JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(recipe_steps) = 'array'),
  ingredients_used JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(ingredients_used) = 'array'),
  macros JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(macros) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_meals_plan_day ON public.meals (plan_id, day_number);

-- ============================================================================
-- 6. SHOPPING ITEMS
-- Aggregated whole-package shopping list for a meal_plan (Zero Waste aware).
-- ============================================================================
CREATE TABLE public.shopping_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.meal_plans(id) ON DELETE CASCADE,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE RESTRICT,
  packages_count INTEGER NOT NULL DEFAULT 1 CHECK (packages_count >= 1),
  aisle_category TEXT NOT NULL CHECK (char_length(trim(aisle_category)) > 0),
  is_bought BOOLEAN NOT NULL DEFAULT false,
  already_at_home BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT shopping_items_plan_deal_unique UNIQUE (plan_id, deal_id)
);

CREATE INDEX idx_shopping_items_plan_aisle
  ON public.shopping_items (plan_id, aisle_category);
CREATE INDEX idx_shopping_items_deal_id
  ON public.shopping_items (deal_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.flyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_items ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- FLYERS policies: read-only access to active flyers for anon & authenticated
-- (writes are restricted to service_role via backend ingestion jobs)
-- ----------------------------------------------------------------------------
CREATE POLICY "Active flyers are readable by all clients"
  ON public.flyers
  FOR SELECT
  TO anon, authenticated
  USING (status = 'active');

-- ----------------------------------------------------------------------------
-- DEALS policies: read-only access to deals belonging to active flyers
-- ----------------------------------------------------------------------------
CREATE POLICY "Deals from active flyers are readable by all clients"
  ON public.deals
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.flyers f
      WHERE f.id = deals.flyer_id
        AND f.status = 'active'
    )
  );

-- ----------------------------------------------------------------------------
-- USER PROFILES policies: strict owner-only access
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can view their own profile"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile"
  ON public.user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own profile"
  ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- MEAL PLANS policies: strict owner-only access
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can view their own meal plans"
  ON public.meal_plans
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own meal plans"
  ON public.meal_plans
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own meal plans"
  ON public.meal_plans
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own meal plans"
  ON public.meal_plans
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- MEALS policies: scoped via parent meal_plans ownership
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can view meals in their own plans"
  ON public.meals
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = meals.plan_id
        AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert meals into their own plans"
  ON public.meals
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = meals.plan_id
        AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update meals in their own plans"
  ON public.meals
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = meals.plan_id
        AND mp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = meals.plan_id
        AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete meals in their own plans"
  ON public.meals
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = meals.plan_id
        AND mp.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- SHOPPING ITEMS policies: scoped via parent meal_plans ownership
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can view shopping items in their own plans"
  ON public.shopping_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = shopping_items.plan_id
        AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert shopping items into their own plans"
  ON public.shopping_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = shopping_items.plan_id
        AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update shopping items in their own plans"
  ON public.shopping_items
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = shopping_items.plan_id
        AND mp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = shopping_items.plan_id
        AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete shopping items in their own plans"
  ON public.shopping_items
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.meal_plans mp
      WHERE mp.id = shopping_items.plan_id
        AND mp.user_id = auth.uid()
    )
  );
