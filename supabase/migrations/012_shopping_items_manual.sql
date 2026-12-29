-- ============================================================================
-- Migration: 012_shopping_items_manual.sql
-- Description: Support manual standalone promotional items (fruits, snacks,
--              extra flyer deals) in public.shopping_items without being
--              overwritten by Smart Swap or Cook for 2 Days recalculations.
-- ============================================================================

ALTER TABLE public.shopping_items
  ADD COLUMN IF NOT EXISTS is_manual BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_shopping_items_plan_manual
  ON public.shopping_items (plan_id, is_manual);
