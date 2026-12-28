-- ============================================================================
-- Migration: 005_expand_meal_plan_modes.sql
-- Description: Non-destructively expand mode CHECK constraints on meal_plans
--              and user_profiles to support Sprint 3 presets alongside legacy
--              Sprint 1 aliases.
-- ============================================================================

ALTER TABLE public.meal_plans
  DROP CONSTRAINT IF EXISTS meal_plans_mode_check;

ALTER TABLE public.meal_plans
  ADD CONSTRAINT meal_plans_mode_check
  CHECK (
    mode IN (
      'high_protein',
      'airfryer_15m',
      'airfryer_15min',
      'budget',
      'student',
      'vege',
      'vegetarian',
      'lactose_free'
    )
  );

ALTER TABLE public.user_profiles
  DROP CONSTRAINT IF EXISTS user_profiles_default_mode_check;

ALTER TABLE public.user_profiles
  ADD CONSTRAINT user_profiles_default_mode_check
  CHECK (
    default_mode IN (
      'high_protein',
      'airfryer_15m',
      'airfryer_15min',
      'budget',
      'student',
      'vege',
      'vegetarian',
      'lactose_free'
    )
  );
