-- ============================================================================
-- Migration: 008_sprint5_language_and_days.sql
-- Description: Add persisted UI/AI language preference ('pl' | 'ua') to
--              public.user_profiles and ensure meal_plans.days_count allows 1..7.
-- ============================================================================

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'pl'
  CHECK (language IN ('pl', 'ua'));

ALTER TABLE public.meal_plans
  DROP CONSTRAINT IF EXISTS meal_plans_days_count_check;

ALTER TABLE public.meal_plans
  ADD CONSTRAINT meal_plans_days_count_check
  CHECK (days_count BETWEEN 1 AND 7);
