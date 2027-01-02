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
| **#9a-fix** | `38e893e` | Gemini Resilience — Keep `gemini-3.5-flash` primary (20s timeout) with automatic fallback chain (`gemini-3-flash-preview` → `gemini-3.1-flash-lite`) | Done |
| **#9b** | `5d1e33a` | Sprint 4 — Interactive `/shopping` cart (live totals & toggles), Smart Swap (`POST /api/swap-meal`), Cook for 2 Days & per-user 24h rate limit | Done |
| **#9b-fix** | `f53abd2` | Sprint 4 Fix — Whole-package unit parsing & math hardening, transparent `/shopping` breakdown, persistent selected plan, plan deletion & clearer `Powtórz na Dzień X` label | Done |
| **#9b-fix2** | `997d8d0` | Sprint 4 Polish — Rename repeat button to `Powtórz jutro` & fix `/shopping` toggle race / mutual exclusion | Done |
| **#10** | `60b9930` | Sprint 5 — PL/UA i18n switcher (`008_sprint5_language_and_days.sql`), 1–7 day plans, profile language sync & localized Google OAuth | Done |
| **#10-cascade** | `70db20f` | Disjoint Task-Specific Model Cascades (`009_ai_task_settings.sql`), PT RPD Tracker & Admin Manual Model Switcher | Done |
| **#10-limits** | `683d1e0` | Admin-Editable Per-Model Daily RPD Limits (`010_ai_model_limits.sql`, `PATCH /api/admin/ai-model-limits`, inline editor) | Done |
| **#10-limits-fix** | `2a198c2` | Editable Both Used RPD (PT-day auto-resetting offset) & Daily RPD Limit (`011_ai_model_used_offset.sql`, 2-field editor) | Done |
| **#10-quotas** | `e40221b` | Unified Rate Limiting (Plans 5/24h + Smart Swap 15/24h), `GET /api/user/quota` & PL/UA `<QuotaBadge />` | Done |
| **#10-flyers-fix** | `7a07041` | Disjoint `gemini-2.5-flash` PDF reserve, smarter fallback timeouts, 503/504 parse errors & inline flyer date editor (`PATCH /api/flyers/[id]`) | Done |
| **#10-flyers-retry** | `10ff052` | Full ~56s per-model parse window (`singleAttempt`) + automatic client-orchestrated fallback retry loop | Done |
| **#10-flyers-diag** | `5090624` | Live log diagnosis: replace 404 models (`gemini-4-helium`, `gemini-3.1-flash-lite-preview`), `thinkingLevel` fix, Gemini file reuse across retries & transparent reason/timer UI | Done |
| **#10-flyers-sources** | `1567035` | Compact collapsible Quick Flyer PDF Sources card on `/admin/flyers` (`src/lib/flyers/sources.ts`, PL/UA) | Done |
| **#12** | `fd522d6` | Quick-add promo fruits & extra flyer deals on `/shopping` (`012_shopping_items_manual.sql`, protected manual items, CRUD APIs, PL/UA UI) | Done |
| **#12-fix** | `c43872a` | Fix `generate_plan` failure: pin `@google/genai` client to `v1beta` (`-preview` models) + `ThinkingLevel.MINIMAL` for Flash-Lite/3-Flash/4-Helium & `LOW` for 3.6/3.8/4-Hydrogen | Done |
| **#13** | `a695653` | Edge-Case Hardening — Realistic budget thresholds, household cap (`1..6`), exclusion sanitization & injection defense, Polish synonym deal filtering, quota fairness (`*_failed`), `meals` rollback, manual cart guards, UUID validation, double-click guards & automated edge-case suite | Done |
| **#14** | `fb4c4e5` | Auth & Double-Click Hardening — Magic Link `useRef` locks, 60s per-email `sessionStorage` cooldown, emerald inbox confirmation w/ Google fallback, smart rate-limit & iOS PKCE mismatch diagnostics, authenticated `/auth/callback` & `/login` redirects, and `handleDeletePlan` / `handleAddManualDeal` ref locks | Done |
| **#14-fix** | `c78b968` | Lower Magic Link resend cooldown from 60s to 30s (`MAGIC_LINK_COOLDOWN_SEC = 30`), confirm non-rate-limit errors never trigger cooldown, update test #10 | Done |
| **#14-hide-ml** | `729400c` | Temporarily hide Magic Link login behind `NEXT_PUBLIC_ENABLE_MAGIC_LINK=false` flag until custom domain + Resend SMTP is ready (Google OAuth only by default) | Done |
| **#15** | `654d29b` | Admin Flyers UX Fix — Allow editing flyer `store` (`biedronka` ↔ `lidl`) alongside dates (`PATCH /api/flyers/[id]`), auto-reset upload inputs after parse & preview table after publish, plus `isPublishingRef` double-click lock | Done |
| **#16** | `7252911` | Fix `generate-plan` Mix/5-day failure — Reorder `generate_plan` cascade (`gemini-3-flash-preview` first), add compact pipe-delimited `prompt-catalog.ts` (~7× smaller, deduplicated & store/category balanced), tighten step verbosity, raise primary timeout to `32s`, add `aiOverloaded` PL/UA message & test #11 | Done |
| **#17** | `3d9a2f1` | 410-Test Live Stress Test & Fixes — Added `sanitize-meals.ts` (fixes `amount_g <= 0` 8.3% Zod failure rate + `airfryer_15m` clamp), schema `minimum: 1`, promoted `gemini-3.5-flash-lite` (500 RPD, 11–16s on 7d) primary w/ `gemini-3-flash-preview` fallback (`24s/28s/14s`), test #12 & 4/4 live re-test PASS | Done |
| **#18** | `23921b9` | Beta Readiness Polish, Fallback Audit & Sharing UX — Whole-package budget transparency (`PlanGeneratorWizard` + `PlanViewer` via localStorage), `503` inline retry UX, `normalizeAttemptForModel()` Gemma adapter hardening, filter-before-cap invariant check, OG/Twitter metadata & `/profile` feedback link, test #13 | Done |
| **#19** | `8fe6533` | Recipe Library Foundation (Stage 1) — Migration `013_recipes_and_feedback.sql` live on `icxlfmmbqahkxhobnxur`, Bayesian scoring, Polish ingredient-key mapper, lazy AI candidate capture, `POST /api/meals/[id]/feedback`, implicit `repeat_count`/`swap_out_count` signals, `👍`/`👎` buttons + `Twój faworyt`/`Hit społeczności` badges on `/plan`, test #14 | Done |
| **#20** | *(pending)* | Recipe Library (Stage 2) — Anti-false-positive `ingredient_key` registry (`167/191` = `87.4%` live deals backfilled + auto-tag on publish), 131 curated PL/UA seed recipes (`5` duck, all modes `29–85`) seeded live, `/admin/recipes` moderation UI + CRUD APIs, validator & test #15 | Done |

---

## Summary of Latest Steps (#5–#20)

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

### Крок #9a-fix (`38e893e`) — Gemini Timeout & Automatic Fallback Chain
- Added `DEFAULT_FALLBACK_GEMINI_MODELS`, `getGeminiModelChain()`, and `generateContentWithFallback()` in `src/lib/ai/gemini.ts` keeping `gemini-3.5-flash` primary with per-attempt `AbortSignal` timeouts (`20s → 20s → 15s`, total ≤ 55s inside Vercel's 60s limit).
- Wired `generateContentWithFallback()` with `thinkingConfig: { thinkingBudget: 0 }` into `POST /api/generate-plan` and both PDF/image paths of `POST /api/parse-flyer`, logging the actual succeeded `model` to `ai_usage_logs`.
- Optional override env vars: `GEMINI_MODEL` (primary) and `GEMINI_FALLBACK_MODELS` (comma-separated fallbacks).

### Крок #9b (`5d1e33a`) — Sprint 4: Interactive Shopping Cart, Smart Swap, Cook for 2 Days & Rate Limiting
- Added shared `loadUserPlansAndDeals()` (`src/lib/plans/load-user-plans.ts`), `recalculateAndSyncShoppingItems()` (`src/lib/plan-recalculate.ts`, preserves existing `is_bought` / `already_at_home` flags), shared `MODE_INSTRUCTIONS` (`src/lib/modes.ts`), and Sprint 4 Zod schemas (`src/lib/schemas.ts`).
- Converted `/shopping` (`src/app/(app)/shopping/page.tsx` + `src/components/shopping/shopping-shell.tsx`) into a live interactive shopping cart with plan switcher, aisle grouping, whole packages, meal usage chips, `Poza gazetką (est.)` staple badges, live 3-metric summary (*Do zapłaty na kasie (est.)*, *Masz już w domu*, *Oszczędzasz z gazetką*), and optimistic toggles backed by `PATCH /api/shopping-items/[id]`.
- Added `POST /api/swap-meal` (`maxDuration = 60`, `generateContentWithFallback()` + `thinkingBudget: 0`, Zero Waste reuse of opened packages, strict grounding, `logAiUsage('swap_meal')`, flag-preserving cart recalculation) and `POST /api/meals/cook-two-days` (duplicates meal to next day's same `meal_type` slot + flag-preserving cart recalculation), wired to **`Zamień danie`** and **`Gotuj na 2 dni`** buttons on `plan-viewer.tsx`.
- Added per-user 24h rate limit (max 5 generated plans / 24h, HTTP `429`, bypassed for confirmed `ADMIN_EMAIL`) to `POST /api/generate-plan`.
- Added Polish copy in `src/lib/i18n/types.ts` and `src/lib/i18n/pl.ts`. No new SQL migration needed (`001`–`007` already support everything).

### Крок #9b-fix (`f53abd2`) — Whole-Package Math Hardening, Persistent Selected Plan, Plan Deletion & Repeat Label
- **Root cause found against live DB:** Plan `5b5f55b7` actually stored `180 g` → `2 opak.` for `Szynka 120 g`, but tapping the bottom `Koszyk` tab opened `/shopping` without `?plan=`, falling back to the newest plan (`2c16999c`, where `Szynka` was `60 g` → `1 opak.`), and mutations on `/plan` lacked `router.refresh()`.
- Hardened `src/lib/meal-plan-calculator.ts` with `parseQuantityFromText()`, `resolvePackageWeightG()`, `resolveIngredientAmountG()`, and `total_required_g` (supports Polish commas, `kg`/`g`/`l`/`ml`, multipacks like `2x120 g`, parenthetical amounts like `3 plasterki (60 g)`, generic `1 opak.` fallback to product name, never deduplicating meals by title). Verified with `scripts/verify-package-math.ts`.
- Added `src/lib/selected-plan.ts` (cookie + `localStorage`) read by `/plan` and `/shopping` Server Components and synced on selection/generation/update/deletion + `router.refresh()`, so the selected plan stays consistent everywhere.
- Added `DELETE /api/meal-plans/[id]` (RLS-scoped owner deletion, cascades `meals` & `shopping_items`) with inline confirmation card in `PlanViewer`.
- Updated repeat button copy from `Gotuj na 2 dni` to **`Powtórz na Dzień X`** and added transparent breakdown badge in `/shopping` (`2 opak. • łącznie 180 g (1 opak. = 120 g)`).

### Крок #9b-fix2 (`997d8d0`) — Repeat Button Copy & Shopping Cart Toggle Race / Mutual Exclusion
- Renamed repeat button copy to **`Powtórz jutro`** in `src/lib/i18n/pl.ts` and `src/components/plan/plan-viewer.tsx`.
- Fixed `/shopping` toggles (`src/components/shopping/shopping-shell.tsx`): made `W koszyku` (`is_bought`) and `Mam już w domu` (`already_at_home`) mutually exclusive in a single click, removed `disabled={isPending}` button lockout, added per-item sequence numbers (`requestSeqRef`) so stale `PATCH` responses never overwrite newer taps, debounced `router.refresh()` (1.2s after all in-flight toggles settle), preserved pending local flags across prop sync, prioritized `current` selected plan ID over URL param, and adjusted the header progress counter denominator to exclude `already_at_home` items.

### Крок #10 — Sprint 5: PL/UA Switcher, 1–7 Day Plans, Profile Language Sync & Google OAuth Polish
- Applied non-destructive `supabase/migrations/008_sprint5_language_and_days.sql` on live Supabase (`user_profiles.language` `'pl' | 'ua'` default `'pl'`, `meal_plans.days_count` CHECK `1..7`).
- Added complete Ukrainian dictionary `src/lib/i18n/ua.ts`, `getServerLocale()` (`src/lib/i18n/server.ts`), PL/UA day pluralization helpers (`getDaysUnit`, `formatDaysCount`), `POST /api/profile/language`, `LocaleProvider` + `useLocale()`, and **`PL | UA`** `LanguageSwitcher` in the header, `/profile`, and `/login`.
- Added `cyrillic-ext` subset to Google Fonts in `src/app/layout.tsx` and localized `MobileShell`, `HeaderBrand`, `BottomNav`, `PlanGeneratorWizard`, `PlanViewer`, `ShoppingShell`, `ProfileShell`, `LoginPage`, `LoginForm`, and API error responses.
- Enabled **1–7 day plans** across `GeneratePlanRequestSchema`, `PlanGeneratorWizard` (`grid-cols-4 sm:grid-cols-7`), and `POST /api/generate-plan` (with 1-day Zero Waste prompt adaptation; `Powtórz jutro` stays hidden when `days_count === 1`).
- Updated `POST /api/generate-plan` and `POST /api/swap-meal` prompts to generate meal titles & steps in Ukrainian when `UA` is selected while keeping Polish supermarket product names intact.
- Preserved `DELETE /api/meal-plans/[id]` and inline delete confirmation (now localized PL/UA), ensured profile defaults pre-fill `/plan` wizard, and updated `/auth/callback` to handle both PKCE `code` (Google OAuth + Magic Link) and `token_hash` + `type` email OTP fallback.

### Крок #10-cascade — Disjoint Task-Specific Model Cascades, PT RPD Tracker & Manual Model Switcher
- Applied non-destructive `supabase/migrations/009_ai_task_settings.sql` on live Supabase (`icxlfmmbqahkxhobnxur`): created private `public.ai_task_settings` table (RLS enabled, `service_role` only, seeded `parse_flyer`, `generate_plan`, `swap_meal` with `override_model = NULL`) and index `idx_ai_usage_logs_model_created_at`.
- Created client-safe `src/lib/ai/models.ts` defining 9 verified API model IDs with zero overlap across the 3 tasks (`parse_flyer`: `gemini-helium` / `gemini-4-hydrogen` / `gemini-3.8-flash` = 60 RPD; `generate_plan`: `gemini-3.6-flash` / `gemini-3-flash-preview` / `gemini-3.5-flash-lite` = 540 RPD; `swap_meal`: `gemini-3.1-flash-lite` / `gemini-2.5-flash-lite` / `gemma-4-31b-it` = 520 + 14,400 RPD), `isGemmaModel()`, and DST-safe `getPacificDayStartUtcIso()` (`00:00 America/Los_Angeles`).
- Upgraded `generateContentWithFallback()` (`src/lib/ai/gemini.ts`) to accept `task: AiTask`, read `ai_task_settings` + PT-day `ai_usage_logs` counts (non-blocking `try/catch`), pre-filter exhausted models in Auto mode or try `override_model` first with fallback on failure, strip `thinkingConfig` for Gemma models, and enforce a `<= 52s` total wall-clock budget.
- Wired `task` into `POST /api/parse-flyer` (PDF & image branches), `POST /api/generate-plan`, and `POST /api/swap-meal` (with markdown code-fence stripping before `JSON.parse`).
- Added `src/lib/admin/ai-settings.ts`, admin-guarded `GET`/`PATCH /api/admin/ai-settings`, PL/UA i18n labels (`types.ts`, `pl.ts`, `ua.ts`), localized `AdminNavTabs`, and upgraded `/admin/usage` with 3 task cascade cards, PT-day RPD progress bars, `Active`/`Exhausted`/`Reserve` badges, `Manual Override` badge, instant-save model dropdown, and custom model ID input.

### Крок #10-limits (`683d1e0`) — Admin-Editable Per-Model Daily RPD Limits
- Applied non-destructive `supabase/migrations/010_ai_model_limits.sql` on live Supabase (`icxlfmmbqahkxhobnxur`): created private `public.ai_model_limits` table (`RLS` enabled, `service_role` only, `CHECK 1..1_000_000`).
- Added `AiModelLimitRow` (`src/types/database.ts`), `UpdateAiModelLimitSchema` (`src/lib/schemas.ts`), `fetchCustomModelLimits()` (`src/lib/ai/gemini.ts`), `defaultLimit` / `isCustomLimit` (`src/lib/admin/ai-settings.ts`), `PATCH /api/admin/ai-model-limits`, and inline RPD limit editor on `/admin/usage`.

### Крок #10-limits-fix — Editable Used RPD (PT-Day Offset) & Daily RPD Limit
- Applied non-destructive `supabase/migrations/011_ai_model_used_offset.sql` on live Supabase (`icxlfmmbqahkxhobnxur`): made `daily_rpd_limit` nullable and added `used_offset` (`INTEGER NOT NULL DEFAULT 0`) + `used_offset_pt_date` (`TEXT NULL`, `YYYY-MM-DD`).
- Added `getPacificDateString()` (`src/lib/ai/models.ts`), `fetchModelLimitOverrides()` (`src/lib/ai/gemini.ts`), and merged active PT-day `usedOffsets` into both `readTaskRuntimeState()` (Auto cascade pre-filtering) and `getAdminAiCascadeOverview()` (`src/lib/admin/ai-settings.ts`).
- Upgraded `PATCH /api/admin/ai-model-limits` and `UpdateAiModelLimitSchema` to accept `used_today`, `daily_rpd_limit`, or `reset: true`, computing `used_offset = used_today - loggedToday` so future requests continue incrementing on top and the offset auto-resets at `00:00 PT`.
- Replaced the single-field inline editor in `CascadeModelRow` (`admin-usage-client.tsx`) with two clearly labeled inputs (**Użyto / Використано** and **Limit RPD / Ліміт RPD**) in PL/UA.

### Крок #10-quotas — Unified Rate Limiting (Plans + Smart Swap) & User-Facing Quota Indicators
- Added client-safe `src/types/quota.ts` and server-only `src/lib/user-quota.ts` (`USER_DAILY_PLAN_LIMIT = 5`, `USER_DAILY_SWAP_LIMIT = 15`, env-overridable, admin `isUnlimited` bypass). Reads `meal_plans` + `ai_usage_logs` scoped strictly to `.eq('user_id', userId)` via `createAdminClient()` after SSR auth.
- Added authenticated `GET /api/user/quota` (`Cache-Control: no-store`).
- Refactored `POST /api/generate-plan` and added Smart Swap enforcement to `POST /api/swap-meal` to return HTTP `429` (`PLAN_QUOTA_EXCEEDED` / `SWAP_QUOTA_EXCEEDED`) with `quota`, and include refreshed `quota` on success responses.
- Created PL/UA `<QuotaBadge />` (`src/components/quota/quota-badge.tsx`) with `"compact"` variant (on `/plan` wizard & active plan header) and `"card"` variant (on `/profile`), color-coded (green/neutral ≥2, amber=1, red=0, admin unlimited), button disabling at `0`, and instant client updates.

### Крок #10-flyers-fix — Lidl PDF 503/Timeout Fix & Inline Flyer Date Editing
- **Root cause (Vercel prod logs):** `gemini-3.8-flash` was marked `20/20` in `ai_model_limits`, leaving only `gemini-helium` and `gemini-4-hydrogen` in `parse_flyer`; both returned Google `503 UNAVAILABLE` spikes (`16:30`/`16:34 UTC`) and hit premature `14s`/`20s` abort timeouts on the multi-page Lidl PDF (`16:33 UTC`).
- Added `gemini-2.5-flash` (20 RPD) as the 4th strictly disjoint Vision/PDF reserve model in `TASK_MODEL_CASCADES.parse_flyer` (`src/lib/ai/models.ts`, 10 unique models total).
- Improved `generateContentWithFallback()` (`src/lib/ai/gemini.ts`) so the final candidate gets `Math.min(Math.max(desiredTimeoutMs, 26_000), remainingBudgetMs)` instead of aborting early at 14s when budget remains.
- Hardened `POST /api/parse-flyer` with `getServerLocale()` localization, elapsed-time budget subtraction (`55_000 - elapsed`), PDF timeouts (`25s / 22s / 22s`), markdown code-fence stripping, and explicit HTTP `503` (`aiOverloaded`) / `504` (`parseTimeout`) classification.
- Added `UpdateFlyerDatesSchema` (`src/lib/schemas.ts`), admin-guarded `PATCH /api/flyers/[id]`, PL/UA copy (`types.ts`, `pl.ts`, `ua.ts`), localized `AdminFlyersGate` + `useLocale()` in `admin-flyers-client.tsx`, and an inline **"Zmień daty" / "Змінити дати"** editor (2 date inputs + `Pon–Śr`/`Czw–Sob`/`Pon–Sob` presets + Save/Cancel) on every flyer row.

### Крок #10-flyers-retry (`10ff052`) — Full ~56s Per-Model Parse Window & Automatic Fallback Retry Loop
- Exported `resolveTaskCascadeCandidates()` and `generateContentSingleModel()` in `src/lib/ai/gemini.ts`.
- Upgraded `POST /api/parse-flyer` to support `singleAttempt`, `skipModels`, and `fallbackOffset` across PDF file (`storagePath`), PDF URL (`pdfUrl`), and multipart image modes — giving **every single model** up to `56s - elapsedMs` inside Vercel's 60s request cap.
- Kept temporary Supabase Storage `storagePath` alive in `finally` whenever `nextModel` exists for automatic retry, deleting it only on success or final failure (Gemini Files API uploads are always deleted per attempt).
- Added `runParseWithAutoFallback()` (`MAX_AUTO_ATTEMPTS = 5`) in `admin-flyers-client.tsx`, automatically retrying on backup models on `503`/`429`/`504`/invalid JSON with a live PL/UA status banner (`role="status"`) and a `Rozpoznano przez / Розпізнано через` model badge on success.

### Крок #10-flyers-diag (`5090624`) — Live Log Diagnosis, Replace 404 Models, ThinkingLevel Fix & Gemini File Reuse
- **Root cause (Vercel prod logs `dpl_BSCaeFPHskygnxWdqSSji9pPGj4w`, 16:53–16:57 UTC):** `gemini-3.8-flash` switched after ~12–19s because Google returned **HTTP `503 UNAVAILABLE`**, NOT because of a short timer (`gemini-4-hydrogen` ran the full `56.2s` before aborting). Meanwhile, `gemini-2.5-flash` and `gemini-2.5-flash-lite` returned **HTTP `404 NOT_FOUND`** ("no longer available to new users").
- Replaced deprecated 404 models in `src/lib/ai/models.ts`: `gemini-2.5-flash` → **`gemini-4-helium`** (first in `parse_flyer`, 20 RPD, live verified `200 OK` in 3.8s) and `gemini-2.5-flash-lite` → **`gemini-3.1-flash-lite-preview`** (`swap_meal`, 500 RPD, live verified `200 OK` in 1.2s). Updated `swap_meal` pool total comment to `1,000 + 14,400 RPD`.
- Added `applyModelThinkingConfig()` in `src/lib/ai/gemini.ts` (using `ThinkingLevel` from `@google/genai`): `MINIMAL` for `gemini-4-helium`, `LOW` for `gemini-4-hydrogen` / `gemini-3.8-flash`, stripped for Gemma, and `thinkingBudget: 0` preserved for other Gemini models.
- Updated `POST /api/parse-flyer` to validate & reuse `geminiFile` (`GeminiFileRefSchema`) across retries (skipping redundant Storage downloads, Files API uploads, and polling; keeping Gemini file alive in `finally` when `nextModel` exists) and return structured `failureCode` + `elapsedSec`.
- Upgraded `admin-flyers-client.tsx` (`MAX_AUTO_ATTEMPTS = 6`, live `1000ms` timer in button & status banner, `geminiFile` forwarding, localized PL/UA `retryReasons` + `elapsedSecondsUnit`).

### Крок #10-flyers-sources (`1567035`) — Quick Flyer PDF Sources Card on `/admin/flyers`
- Added client-safe config `src/lib/flyers/sources.ts` grouping official and PDF flyer portals for Biedronka (`Biedronka.pl`, `iUlotka.pl`, `DużeRabaty.pl`) and Lidl (`Lidl.pl`, `iUlotka.pl`, `DużeRabaty.pl`).
- Added localized PL/UA `adminFlyers.quickSources` labels (`types.ts`, `pl.ts`, `ua.ts`).
- Rendered a compact collapsible 2-column card right above the upload/import form in `admin-flyers-client.tsx` with `target="_blank" rel="noopener noreferrer"`, `ExternalLink` icons, `PDF`/`Oficjalne` badges, and active store highlighting synced with the form selector.

### Крок #12 (`fd522d6`) — Quick-Add Promo Fruits & Extra Flyer Deals on `/shopping`
- Created and applied non-destructive `supabase/migrations/012_shopping_items_manual.sql` on live Supabase (`icxlfmmbqahkxhobnxur`): added `is_manual boolean not null default false` + index `idx_shopping_items_plan_manual` on `public.shopping_items`.
- Added client-safe `src/lib/flyers/produce-filter.ts` (`isFruitDeal`, `isProduceDeal`, `sortProduceDeals`, `formatPackageWeightUnit`, `getDiscountPercent`).
- Updated `src/types/database.ts`, `src/lib/schemas.ts` (`AddManualShoppingItemSchema`, extended `UpdateShoppingItemSchema` with `packages_count` 1..20), and `src/lib/plan-recalculate.ts` (added `syncMealPlanTotals()`, strictly preserved `is_manual = true` rows across Smart Swap and `Powtórz jutro`, prevented `shopping_items_plan_deal_unique` collisions).
- Added authenticated RLS `POST /api/shopping-items/manual`, extended `PATCH /api/shopping-items/[id]` for manual `packages_count`, and added `DELETE /api/shopping-items/[id]` strictly for owned `is_manual = true` rows (all syncing `meal_plans` totals).
- Updated `src/app/(app)/shopping/page.tsx` to load active flyer deals (`Europe/Warsaw`), added PL/UA `shopping.quickAdd` copy, and upgraded `src/components/shopping/shopping-shell.tsx` with the collapsible **"Promocyjne owoce i dodatki z gazetki" / "Акційні фрукти та додатки з газетки"** card (`Owoce i warzywa` | `Wszystkie promocje` + search) and manual item controls (`Dodatek / Przekąska` badge, `- / +` stepper, `×` remove).

### Крок #12-fix (`c43872a`) — Pin `@google/genai` to `v1beta` & Complete `ThinkingLevel` Mapping
- **Root cause (Vercel prod logs `dpl_4FMyYPrh8bwsZi5gMFUfZMUoQbxY`, `17:28:16 UTC`):**
  - `gemini-3.6-flash` returned `503 UNAVAILABLE` ("high demand").
  - `gemini-3-flash-preview` returned **`404 NOT_FOUND`** on default API version **`v1`** (`-preview` models require **`v1beta`**, also affecting `gemini-3.1-flash-lite-preview` in `swap_meal`).
  - `gemini-3.5-flash-lite` returned **`400 INVALID_ARGUMENT`** because it rejects `thinkingBudget: 0` and requires `ThinkingLevel.MINIMAL`.
- Added `createGeminiClient(apiKey)` in `src/lib/ai/gemini.ts` pinned to `httpOptions: { apiVersion: "v1beta" }` and switched all 3 AI routes (`generate-plan`, `swap-meal`, `parse-flyer`).
- Expanded `applyModelThinkingConfig()` with `MINIMAL_THINKING_MODELS` (`gemini-4-helium`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.1-flash-lite-preview`, `gemini-3-flash-preview`) and `LOW_THINKING_MODELS` (`gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`), verified live via `@google/genai` SDK (`491ms–2221ms`, `200 OK`).
- Added markdown code-fence stripping before `JSON.parse()` in `POST /api/generate-plan`.

### Крок #13 (`a695653`) — Edge-Case Hardening, Realistic Guardrails & Automated Verification Suite
- **Shared validation & budget rules (`src/lib/plan-validation.ts`, `src/lib/schemas.ts`):**
  - Standard modes: block `< 10 zł/os./day` or `< 15 zł` total, amber warning `10–18 zł/os./day`, green `>= 18 zł/os./day`.
  - `high_protein`: block `< 15 zł/os./day` or `< 20 zł` total, amber warning `15–25 zł/os./day`, green `>= 25 zł/os./day`.
  - Upper cap: `<= 5 000 zł` total and `<= 250 zł/os./day`; profile budget `15..5 000 zł | null`.
  - `days_count: 1..7`, `household_size: 1..6` in UI & Zod (no DB migration required).
  - `excluded_ingredients`: max `12` chips, `2..35` chars, regex `/^[\p{L}\p{N} -]+$/u` + explicit rejection of `\r`, `\n`, `\t`, `\0` (blocks prompt injection while supporting PL/UA).
  - Capped `IngredientUsedSchema.amount_g` at `10_000`.
- **Deterministic Polish synonym filtering (`src/lib/flyers/deal-filters.ts`):**
  - Pre-filters active deals for `vege`, `lactose_free`, `laktoza`, `gluten`, `ryby`, `jaja`, `orzechy`, and `soja` with safe exceptions (`bez laktozy`, `roślinn*`, `bez glutenu`).
  - Enforces minimum deals after filtering (`3` for 1d / `5` for 2–7d without staples; `2` with staples; warns `<= 15` / `<= 5`) and blocks `high_protein` (`400`) when 0 available deals/staples have `protein >= 10 g/100g`.
- **API reliability, quota fairness & rollback safety:**
  - `POST /api/generate-plan` & `POST /api/swap-meal`: pass `USER_EXCLUDED_INGREDIENTS` as JSON data, enforce `airfryer_15m` `<= 15 min`, map timeouts/overload to `504`/`503`, check generated slot completeness (`>= days_count * 2`) with deduplication, and log failed `422`/error attempts as `generate_plan_failed` / `swap_meal_failed` so users never lose quota on AI failures.
  - `POST /api/swap-meal` & `POST /api/meals/cook-two-days`: roll back `meals` row if `recalculateAndSyncShoppingItems()` fails.
  - `POST /api/shopping-items/manual`: verify parent flyer is active/published today (`Europe/Warsaw`) and enforce max `30` manual items per plan.
- **UI guards & PL/UA copy (`plan-generator-wizard.tsx`, `profile-shell.tsx`, `plan-viewer.tsx`, `plan/page.tsx`, `shopping/page.tsx`, `selected-plan.ts`, `i18n/*`):**
  - Step 1 shows active deals count badge and disables Next at `0` deals; Step 2 shows total-plan budget label, max `6` household stepper, and live budget evaluation banner; Step 4 validates exclusions, warns on restrictive `vege`/`high_protein` conflicts, and disables Generate when budget is blocked.
  - Added synchronous double-click guards (`useRef`) in `PlanGeneratorWizard` and `PlanViewer`, validated UUID cookies/query params via `isValidUuid()`, and added inline error alerts & bounds in `ProfileShell`. Fixed typo `mniej` → `менше` in `src/lib/i18n/ua.ts`.
- **Automated verification (`scripts/verify-edge-cases.ts`):**
  - Added 9-group `node:assert/strict` suite covering the real `Lidl + 7d + 12 os + high_protein + 1 PLN` crash-test, budget thresholds, extreme/invalid budgets, household/days bounds, prompt-injection & newline defense, synonym filtering, high-protein/conflict rules, and schema/UUID guards. All 9 checks + `verify-package-math.ts` + `tsc` + `lint` + `build` passed with 0 errors/warnings.

### Крок #14 (`fb4c4e5`) — Login / Magic Link Hardening, iOS PKCE Diagnostics, 60s Cooldown & Double-Click Locks
- **Auth helpers (`src/lib/auth/magic-link.ts`):**
  - Added `MAGIC_LINK_COOLDOWN_SEC = 60`, `normalizeAuthEmail()`, `isRateLimitAuthError()` (`429`, `over_email_send_rate_limit`, `security purposes`, etc.), `parseCooldownSecondsFromError()`, `classifyCallbackError()` (`browser_mismatch` for missing PKCE verifier vs `link_expired`), and per-email `sessionStorage` helpers (`readMagicLinkCooldownRemaining`, `writeMagicLinkCooldown`).
- **Hardened `/auth/callback` & `/login` (`src/app/auth/callback/route.ts`, `src/app/login/page.tsx`):**
  - Inspects `code`, `token_hash`+`type`, `error_code`, and `error_description` params; distinguishes `?error=browser_mismatch` (iOS Gmail opening in another browser/webview) vs `?error=link_expired`, while preserving `next`.
  - Redirects already-authenticated users cleanly to `safeNext` (`/plan`) on both `/auth/callback` and `/login` instead of showing stale expired-link errors.
- **Upgraded `LoginForm` (`src/components/auth/login-form.tsx`) & PL/UA copy (`types.ts`, `pl.ts`, `ua.ts`):**
  - Added synchronous `useRef` locks (`magicLinkSubmittingRef`, `googleSubmittingRef`) blocking rapid double-taps on both Magic Link and Google OAuth buttons.
  - Added 60-second per-email cooldown persisted in `sessionStorage` with live `1s` countdown (resilient to iOS background tab throttling) disabling both the initial send button and the resend button.
  - Upgraded the sent confirmation card with emerald styling, recipient email, ~1 min arrival & Spam/Promotions hint, same-browser iOS/PKCE hint, resend countdown, change-email action, and inline **"Kontynuuj z Google"** fallback button.
  - Reactive `errorKind` state translates errors immediately on `PL | UA` switching.
- **Double-click audit fixes & tests:**
  - Hardened `handleDeletePlan()` in `plan-viewer.tsx` (`actionInFlightRef`) and `handleAddManualDeal()` in `shopping-shell.tsx` (`addingDealIdsRef`).
  - Added auth helper test group #10 in `scripts/verify-edge-cases.ts` (10/10 PASS). Verified `verify-package-math.ts`, `tsc`, `lint`, and `build` (0 errors/warnings).

### Крок #14-fix (`c78b968`) — Lower Magic Link Cooldown to 30s & Resend SMTP Guidance
- Lowered `MAGIC_LINK_COOLDOWN_SEC` from `60` to `30` in `src/lib/auth/magic-link.ts` (used by `sessionStorage` expiry and error cooldown clamping).
- Confirmed `writeMagicLinkCooldown()` in `src/components/auth/login-form.tsx` runs only on `signInWithOtp` success or `isRateLimitAuthError(error)` — never on invalid email, non-rate-limit errors, or network exceptions.
- Updated test #10 in `scripts/verify-edge-cases.ts` (`10/10 PASS`). Verified `verify-package-math.ts`, `tsc`, `lint`, and `build` (0 errors/warnings).

### Крок #14-hide-ml (`729400c`) — Temporarily Hide Magic Link Behind Feature Flag
- Gated Magic Link UI & `sendMagicLink()` in `src/components/auth/login-form.tsx` behind `NEXT_PUBLIC_ENABLE_MAGIC_LINK === "true"` (disabled by default until custom domain + Resend SMTP is configured), leaving only **"Kontynuuj z Google" / "Увійти через Google"** visible on `/login`.
- Updated `profile.guestDescription` in `src/lib/i18n/pl.ts` and `src/lib/i18n/ua.ts` to reference Google login only.
- Documented `NEXT_PUBLIC_ENABLE_MAGIC_LINK=false` in `.env.example`. `/auth/callback` kept intact for Google OAuth PKCE and instant future re-enablement.

### Крок #15 (`654d29b`) — Admin Flyers Store Editing & Auto-Reset Inputs / Preview Table
- Extended `UpdateFlyerDatesSchema` (and exported `UpdateFlyerSchema` alias) in `src/lib/schemas.ts` with optional `store: StoreSlugSchema.optional()`.
- Updated `PATCH /api/flyers/[id]` (`src/app/api/flyers/[id]/route.ts`) to update `store` alongside `valid_from` / `valid_to` (deals automatically follow their parent flyer's `store`).
- Updated PL/UA labels in `src/lib/i18n/{types,pl,ua}.ts` (`Edytuj` / `Редагувати`, `Zapisz zmiany` / `Зберегти зміни`, `storeShort`, updated success/error notices).
- Upgraded `src/components/admin/admin-flyers-client.tsx`:
  - Added 2-column **Biedronka / Lidl** selector inside the inline edit panel on published flyers (`editStore` state synced in `startEditingFlyerDates`, persisted & reflected in `handleSaveFlyerDates`).
  - Added `clearUploadInputs()` clearing PDF file, PDF URL, images, and DOM file input `.value` refs; invoked automatically on successful parse inside `runParseWithAutoFallback()` (preserved on retries/errors).
  - Added synchronous `isPublishingRef` double-click guard to `handlePublish()` and automatically cleared `rows`, `parsedWithModel`, and upload inputs immediately after successful publish.

### Крок #16 (`7252911`) — Fix `generate-plan` Mix/5-Day Failure (Cascade Reorder, Compact Prompt Catalog & Timeouts)
- **Root cause (Vercel prod logs `dpl_4EMZ8x9RcUGN2a3HLcuio8JFFFc4`, `14:47 UTC` + live SDK probe):**
  - `Mix (Biedronka + Lidl)` had **191 active deals** across 5 flyers (`53,945` chars / ~18k input tokens as verbose JSON).
  - `gemini-3.6-flash` (#1) hung `>15s` even on a trivial 16-token prompt, burning its 20s timeout before aborting.
  - `gemini-3-flash-preview` (#2) succeeded on a compact 70-deal 5-day prompt in **`20.28s`**, so the old `18s` fallback timeout aborted it ~2s before completion.
  - `gemini-3.5-flash-lite` (#3) hit a transient Google `503 UNAVAILABLE` spike.
- Reordered `TASK_MODEL_CASCADES.generate_plan` in `src/lib/ai/models.ts` to **`gemini-3-flash-preview` → `gemini-3.5-flash-lite` → `gemini-3.6-flash`** (all 3 task cascades remain strictly disjoint) and updated `DEFAULT_GEMINI_MODEL` in `src/lib/ai/gemini.ts`.
- Created `src/lib/flyers/prompt-catalog.ts`: deduplicates deals by `(store, normalized name)` (preferring `pinnedDealIds`, then cheapest price), selects a mode-aware store/category-balanced subset (`MAX_GENERATE_PLAN_PROMPT_DEALS = 75`, `MAX_SWAP_MEAL_PROMPT_DEALS = 85`), and outputs a compact pipe-delimited table (~7× smaller than JSON: `7,437` vs `51,959` chars).
- Updated `POST /api/generate-plan` and `POST /api/swap-meal` to use `prompt-catalog.ts` (keeping full `availableDeals` for grounding validation and `pinnedDealIds` for Zero Waste reuse), tightened `recipe_steps` verbosity (`2–3` short steps, max 12 words), tuned `generate-plan` timeouts (`32s / 18s / 14s`, `totalBudgetMs: 53s`), and added dedicated localized `generator.errors.aiOverloaded` PL/UA message for `503`/`429`.
- Added test #11 in `scripts/verify-edge-cases.ts` (`11/11 PASS`). Verified `verify-package-math.ts`, `tsc`, `lint`, and `build` (0 errors/warnings).

### Крок #17 (`3d9a2f1`) — 410-Test Live Stress Suite & Targeted Fixes
- **Read-only stress test across 5 live flyers (191 deals, 2027-01-01):**
  - Deterministic matrix: **324/324 PASS** (0 flagged across all stores × 6 modes × staples × 9 exclusion sets).
  - `generate_plan` on `gemini-3-flash-preview`: 5/8 PASS (10.98–30.74s), **3/8 TIMEOUT at 40s** on 5–7 day plans.
  - `generate_plan` on `gemini-3.5-flash-lite`: 43/48 PASS (1–2d: 2.7–5.5s, 3–4d: 5.3–10.5s, 5–6d: 9.1–12.1s, 7d: 11.6–16.9s), **4/48 `zod_error` (8.3%)** — all identical `ingredients_used[i].amount_g <= 0`, 1/48 transient `503`, 0 grounding errors, 0 airfryer >15m, 0 UA non-Cyrillic; 2 budget-overrun warnings on exact-minimum `high_protein` budgets (+20% to +36% from whole-package rounding).
  - Extra seed runs: 4/6 OK (5.9–7.3s), 2/6 transient `503`.
  - `swap_meal` on `gemini-3.1-flash-lite`: **17/17** non-RPM-limited PASS (**100% Zero Waste reuse**, 0 Zod/grounding/slot/title/airfryer/UA issues, p50 `1637ms`, p95/max `1826ms`); 7/24 hit Free-Tier RPM (`429`).
- **Fixes applied:**
  - Created `src/lib/ai/sanitize-meals.ts` (`sanitizeGeneratedPlanPayload`, `sanitizeSwappedMealPayload`): clamps `pantry_staple` `amount_g <= 0` → `5g`, drops unused zero-amount `deal_id`/`staple_id` entries when another positive-amount non-pantry ingredient exists (preserves invalid state if it's the sole ingredient), clamps `airfryer_15m` `prep_time_min > 15` → `15`, and clamps tiny negative rounding noise (`-0.5..0`) in macros.
  - Added `minimum: 1` to `amount_g` in `GENERATED_PLAN_JSON_SCHEMA` & `SWAPPED_MEAL_JSON_SCHEMA` + reinforced rule #4 in both prompts.
  - Promoted **`gemini-3.5-flash-lite`** (500 RPD, 11–16s on 7d) to #1 in `TASK_MODEL_CASCADES.generate_plan` & `DEFAULT_GEMINI_MODEL`, keeping `gemini-3-flash-preview` as #2 (`24s / 28s / 14s`, `totalBudgetMs: 53s`).
  - Added test #12 in `scripts/verify-edge-cases.ts` (`12/12 PASS`), updated test #11 primary assertion.
  - Live re-tested all 4 previously failing cases (`lite-03`, `lite-27`, `lite-35`, `lite-37`): **4/4 PASS** (`6.58s–13.18s`, 0 raw zero-amount ingredients). Verified `verify-package-math.ts`, `tsc`, `lint`, and `build` (0 errors/warnings).

### Крок #18 (`23921b9`) — Beta Readiness Polish, Fallback Audit & Sharing UX
- **Whole-package budget transparency (no DB migration):**
  - Added `budgetWholePackageNote` (PL/UA) in `PlanGeneratorWizard` Step 2 (`tight` warning + muted caption under `comfortable`) and Step 4 (below summary card when budget is set).
  - Stored optional `targetBudgetPln` per `planId` in `localStorage` (`gazetkaplan_plan_budgets`, bounded to 30 entries) via `src/lib/selected-plan.ts`, wired through `PlanShell` (`handlePlanGenerated` / `handlePlanDeleted`), and passed `profileWeeklyBudgetPln` fallback for `>= 5`-day plans into `PlanViewer`.
  - Rendered a subtle non-alarmist info note in `PlanViewer` when `total_estimated_pln > resolvedTargetBudget * 1.05`.
- **Prompt catalog filter-order guard & `503` retry UX:**
  - Confirmed `filterDealsForPlan()` runs strictly before `selectAndFormatDealsForPrompt()` in both `POST /api/generate-plan` and `POST /api/swap-meal` and added explicit invariant comments.
  - Added `isRetryableError` state + inline **`Spróbuj ponownie` / `Спробувати ще раз`** button (`wizard-retry-generate-button`, preserving all wizard selections and protected by `isSubmittingRef`) for HTTP `502`/`503`/`504`/`408`, non-JSON `>= 500`, and network errors.
- **Live fallback audit (`gemma-4-31b-it` & `gemini-3.6-flash`):**
  - `gemma-4-31b-it` timed out at `25,014ms` / `25,023ms` with `responseJsonSchema` + `systemInstruction`, and returned HTTP `503 UNAVAILABLE` (`143ms`) in plain prompt mode.
  - `gemini-3.6-flash` passed cleanly with `ThinkingLevel.LOW` + `responseJsonSchema` (`15,827ms`, valid Zod, `"Pierś z kurczaka z brokułami"`).
  - Exported pure `normalizeAttemptForModel(model, contents, config)` in `src/lib/ai/gemini.ts` and wired it into both `generateContentSingleModel()` and `generateContentWithFallback()`: strips `thinkingConfig`, `responseMimeType`, `responseJsonSchema`, `responseSchema`, and `systemInstruction` for Gemma models and appends plain-text system/JSON-schema instructions without mutating caller inputs (disjoint cascades preserved).
- **Beta sharing polish:**
  - Added `metadataBase` (`NEXT_PUBLIC_SITE_URL` fallback `https://gazetka-meal-planner.vercel.app`), `alternates.canonical`, `openGraph` (`pl_PL`, `uk_UA`), and `twitter` card tags in `src/app/layout.tsx`.
  - Added compact **`Zgłoś błąd / Opinia` / `Повідомити про баг / Відгук`** card in `/profile` footer using validated `NEXT_PUBLIC_FEEDBACK_URL` (fallback `https://github.com/Izdormu/gazetka-meal-planner/issues/new`) and documented both optional env vars in `.env.example`.
- **Verification:** Added test #13 in `scripts/verify-edge-cases.ts` (`13/13 PASS`). Verified `verify-package-math.ts`, `tsc`, `lint`, and `build` (0 errors/warnings, 25 routes).

### Крок #19 (`8fe6533`) — Recipe Library Foundation (Stage 1): Migration 013, Likes/Dislikes & Auto-Capture of AI Candidates
- **Live DB Migration (`supabase/migrations/013_recipes_and_feedback.sql`):**
  - Applied directly to `icxlfmmbqahkxhobnxur` via `npx supabase db query --remote=icxlfmmbqahkxhobnxur --yes -f ...` and verified tables, columns, RLS flags, policies, and RPCs.
  - Created `public.recipes` (`candidate` / `approved` / `archived`, `seed` / `ai_promoted` / `admin`, single-language-safe title CHECK, GIN indexes on `slot_types`/`mode_tags`, `fingerprint` dedup key, Bayesian `quality_score` default `0.6500`), `public.recipe_feedback` (`vote IN (-1, 1)`, PK `(user_id, recipe_id)`), and added nullable `deals.ingredient_key` & `meals.recipe_id`.
  - Enabled strict RLS (`recipes`: `SELECT` approved or user-linked; `recipe_feedback`: `SELECT` own; all writes server-side `service_role` only).
  - Created `SECURITY DEFINER` RPCs (executable only by `service_role`): `recompute_recipe_score(p_recipe_id)` and `increment_recipe_counter(p_recipe_id, p_column)`.
- **Shared helpers (`src/lib/recipes/`):**
  - `scoring.ts`: Bayesian quality score (`prior=0.65`, `m=5`) + `shouldShowCommunityHitBadge` (`>= 3` votes AND score `>= 0.72`).
  - `ingredient-keys.ts`: Polish diacritic-safe mapper (~65 core supermarket items), role classifier, and allergen flag inference (honors `bez laktozy` / `bez glutenu`).
  - `candidates.ts`: deterministic SHA-256 `buildRecipeFingerprint`, PL+UA `buildRecipeSlug`, `detectMealLanguage`, `inferCookMethod`, and lazy `ensureCandidateRecipeForMeal()` (scales ingredients to 1 portion, never overwrites `approved` recipes, handles `23505` races, links `meals.recipe_id`).
- **API & Implicit Signals:**
  - New `POST /api/meals/[id]/feedback` (SSR auth + ownership check, Zod `{ vote: -1 | 0 | 1 }`, lazy candidate capture, upsert/delete vote, atomic `recompute_recipe_score`).
  - Non-blocking `repeat_count` increment in `POST /api/meals/cook-two-days` (copies `recipe_id` and preserves on rollback).
  - Non-blocking `swap_out_count` increment on outgoing recipe in `POST /api/swap-meal` (resets `recipe_id: null` on replacement and preserves on rollback).
  - Hydrated `user_vote` and `is_community_hit` on `MealView` inside `src/lib/plans/load-user-plans.ts`.
- **`/plan` UI & i18n (PL/UA):**
  - Added tactile `👍` / `👎` buttons on meal cards in `PlanViewer` with per-meal `useRef` double-tap lock, optimistic toggle with rollback, sibling meal sync in `PlanShell`, and guest login prompt.
  - Added **`Twój faworyt` / `Твій фаворит`** (`user_vote === 1`) and **`Hit społeczności` / `Хіт спільноти`** (`is_community_hit`) micro-badges.
- **Verification:** Added test #14 in `scripts/verify-edge-cases.ts` (`14/14 PASS`). Verified `verify-package-math.ts`, `tsc`, `lint`, and `build` (0 errors/warnings).

### Крок #20 (`86bfeeb`) — Recipe Library (Stage 2): `/admin/recipes` Moderation UI, Deal Key Backfill & 131 PL/UA Seed Catalog
- **Deal `ingredient_key` Audit, Hardening & Backfill:**
  - Upgraded `src/lib/recipes/ingredient-keys.ts` with canonical registry exports (`INGREDIENT_KEY_DEFINITIONS`, `CANONICAL_INGREDIENT_KEYS`, `MEAT_AND_FISH_INGREDIENT_KEYS`, `LACTOSE_DAIRY_INGREDIENT_KEYS`, `INGREDIENT_ALLERGENS_BY_KEY`) and strict precedence/word-boundary rules fixing real-world false positives (`Mlekovita` butter, `Polędwica z dorsza`, `Salami pepperoni`, `Parówki z szynki`, `Bułka ze skyrem`, `Ser topiony z szynką`, `Mleko kokosowe`, `Masło orzechowe`, `Oliwki nadziewane papryką`, juices/sodas, `bez zalewy olejowej`).
  - Wired `inferIngredientKey(deal.name)` into `POST /api/flyers/publish` so all newly published deals auto-tag.
  - Added idempotent `scripts/backfill-deal-ingredient-keys.ts` (`--dry-run` / `--apply`) and ran live on `icxlfmmbqahkxhobnxur`: coverage jumped from `66.0%` (`126/191`) → **`87.4%` (`167/191`)** (remaining 24 rows are non-culinary sodas, juices, iced coffee, frozen pizzas/mixes, kumkwat/pomelo).
- **Curated 131-Recipe PL/UA Starter Seed Catalog:**
  - Authored 131 distinct, original, 1-portion recipes across `src/lib/recipes/seed/{types,breakfasts,mains-poultry-meat,mains-fish-vege,snacks-sides,index}.ts` + `seed-data.ts`:
    - Slots: `breakfast: 34`, `lunch: 69`, `dinner: 80`, `snack: 36`
    - Modes: `budget: 68`, `high_protein: 63`, `airfryer_15m: 29`, `student: 74`, `vege: 70`, `lactose_free: 85`
    - Seasonal highlight: **5 `duck` recipes** (`kaczka`).
  - Added `src/lib/recipes/validate-seed.ts` + `scripts/verify-recipes-seed.ts` + idempotent `scripts/seed-recipes.ts` (`--dry-run` / `--apply`, never overwrites telemetry, `archived`, `admin`, or `ai_promoted` rows).
  - Ran `scripts/seed-recipes.ts --apply` live: **`131` inserted, `0` updated, `0` skipped** — verified live in `public.recipes`.
- **Admin Moderation UI & APIs (`/admin/recipes`):**
  - Added `AdminRecipesQuerySchema`, `AdminCreateRecipeSchema`, `AdminUpdateRecipeSchema` in `src/lib/schemas.ts` and `src/lib/admin/recipes.ts` (`validateApprovalReadiness`, `listAdminRecipes`).
  - Added admin-guarded `GET`/`POST /api/admin/recipes` and `PATCH`/`DELETE /api/admin/recipes/[id]` (approval readiness gate requiring PL+UA title & steps, `slot_types`, and `ingredients`; HTTP `409` on duplicate fingerprint/slug).
  - Added **`Przepisy` / `Рецепти`** tab to `AdminNavTabs`, created `src/app/admin/recipes/page.tsx`, `src/components/admin/admin-recipes-client.tsx`, and `src/components/admin/recipe-editor-modal.tsx` with KPI pills, filters, telemetry (`👍`/`👎`/`↻`/`⇄`/score), structured ingredient editor, PL/UA editing, one-click approve/archive/delete with `useRef` double-click guards.
- **i18n & Verification:** Added complete PL/UA `adminTabs.recipes` and `adminRecipes` dictionaries and test #15 in `scripts/verify-edge-cases.ts`. Verified: `verify-recipes-seed.ts` (`131` valid), `verify-edge-cases.ts` (`15/15 PASS`), `verify-package-math.ts` (`PASS`), `tsc` (`0`), `lint` (`0`), `build` (`0`, 29 routes).

### Крок #21 — Hybrid Recipe Engine (Stage 3): Deterministic Matcher, Zero-Waste Scoring & Instant Library Swaps
- **Feature Switch & Staple Keys:**
  - Added `HYBRID_RECIPE_MATCHER_ENABLED=true` kill-switch to `.env.example` (defaults to enabled unless explicitly `"false"`).
  - Added explicit canonical `ingredient_key` on all 16 staples in `src/lib/store-staples.ts`, exported `resolveStapleIngredientKey()`, and hardened `getAvailableStoreStaples()` for PL/UA allergen synonyms (`молоко`/`лактоз`/`яйц`/`глютен`).
- **Deterministic Matcher & RLS Loader (`src/lib/recipes/matcher.ts`, `src/lib/recipes/load-for-matching.ts`):**
  - Implemented `isHybridMatcherEnabled()`, `SAFE_EQUIVALENT_KEYS`, `matchPlanFromRecipes()`, and `matchSwapFromRecipes()` with strict deal-first Zero Waste binding (`pinnedDealIds`, then cheapest PLN/g), optional staple binding, pantry essentials mapping (`salt`, `pepper`, `water`, `oil`, `olive_oil`), `household_size` scaling with per-1-portion derived macros, Bayesian `quality_score` + `repeat_count` − `swap_out_count` + personal like boost (`+22`) + dislike hard-exclusion + ~18% exploration boost for `<3`-vote recipes + anti-repetition penalties + seasonal featured deal boost (`duck`, `salmon`, `cod`, `white_fish`, `beef`, `pork_ribs`, `shrimp`).
  - Added `loadApprovedRecipesForMatching()` using strictly the authenticated SSR client (RLS-scoped; returns `null` on error for seamless AI fallback).
- **Hybrid Plan Generation & Instant Swaps (`POST /api/generate-plan`, `POST /api/swap-meal`, `src/lib/schemas.ts`):**
  - Added `ingredient_key` to `deals` select in `POST /api/generate-plan`; preserved invariant `filterDealsForPlan()` strictly BEFORE recipe matching AND BEFORE prompt-catalog capping.
  - Supports 3 generation modes returning `generationSource`: **Fast Path (`library`, 0 Gemini calls, works without `GEMINI_API_KEY`)**, **Hybrid Partial (`hybrid`, `>= 50%` slots filled deterministically; Gemini generates ONLY missing slots with `pinnedDealIds` & already-planned titles)**, and **Full AI Fallback (`ai`)**.
  - Extended `SwapMealRequestSchema` with `strategy: z.enum(["auto", "library", "ai"]).optional().default("auto")`.
  - **Quota & Telemetry Design Note:** No fake rows are written to `ai_usage_logs`, keeping `/admin/usage` Free-Tier Gemini RPD/RPM telemetry accurate. Fast Path plans still count fairly toward the user's `5/24h` plan quota via `meal_plans` in `src/lib/user-quota.ts`. Instant library swaps cost 0 Gemini calls and **0 AI swap quota**; the `15/24h` AI swap quota (`429`) is enforced strictly right before Gemini is invoked (`strategy === "ai"` or library miss).
- **UI & i18n (`PL` & `UA`):**
  - Exported `GenerationSource` and added `generationSource?` to `SavedPlanBundle` (`src/types/plan-view.ts`); forwarded from `PlanGeneratorWizard`.
  - Added `planView.sourceBadges` (`Baza przepisów`/`База рецептів`, `Hybryda`/`Гібрид`, `AI`/`ШІ`), `planView.swappedLibrarySuccess`, and `planView.swapWithAiCta` (`Wymyśl nowe (AI)`/`Придумати нову (ШІ)`) in `src/lib/i18n/{types,pl,ua}.ts`.
  - In `PlanViewer`: added compact header source pill, unblocked primary `"Zamień danie"` button from AI swap quota (`strategy: "auto"`), preserved `user_vote`/`is_community_hit` on library swaps, and rendered inline `"Wymyśl nowe (AI)" / "Придумати нову (ШІ)"` follow-up button in the swap feedback banner (disabled when AI quota exhausted).
- **Verification (`scripts/verify-recipe-matcher.ts` — 9 unit assertions + live read-only 108-scenario matrix on `icxlfmmbqahkxhobnxur`, 0 DB writes, 0 Gemini calls):**
  - **Live matrix (5 flyers valid `2027-01-02`, 131 approved recipes, 191 deals; 6 modes × 3 stores × 1/3/7d × `includeStaples: [false, true]`):**
    - Fast Path (`library`): **`78 / 108 (72.2%)`**
    - Hybrid Partial (`hybrid`): **`6 / 108 (5.6%)`** (combined **`77.8%`**)
    - Full AI Fallback (`ai`): **`24 / 108 (22.2%)`**
    - Avg match latency: **`3.15 ms`** · Avg promo items/meal: **`3.04`**
    - Diet/allergen violations: **`0`** · Fast Path calc failures: **`0`**
    - Per-mode (`18` each): `budget` `9/0/9`, `high_protein` `15/0/3`, `airfryer_15m` `15/0/3`, `student` `15/3/0`, `vege` `15/3/0`, `lactose_free` `9/0/9`.
  - Full suite: `verify-recipe-matcher.ts` (9/9 + live matrix PASS), `verify-recipes-seed.ts` (131 valid), `verify-edge-cases.ts` (15/15 PASS), `verify-package-math.ts` (PASS), `tsc` (0), `lint` (0), `build` (0, 29 routes).

---

## Manual Setup Checklist (Google OAuth & Vercel)
1. **Google Cloud Console:**
   - Create an **OAuth 2.0 Client ID** (Application type: **Web application**).
   - Add Authorized redirect URI: `https://icxlfmmbqahkxhobnxur.supabase.co/auth/v1/callback`.
2. **Supabase Dashboard (`icxlfmmbqahkxhobnxur`):**
   - Go to **Authentication → Providers → Google**, toggle **Enable**, and paste your Google **Client ID** and **Client Secret**.
   - Go to **Authentication → URL Configuration → Redirect URLs** and confirm `https://gazetka-meal-planner.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback` for local dev) are listed.
3. **Vercel Environment Variables:**
   - Add **`CRON_SECRET`** (random string) in `Production` for `GET /api/cron/cleanup-flyers`.
4. **Next verification checks:**
   - Switch **`PL | UA`** in header & `/profile`, confirm reload persistence and UA generation of a **1-day** plan (`1 день`, no `Повторити завтра` button, Polish store product names kept intact).
   - Confirm **`Увійти через Google` / `Kontynuuj z Google`** works end-to-end once Step 1–2 above are enabled.
