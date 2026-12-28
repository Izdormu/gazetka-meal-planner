-- ============================================================================
-- Migration: 003_table_grants.sql
-- Description: Grant explicit SQL table privileges required by PostgREST
--              alongside the Row Level Security (RLS) policies defined in
--              001_initial_schema.sql and 002_flyer_published_status.sql.
-- ============================================================================

-- Read-only catalog access (RLS restricts rows to status IN ('active', 'published'))
GRANT SELECT ON TABLE public.flyers, public.deals
  TO anon, authenticated;

-- User-owned tables (RLS restricts rows to auth.uid())
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.user_profiles,
  public.meal_plans,
  public.meals,
  public.shopping_items
  TO authenticated;

-- Full server-side access for admin API routes (/api/flyers/publish)
GRANT ALL ON TABLE
  public.flyers,
  public.deals,
  public.user_profiles,
  public.meal_plans,
  public.meals,
  public.shopping_items
  TO service_role;
