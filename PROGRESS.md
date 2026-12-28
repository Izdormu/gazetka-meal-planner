# GazetkaPlan — Numbered Action & Progress Log

> Action numbering starts here so every completed step can be tracked cleanly across sprints and handoffs.

| # | Commit | Sprint / Scope | Status |
|---|---|---|---|
| **#1** | `e440881` | Sprint 1 — Foundation, PWA, Auth UI & `001_initial_schema.sql` | Done |
| **#2** | `4ed3295` | Sprint 2 — Admin Panel `/admin/flyers`, Gemini Vision Parser & `002_flyer_published_status.sql` | Done |
| **#3** | `76110b1` | Live Infra — Supabase setup (`icxlfmmbqahkxhobnxur`), `gemini-3.5-flash` fix & `003_table_grants.sql` | Done |
| **#4** | `8d7517e` | Security Hardening — `004_security_hardening.sql`, HTTP security headers & redirect/email-confirmed checks | Done |
| **#5** | `97fa348` | Sprint 3 — Universal Meal Plan Generator (`POST /api/generate-plan`), 4-step wizard, plan view & `005_expand_meal_plan_modes.sql` | Done |
| **#6** | `7d9b89a` | Sprint 3.5a — Admin-only navigation links, flyer list (`Aktywna`/`Wygasła`), safe delete/archive APIs & daily Vercel Cron | Done |
| **#7** | `3b62d97` | Sprint 3.5b — Whole PDF (up to 40 MB via Supabase Storage) & PDF URL import via Gemini Files API, date presets & mobile cards | Done |
| **#8** | `e0804f1` | Sprint 3.6 — Private `ai_usage_logs` (`006_ai_usage_logs.sql`), non-blocking token logger, Free-Tier quota tracker & `/admin/usage` | Done |
| **#9a** | `ce14611` | Pre-Sprint 4 Fix — `thinkingBudget: 0` (504 timeout fix), AirFryer prompt refinement, optional store staples (`007_shopping_items_staples.sql`) & low-deals guard | Done |
| **#9a-fix** | *(pending)* | Gemini Resilience — Keep `gemini-3.5-flash` primary (20s timeout) with automatic fallback chain (`gemini-3-flash-preview` → `gemini-3.1-flash-lite`) | Done |

---

## Summary of Latest Steps (#5–#9a-fix)

### Крок #5 (`97fa348`) — Sprint 3: Universal Meal Plan Generator
- Applied non-destructive `supabase/migrations/005_expand_meal_plan_modes.sql` expanding CHECK constraints for `high_protein`, `airfryer_15m`, `budget`, `student`, `vege`, `lactose_free` (preserving legacy aliases).
- Added `src/lib/ai/gemini.ts` (`GEMINI_MODEL || "gemini-3.5-flash"`), `src/lib/modes.ts`, `src/lib/meal-plan-calculator.ts` (100% flyer-driven `deal_id` check + whole-package Zero Waste aggregation), `POST /api/generate-plan` (`maxDuration = 60`, authenticated SSR client only, rollback on partial insert failure).
- Built 4-step wizard (`plan-generator-wizard.tsx`) and saved plan viewer (`plan-viewer.tsx`) on `/plan`.

### Крок #6 (`7d9b89a`) — Sprint 3.5a: Admin Navigation & Automated Flyer Lifecycle
- Added admin-only **Admin** pill in mobile header (`mobile-shell.tsx`) and **"Gazetki (Admin)"** card on `/profile`, strictly gated server-side by `isAdminUser` + `email_confirmed_at`.
- Added `src/lib/flyers/lifecycle.ts` (lists flyers `valid_to DESC`, safely archives instead of failing with FK `23503` when referenced by `shopping_items`), `DELETE /api/flyers/[id]`, `POST /api/flyers/cleanup-expired`, `GET /api/cron/cleanup-flyers` (`CRON_SECRET` w/ `timingSafeEqual`), and `vercel.json` (`0 3 * * *`).
- Added flyer list UI on `/admin/flyers` with **`Aktywna`**, **`Wygasła`**, **`Zarchiwizowana`** badges, per-flyer delete confirmation, and batch **"Usuń wygasłe"**.

### Крок #7 (`3b62d97`) — Sprint 3.5b: Whole PDF / PDF URL Import & Gemini Files API
- Added `POST /api/flyers/upload-url` returning signed Supabase Storage URLs for private bucket `flyer-uploads` (up to 40 MB, bypasses Vercel 4.5 MB body cap).
- Added `src/lib/flyers/pdf-fetch.ts` (HTTPS + DNS/redirect SSRF guard, 40 MB streaming cap, `%PDF-` magic-byte check, distinct PL error for HTML viewer links like `#page=1`).
- Upgraded `POST /api/parse-flyer` (`maxDuration = 60`, `getGeminiModel()`) to parse PDFs via `@google/genai` Files API with non-food-page skipping prompt and `finally` cleanup of both Gemini file and Supabase Storage object (image upload fallback preserved).
- Added date presets (`Pon–Śr`, `Czw–Sob`, `Pon–Sob`), 3-mode import tabs, and responsive mobile deal cards (`< md`) on `/admin/flyers`.

### Крок #8 (`e0804f1`) — Sprint 3.6: Admin AI Token Usage & User Analytics
- Created & applied `supabase/migrations/006_ai_usage_logs.sql` (private table, RLS enabled, `service_role` only, indexes on `(created_at DESC)` and `(user_id, created_at DESC)`).
- Added optional `GEMINI_FREE_DAILY_REQUEST_LIMIT=250` and `GEMINI_FREE_DAILY_TOKEN_LIMIT=1000000` to `.env.example`.
- Created non-blocking `logAiUsage()` (`src/lib/ai-usage.ts`) and hooked it into `POST /api/parse-flyer` (`parse_flyer`) and `POST /api/generate-plan` (`generate_plan`).
- Added `src/lib/admin/usage.ts`, `GET /api/admin/usage?period=today|7d|30d|all&sort=tokens_desc|tokens_asc|requests_desc|recent`, shared `AdminNavTabs` (`Gazetki` | `Użytkownicy i tokeny`), and `/admin/usage` with quota progress bars, period chips, sort selector, mobile cards (`< md`), and desktop sortable table (`md+`).

### Крок #9a (`ce14611`) — Pre-Sprint 4 Fix: Thinking Budget, Optional Store Staples & Low-Deals Guard
- Applied non-destructive `supabase/migrations/007_shopping_items_staples.sql` on live Supabase (`deal_id` nullable, added `staple_id`, `custom_name`, `custom_package_weight_g`, `estimated_price_pln`, CHECK constraint, and partial unique index).
- Added `src/lib/store-staples.ts` with 16 everyday Polish grocery staples (whole-package weights & PLN estimates) filtered by exclusions and `lactose_free` mode.
- Updated `POST /api/generate-plan` with `thinkingConfig: { thinkingBudget: 0 }`, refined `airfryer_15m` prompt (thin-sliced/diced cuts + quick cold breakfasts), optional `include_staples` mode, low-deals guard (`< 5` deals & `!include_staples` → `400`), and soft warning (`5–15` deals → `lowDealsWarning: true`).
- Updated `plan-generator-wizard.tsx` (Step 1 toggle, Step 4 summary badge, explicit HTTP 504/timeout message), `plan-viewer.tsx` (warning banner + **`Poza gazetką (est.)`** badge), `src/app/(app)/plan/page.tsx` (`deal_id` null guard), `schemas.ts`, `meal-plan-calculator.ts`, `database.ts`, and Polish i18n.

### Крок #9a-fix — Gemini Timeout & Automatic Fallback Chain
- Added `DEFAULT_FALLBACK_GEMINI_MODELS`, `getGeminiModelChain()`, and `generateContentWithFallback()` in `src/lib/ai/gemini.ts` keeping `gemini-3.5-flash` primary with per-attempt `AbortSignal` timeouts (`20s → 20s → 15s`, total ≤ 55s inside Vercel's 60s limit).
- Wired `generateContentWithFallback()` with `thinkingConfig: { thinkingBudget: 0 }` into `POST /api/generate-plan` and both PDF/image paths of `POST /api/parse-flyer`, logging the actual succeeded `model` to `ai_usage_logs`.
- Optional override env vars: `GEMINI_MODEL` (primary) and `GEMINI_FALLBACK_MODELS` (comma-separated fallbacks).

---

## Manual Setup & Next Checks
1. Test **`airfryer_15m`** on the current 12-deal Biedronka flyer in both modes (*Tylko z gazetki* and *Gazetka + podstawowe produkty*) — if `gemini-3.5-flash` stalls/429s/503s, it will automatically fall back to `gemini-3-flash-preview` → `gemini-3.1-flash-lite` within 60s. Check `/admin/usage` to see which model handled the request.
2. Add **`CRON_SECRET`** (random string) in **Vercel Project Settings → Environment Variables** (`Production`) for `GET /api/cron/cleanup-flyers`.
3. Optionally set **`GEMINI_FREE_DAILY_REQUEST_LIMIT`** and **`GEMINI_FREE_DAILY_TOKEN_LIMIT`** in Vercel to match your Google AI Studio free-tier dashboard limits.
4. **Next sprint candidate (Крок #9b / Sprint 4):** Live `shopping_items` checklist on `/shopping` (supporting both flyer deals and `staple_id` estimated items), Smart Swap, and per-user daily rate limiting on `/api/generate-plan`.
