-- ============================================================================
-- Migration: 009_ai_task_settings.sql
-- Description: Admin-controlled per-task AI model overrides and model index
--              on ai_usage_logs for Pacific Time RPD cascade tracking.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_task_settings (
  task TEXT PRIMARY KEY CHECK (task IN ('parse_flyer', 'generate_plan', 'swap_meal')),
  override_model TEXT NULL CHECK (override_model IS NULL OR char_length(trim(override_model)) > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_task_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_task_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.ai_task_settings TO service_role;

INSERT INTO public.ai_task_settings (task, override_model)
VALUES
  ('parse_flyer', NULL),
  ('generate_plan', NULL),
  ('swap_meal', NULL)
ON CONFLICT (task) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_model_created_at
  ON public.ai_usage_logs (model, created_at DESC);
