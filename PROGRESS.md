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
- Added `src/lib/modes.ts`, `src/lib/meal-plan-calculator.ts`, `src/types/plan-view.ts`, and updated `src/lib/schemas.ts` and `src/types/database.ts`.
- Implemented authenticated `POST /api/generate-plan` (`export const maxDuration = 60;`, authenticated SSR client only, active/published deal filtering, Gemini structured JSON + strict Zod + flyer-deal validation, Zero Waste whole-package aggregation, rollback on partial failure).
- Built 4-step wizard (`src/components/plan/plan-generator-wizard.tsx`), saved plan viewer (`src/components/plan/plan-viewer.tsx`), and wired live DB loading in `src/app/(app)/plan/page.tsx` and `src/components/plan/plan-shell.tsx`.

## Sprint 3.5 — Admin Navigation Entry & Automated Flyer Lifecycle (Done)
- Added admin-only **"Gazetki (Admin)"** card on `/profile` and compact header shortcut (`Admin`) in `src/components/layout/mobile-shell.tsx`, both strictly gated server-side by `isAdminUser(user?.email)` + `email_confirmed_at`.
- Created shared server-only helper `src/lib/flyers/lifecycle.ts` (`getWarsawTodayIso()`, `listManagedFlyers()`, `deleteOrArchiveFlyer()`, `cleanupExpiredFlyers()`). Safely archives flyers instead of failing with `23503` if any deal is referenced by `shopping_items`.
- Added API routes:
  - `DELETE /api/flyers/[id]` (admin-guarded, UUID-validated, delete or archive on FK reference)
  - `POST /api/flyers/cleanup-expired` (admin-guarded batch cleanup of expired flyers)
  - `GET /api/cron/cleanup-flyers` (daily Vercel Cron protected by `crypto.timingSafeEqual` against `Bearer ${CRON_SECRET}`)
- Added `vercel.json` (`0 3 * * *` cron schedule) and optional `CRON_SECRET` to `.env.example`.
- Added existing flyer management list (`valid_to DESC`) on `/admin/flyers` with **`Aktywna`**, **`Wygasła`**, and **`Zarchiwizowana`** badges, per-flyer delete confirmation, and batch **"Usuń wygasłe"** button.
- Updated Polish i18n dictionary (`src/lib/i18n/types.ts`, `src/lib/i18n/pl.ts`).

## Manual Setup & Next Checks
1. Add `CRON_SECRET` (random string) in **Vercel Project Settings → Environment Variables** (Production) so the daily `0 3 * * *` cron job can authenticate to `GET /api/cron/cleanup-flyers`.
2. Log in as `billymosh@gmail.com` and verify the **"Admin"** header pill and **"Gazetki (Admin)"** card appear on `/profile` (and confirm they remain hidden when signed out or using a non-admin email).
3. Test publishing, viewing (`Aktywna` / `Wygasła`), deleting a flyer, and batch **"Usuń wygasłe"** on `/admin/flyers`.
4. **Next sprint candidate (Sprint 4):** Live `shopping_items` checklist on `/shopping`, Smart Swap, and per-user daily rate limiting on `/api/generate-plan`.
