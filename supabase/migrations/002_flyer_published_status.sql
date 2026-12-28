-- ============================================================================
-- Migration: 002_flyer_published_status.sql
-- Description: Allow 'published' flyer status for Sprint 2 Admin publishing
--              and expose both 'active' and 'published' flyers/deals via RLS.
-- ============================================================================

-- 1. Extend flyers.status CHECK constraint to allow 'published'.
ALTER TABLE public.flyers
  DROP CONSTRAINT IF EXISTS flyers_status_check;

ALTER TABLE public.flyers
  ADD CONSTRAINT flyers_status_check
  CHECK (status IN ('draft', 'active', 'published', 'archived'));

-- 2. Update public read policies to include 'published' flyers and their deals.
DROP POLICY IF EXISTS "Active flyers are readable by all clients"
  ON public.flyers;

CREATE POLICY "Active flyers are readable by all clients"
  ON public.flyers
  FOR SELECT
  TO anon, authenticated
  USING (status IN ('active', 'published'));

DROP POLICY IF EXISTS "Deals from active flyers are readable by all clients"
  ON public.deals;

CREATE POLICY "Deals from active flyers are readable by all clients"
  ON public.deals
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.flyers f
      WHERE f.id = deals.flyer_id
        AND f.status IN ('active', 'published')
    )
  );
