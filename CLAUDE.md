# FoodPlanner — Project Context

## Goal
Build a responsive food planner website, usable on both PC and mobile.

## Requirements
- Responsive design (mobile + desktop)

## Data
- Persistent across devices — requires backend + database
- Users will need accounts (login) to sync their data

## Tech Stack
- **Frontend**: Next.js 16 (App Router) + React 19 + Tailwind CSS v4
- **Backend/DB**: Supabase (PostgreSQL + Auth)
- **Language**: TypeScript
- **Project root**: `E:\FoodPlanner\web\`

## Key Files
- `web/app/providers.tsx` — Auth context, navigation header, route protection
- `web/app/auth/page.tsx` — Login/signup
- `web/app/config/page.tsx` — Meal management (Config tab)
- `web/app/planner/page.tsx` — Weekly meal planner (Planner tab)
- `web/app/history/page.tsx` — Past weeks history (History tab)
- `web/lib/supabase.ts` — Lazy Supabase client via `getSupabase()`
- `web/types/index.ts` — Shared TypeScript types
- `supabase-schema.sql` — DB schema to run in Supabase SQL editor

## Database Tables
- `meals` — user's configured meals
- `meal_ingredients` — ingredients per meal (product_name, amount)
- `weekly_plans` — one row per user per week (week_start = Monday date)
- `plan_meals` — meals in a plan (slot_type: 'main'|'extra', slot_index)

## Setup Steps (for new environment)
1. Create a Supabase project at supabase.com
2. Run `supabase-schema.sql` in the Supabase SQL editor
3. Copy project URL + anon key into `web/.env.local`
4. `cd web && npm install && npm run dev`

## Tabs

### 1. Configuration Tab
- Create and manage meals
- Each meal has a name + ingredient list (product name + amount)

### 2. Weekly Meal Planner Tab
- Plan meals for the upcoming week
- 3 generic meal slots for the whole week (dropdowns selecting from configured meals list)
- Additional extra meals section with addable lines (user can add as many as needed)

### 3. Buy List Tab
- Shows all ingredients needed for the current week's planned meals
- Grouped by meal name
- Tap/click items to check them off (done items move to a "Done" section with strikethrough)
- Uncheck all button

### 4. History Tab
- View previous weeks' meal plans
- Read-only view of past weekly plans

