-- ============================================================================
-- Migration: 007_shopping_items_staples.sql
-- Description: Allow optional basic store staples (non-flyer estimated items)
--              in public.shopping_items without breaking FK integrity or RLS.
-- ============================================================================

ALTER TABLE public.shopping_items
  ALTER COLUMN deal_id DROP NOT NULL;

ALTER TABLE public.shopping_items
  ADD COLUMN IF NOT EXISTS staple_id TEXT,
  ADD COLUMN IF NOT EXISTS custom_name TEXT,
  ADD COLUMN IF NOT EXISTS custom_package_weight_g INTEGER
    CHECK (custom_package_weight_g IS NULL OR custom_package_weight_g > 0),
  ADD COLUMN IF NOT EXISTS estimated_price_pln NUMERIC(10, 2)
    CHECK (estimated_price_pln IS NULL OR estimated_price_pln >= 0);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'shopping_items_deal_or_custom_check'
      AND conrelid = 'public.shopping_items'::regclass
  ) THEN
    ALTER TABLE public.shopping_items
      ADD CONSTRAINT shopping_items_deal_or_custom_check
      CHECK (
        deal_id IS NOT NULL
        OR (custom_name IS NOT NULL AND char_length(trim(custom_name)) > 0)
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_shopping_items_plan_staple_unique
  ON public.shopping_items (plan_id, staple_id)
  WHERE staple_id IS NOT NULL;
