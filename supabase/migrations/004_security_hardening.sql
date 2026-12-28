-- ============================================================================
-- Migration: 004_security_hardening.sql
-- Description: Revoke unused default SQL privileges from anon/authenticated
--              and pin search_path on set_updated_at() trigger function.
-- ============================================================================

REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.flyers,
  public.deals,
  public.user_profiles,
  public.meal_plans,
  public.meals,
  public.shopping_items
  FROM anon, authenticated;

ALTER FUNCTION public.set_updated_at() SET search_path = '';
