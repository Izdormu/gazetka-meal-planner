-- ============================================================================
-- Migration: 011_ai_model_used_offset.sql
-- Description: Allow admin-adjusted today's used RPD count (Pacific Time day
--              offset that auto-resets at 00:00 PT) alongside optional custom
--              daily RPD limits in public.ai_model_limits.
-- ============================================================================

ALTER TABLE public.ai_model_limits
  ALTER COLUMN daily_rpd_limit DROP NOT NULL;

ALTER TABLE public.ai_model_limits
  ADD COLUMN IF NOT EXISTS used_offset INTEGER NOT NULL DEFAULT 0
    CHECK (used_offset >= -1000000 AND used_offset <= 1000000),
  ADD COLUMN IF NOT EXISTS used_offset_pt_date TEXT NULL
    CHECK (used_offset_pt_date IS NULL OR used_offset_pt_date ~ '^\d{4}-\d{2}-\d{2}$');
