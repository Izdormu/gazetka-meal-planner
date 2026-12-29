-- ============================================================================
-- Migration: 010_ai_model_limits.sql
-- Description: Admin-editable daily RPD limits per AI model overriding static
--              MODEL_DAILY_RPD_LIMITS defaults. Accessible via service_role only.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_model_limits (
  model TEXT PRIMARY KEY CHECK (char_length(trim(model)) > 0),
  daily_rpd_limit INTEGER NOT NULL CHECK (daily_rpd_limit >= 1 AND daily_rpd_limit <= 1000000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_model_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_model_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.ai_model_limits TO service_role;
