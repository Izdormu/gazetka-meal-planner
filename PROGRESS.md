# GazetkaPlan — Progress Log

## Sprint 1 — Foundation, PWA & Database (Done)
- Initialized Next.js 16 (App Router, TypeScript), Tailwind CSS v4, `shadcn/ui`, Zod, Supabase SSR (`@supabase/ssr`), and `@google/genai`.
- Created `RULES.md`, `.env.example`, mobile-first PWA config (`public/manifest.json`, PNG icons), Polish i18n dictionary (`src/lib/i18n/`), and mobile shell with bottom navigation (`/plan`, `/shopping`, `/profile`).
- Added Supabase Auth login page (`/login`, Google OAuth + Magic Link) and PKCE callback (`/auth/callback`).
- Applied `supabase/migrations/001_initial_schema.sql` (`flyers`, `deals`, `user_profiles`, `meal_plans`, `meals`, `shopping_items` with RLS).
- Deployed live on Vercel: https://gazetka-meal-planner.vercel.app

## Sprint 2 — Flyer Admin Panel & AI Vision Parser + Security Hardening (Done)
- Applied `002_flyer_published_status.sql` (`published` status + RLS read access), `003_table_grants.sql` (explicit PostgREST grants), and `004_security_hardening.sql` (revoked unused default privileges + pinned `set_updated_at()` `search_path`).
- Built admin guard (`src/lib/auth/admin.ts`), redirect sanitizer (`src/lib/auth/redirect.ts`), service-role helper (`src/lib/supabase/admin.ts`), `/admin/flyers`, `POST /api/parse-flyer` (`gemini-3.5-flash`), and `POST /api/flyers/publish`.
- Connected GitHub (`Izdormu/gazetka-meal-planner`) to Vercel auto-deploy, configured all env vars in Vercel, and added HTTP security headers in `next.config.ts`.

## Sprint 3 — Universal Meal Plan Generator (Done)
- Added and applied non-destructive `supabase/migrations/005_expand_meal_plan_modes.sql` expanding CHECK constraints for `high_protein`, `airfryer_15m`, `budget`, `student`, `vege`, `lactose_free` (preserving legacy aliases `airfryer_15min` and `vegetarian`).
- Added optional `GEMINI_MODEL=gemini-3.5-flash` to `.env.example` and `src/lib/ai/gemini.ts` (`getGeminiModel()`).
- Added `src/lib/modes.ts`, `src/lib/meal-plan-calculator.ts` (100% flyer-driven `deal_id` enforcement + whole-package Zero Waste aggregation & exact receipt/savings calculation), `src/types/plan-view.ts`, and updated `src/lib/schemas.ts` and `src/types/database.ts`.
- Updated Polish i18n (`src/lib/i18n/types.ts`, `src/lib/i18n/pl.ts`) and aligned `src/components/profile/profile-shell.tsx` mode presets.
- Implemented authenticated `POST /api/generate-plan` (`export const maxDuration = 60;`, uses authenticated SSR Supabase client — never `createAdminClient()`, queries valid active/published deals, filters exclusions, calls Gemini structured JSON + strict Zod + flyer-deal validation, cleans up orphaned `meal_plans` row on partial insert failure).
- Built 4-step wizard (`src/components/plan/plan-generator-wizard.tsx`), saved plan viewer (`src/components/plan/plan-viewer.tsx`), and wired live DB loading in `src/app/(app)/plan/page.tsx` and `src/components/plan/plan-shell.tsx`.

## Next Checks / Morning Manual QA
1. Ensure at least one currently valid flyer (`valid_from <= today <= valid_to`, `status = 'published'`) exists via `/admin/flyers` (Biedronka and/or Lidl).
2. Log in via Magic Link (`billymosh@gmail.com`) on `/login`.
3. Open `/plan`, step through the 4-step wizard, generate a 3-day plan, and confirm:
   - Only flyer deals + basic pantry staples appear in ingredients.
   - `total_estimated_pln` and `total_saved_pln` match whole retail packages.
   - Reloading `/plan` preserves the plan switcher, meal cards, linked deals, and macros.
4. **Next sprint candidate (Sprint 4):** Wire live `shopping_items` checklist (`is_bought`, `already_at_home`) on `/shopping` and add Smart Swap + per-user daily rate limiting on `/api/generate-plan`.
