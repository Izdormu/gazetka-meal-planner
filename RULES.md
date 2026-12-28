# GazetkaPlan — Project Rules & Architecture

## Overview
**GazetkaPlan** is a mobile-first Progressive Web App (PWA) for the Polish market: an AI-powered weekly meal planner built strictly around current promotional flyers (*gazetki*) from **Biedronka** and **Lidl**.

---

## Tech Stack
- **Framework:** Next.js (App Router, TypeScript)
- **Styling & UI:** Tailwind CSS + `shadcn/ui` (mobile-first responsive design)
- **Backend & Database:** Supabase (PostgreSQL with Row Level Security, Auth, Storage)
- **AI Engine:** Google GenAI SDK (`@google/genai` with Gemini Flash)
- **Validation:** Zod (strict schema validation for all AI outputs, API payloads, and forms)

---

## Core Product Rules

### 1. 100% Flyer-Driven
- Recipes and meal plans must **ONLY** use active promotional items present in the `deals` table (linked to an `active` flyer in `flyers`) plus basic pantry staples: **salt, pepper, oil, and water**.
- **Never invent ingredients** outside the active flyer deals and those four pantry staples.
- Every ingredient entry in `meals.ingredients_used` must reference either a valid `deal_id` from the active `deals` table or an explicitly flagged basic pantry staple (`salt`, `pepper`, `oil`, `water`).

### 2. Universal Modes
- Users can switch presets on the **same weekly flyer** without changing the underlying source deals:
  - `high_protein` — **Wysokie Białko** (High Protein)
  - `airfryer_15min` — **AirFryer <15 min** (Fast AirFryer meals under 15 minutes)
  - `budget` — **Budżetowy** (Lowest cost per portion)
  - `student` — **Studencki** (Minimal equipment, quick prep, low budget)
  - `vegetarian` — **Wegetariański** (Meat-free flyer deals only)

### 3. Smart Swap + Zero Waste
- Shopping lists are always calculated in **whole retail packages** (`packages_count` based on `deals.package_weight_g`).
- Multi-meal plans prioritize **Zero Waste**: ingredients bought in a package (e.g., a 500 g pack of chicken breast or 1 kg of carrots) are reused across multiple meals so nothing goes to waste.
- **Smart Swap:** Swapping a single meal must:
  1. Replace the meal using active flyer deals (preferring ingredients already in the current plan to preserve Zero Waste reuse).
  2. Recalculate `shopping_items.packages_count` in whole packages.
  3. Recompute `meal_plans.total_estimated_pln` and `meal_plans.total_saved_pln`.

### 4. Localization & Language Policy
- **Codebase:** All code, identifiers, comments, SQL tables/columns, and internal documentation must be written in **English**.
- **User Interface:** All user-facing UI text must be in **Polish (`pl`)**, stored in a structured i18n dictionary (`src/lib/i18n/`) so **Ukrainian (`uk`)** and other locales can be added without refactoring components.
- Never hardcode user-facing copy directly inside React components.

---

## Engineering Standards
- **Strict AI Validation:** Every Gemini Flash response must be parsed and validated through a Zod schema before persisting to PostgreSQL or rendering in the UI.
- **Database Security:** Row Level Security (RLS) must remain enabled on all public tables. User-owned tables (`user_profiles`, `meal_plans`, `meals`, `shopping_items`) are strictly scoped to `auth.uid()`. Public catalog tables (`flyers`, `deals`) are read-only for clients (active flyers only) and writable exclusively via `service_role`.
- **Mobile-First PWA:** Every screen is designed first for 375–430 px mobile viewports with safe-area padding, bottom navigation, clear touch targets (≥44 px), and installable PWA metadata.
