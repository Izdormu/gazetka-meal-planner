-- ============================================================================
-- Migration: 013_recipes_and_feedback.sql
-- Description: Recipe library foundation (Stage 1): public.recipes,
--              public.recipe_feedback, additive deals.ingredient_key and
--              meals.recipe_id columns, strict RLS, and atomic server-only
--              RPC helpers for Bayesian quality scoring and implicit signals.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. RECIPES
-- Stores curated seeds, admin recipes, and auto-captured AI candidates.
-- Candidates may start in a single language (PL or UA).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL CHECK (char_length(trim(slug)) > 0),
  status TEXT NOT NULL DEFAULT 'candidate'
    CHECK (status IN ('candidate', 'approved', 'archived')),
  source TEXT NOT NULL DEFAULT 'ai_promoted'
    CHECK (source IN ('seed', 'ai_promoted', 'admin')),
  title_pl TEXT CHECK (title_pl IS NULL OR char_length(trim(title_pl)) > 0),
  title_ua TEXT CHECK (title_ua IS NULL OR char_length(trim(title_ua)) > 0),
  CONSTRAINT recipes_at_least_one_title CHECK (num_nonnulls(title_pl, title_ua) >= 1),
  steps_pl JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(steps_pl) = 'array'),
  steps_ua JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(steps_ua) = 'array'),
  slot_types TEXT[] NOT NULL DEFAULT '{}'::TEXT[]
    CHECK (slot_types <@ ARRAY['breakfast', 'lunch', 'dinner', 'snack']::TEXT[]),
  mode_tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[]
    CHECK (mode_tags <@ ARRAY['budget', 'high_protein', 'airfryer_15m', 'student', 'vege', 'lactose_free']::TEXT[]),
  prep_time_min INTEGER
    CHECK (prep_time_min IS NULL OR (prep_time_min >= 1 AND prep_time_min <= 240)),
  cook_method TEXT
    CHECK (cook_method IS NULL OR cook_method IN ('pan', 'oven', 'airfryer', 'pot', 'no_cook')),
  allergen_flags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(ingredients) = 'array'),
  fingerprint TEXT UNIQUE NOT NULL CHECK (char_length(trim(fingerprint)) > 0),
  likes_count INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  dislikes_count INTEGER NOT NULL DEFAULT 0 CHECK (dislikes_count >= 0),
  repeat_count INTEGER NOT NULL DEFAULT 0 CHECK (repeat_count >= 0),
  swap_out_count INTEGER NOT NULL DEFAULT 0 CHECK (swap_out_count >= 0),
  quality_score NUMERIC(5, 4) NOT NULL DEFAULT 0.6500
    CHECK (quality_score >= 0 AND quality_score <= 1),
  created_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recipes_status
  ON public.recipes (status);

CREATE INDEX IF NOT EXISTS idx_recipes_quality_score
  ON public.recipes (quality_score DESC);

CREATE INDEX IF NOT EXISTS idx_recipes_slot_types_gin
  ON public.recipes USING GIN (slot_types);

CREATE INDEX IF NOT EXISTS idx_recipes_mode_tags_gin
  ON public.recipes USING GIN (mode_tags);

DROP TRIGGER IF EXISTS trg_recipes_updated_at ON public.recipes;
CREATE TRIGGER trg_recipes_updated_at
  BEFORE UPDATE ON public.recipes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. RECIPE FEEDBACK
-- Per-user thumbs up (+1) / thumbs down (-1) votes linked to recipes.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recipe_feedback (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  vote SMALLINT NOT NULL CHECK (vote IN (-1, 1)),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, recipe_id)
);

CREATE INDEX IF NOT EXISTS idx_recipe_feedback_recipe_id
  ON public.recipe_feedback (recipe_id);

DROP TRIGGER IF EXISTS trg_recipe_feedback_updated_at ON public.recipe_feedback;
CREATE TRIGGER trg_recipe_feedback_updated_at
  BEFORE UPDATE ON public.recipe_feedback
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. ADDITIVE COLUMNS ON EXISTING TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS ingredient_key TEXT;

CREATE INDEX IF NOT EXISTS idx_deals_ingredient_key
  ON public.deals (ingredient_key)
  WHERE ingredient_key IS NOT NULL;

ALTER TABLE public.meals
  ADD COLUMN IF NOT EXISTS recipe_id UUID REFERENCES public.recipes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_meals_recipe_id
  ON public.meals (recipe_id)
  WHERE recipe_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY & GRANTS
-- All writes go strictly through server-side service_role API routes.
-- ----------------------------------------------------------------------------
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.recipes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.recipes TO anon, authenticated;
GRANT ALL ON TABLE public.recipes TO service_role;

DROP POLICY IF EXISTS recipes_select_approved ON public.recipes;
CREATE POLICY recipes_select_approved
  ON public.recipes
  FOR SELECT
  TO anon, authenticated
  USING (status = 'approved');

DROP POLICY IF EXISTS recipes_select_own_linked ON public.recipes;
CREATE POLICY recipes_select_own_linked
  ON public.recipes
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.recipe_feedback rf
      WHERE rf.recipe_id = recipes.id
        AND rf.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.meals m
      JOIN public.meal_plans mp ON mp.id = m.plan_id
      WHERE m.recipe_id = recipes.id
        AND mp.user_id = auth.uid()
    )
  );

ALTER TABLE public.recipe_feedback ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.recipe_feedback FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.recipe_feedback TO authenticated;
GRANT ALL ON TABLE public.recipe_feedback TO service_role;

DROP POLICY IF EXISTS recipe_feedback_select_own ON public.recipe_feedback;
CREATE POLICY recipe_feedback_select_own
  ON public.recipe_feedback
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. ATOMIC SERVER-SIDE RPC FUNCTIONS (service_role only)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recompute_recipe_score(p_recipe_id UUID)
RETURNS TABLE (
  likes_count INTEGER,
  dislikes_count INTEGER,
  quality_score NUMERIC(5, 4)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_likes INTEGER;
  v_dislikes INTEGER;
  v_score NUMERIC(5, 4);
BEGIN
  SELECT
    COALESCE(COUNT(*) FILTER (WHERE rf.vote = 1), 0)::INTEGER,
    COALESCE(COUNT(*) FILTER (WHERE rf.vote = -1), 0)::INTEGER
  INTO v_likes, v_dislikes
  FROM public.recipe_feedback rf
  WHERE rf.recipe_id = p_recipe_id;

  -- Bayesian-smoothed score: (likes + m * prior) / (likes + dislikes + m), prior=0.65, m=5
  v_score := ROUND(
    ((v_likes::numeric + 5.0 * 0.65) / (v_likes::numeric + v_dislikes::numeric + 5.0)),
    4
  );

  UPDATE public.recipes r
  SET
    likes_count = GREATEST(0, v_likes),
    dislikes_count = GREATEST(0, v_dislikes),
    quality_score = v_score
  WHERE r.id = p_recipe_id;

  RETURN QUERY SELECT GREATEST(0, v_likes), GREATEST(0, v_dislikes), v_score;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_recipe_counter(
  p_recipe_id UUID,
  p_column TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_column = 'repeat_count' THEN
    UPDATE public.recipes
    SET repeat_count = GREATEST(0, repeat_count) + 1
    WHERE id = p_recipe_id;
  ELSIF p_column = 'swap_out_count' THEN
    UPDATE public.recipes
    SET swap_out_count = GREATEST(0, swap_out_count) + 1
    WHERE id = p_recipe_id;
  ELSE
    RAISE EXCEPTION 'Unsupported counter column: %', p_column;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.recompute_recipe_score(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recompute_recipe_score(UUID) TO service_role;

REVOKE EXECUTE ON FUNCTION public.increment_recipe_counter(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_recipe_counter(UUID, TEXT) TO service_role;
