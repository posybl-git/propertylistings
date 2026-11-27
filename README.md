# PlotPulse PK — Plot Listings & Market Analysis App

A private, mobile-first real estate registry and market intelligence application for recording plot listings, searching with shareable filters, and analyzing local market trends (starting with Islamabad & Rawalpindi).

Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Zod**, and **Supabase** (Auth, Postgres, RLS, Storage).

---

## Key Features

### 1. Private Access, Roles & Auth
- **No public signups:** Only a sign-in page (`/login`) with show/hide password toggle. Accounts are provisioned exclusively by an Admin.
- **Role-based permissions:**
  - **Admin:** Manage team users (`/admin/users`), create accounts with temporary passwords, reset passwords, activate/deactivate accounts, delete users, and edit any plot.
  - **Member:** Add plots, edit/delete own plots, search all listings, and view market analytics.
- **Forced first-login password change:** Users created with a temporary password (`must_change_password = true`) are gated at `/change-password` until they set a personal password.
- **Server-only Admin API:** User creation/management runs exclusively on the server (`/api/admin/users`) using `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Mobile-First Plot Entry & Editing (`/plots/new`, `/plots/[id]/edit`)
- **Cascading location dropdowns:** City → Area/Society (e.g., B-17 Multi Gardens, Faisal Hills, DHA Islamabad, Gulberg Greens, Bahria Town Rawalpindi, Chaklala Scheme III) → Phase/Block/Sector.
- **Dimensions as source of truth:** Size presets (`5 Marla 25×50`, `7 Marla 30×60`, `10 Marla 35×70`, `1 Kanal 50×90`) or custom `width × length` inputs.
- **Society-aware Marla calculation:** `sq_ft` is stored as the source of truth, and marla / price-per-marla adapt dynamically to each area's `sqft_per_marla` (`225` vs `272.25 sq ft`).
- **Validation & safeguards:** Real-time price sanity warnings, duplicate `(area, block, plot_number)` detection, and append-only `price_history` tracking.

### 3. Listings Grid, Search & Filters (`/plots`)
- **Minimalist `<PlotCard />` grid:** Responsive 1 / 2 / 3-column layout (`12` plots per page) with skeleton loading cards, empty state, and `Prev / Page X of Y / Next` pagination. Each card displays a `4:3` WebP photo (with top-left status badge, bottom-right photo count, and `"Click to see details"` hover overlay), PKR price, plot ID, and an icon-only Edit button.
- **Debounced search & URL-synced filters:** Instant local search (`250ms` debounced URL sync) across plot number, city, society, block, size label, notes, and contact.
- **Row 1 + Popover / Mobile Bottom Sheet:** Desktop shows Search, City, Society, Status segmented control (`All` / `Available` / `Sold`), `Filters` popover, and Sort (`Newest`, `Price`, `Size`). Mobile collapses to Search + `Filters` bottom-sheet drawer.
- **Contextual secondary filters & chips:** Block dropdown appears only after choosing a Society, alongside Size, Min/Max price (PKR Lac), and checkboxes (`Corner`, `Park-facing`, `Main Road`, `My Plots Only`). Active filters render as removable chips with a **Clear all** link.
- **Listing detail modal:** Clicking any card opens a modal with photo gallery, recorded & asking price, derived rate per marla and per sq ft, dimensions (`sq_ft`), features, contact, notes, creator info, and append-only `price_history` timeline.

### 4. Market Analysis Dashboard (`/analytics`)
- **Average vs. Median Price per Marla** grouped bar chart by society and size bucket.
- **Price Trends Over Time** multi-line chart derived from `price_history`.
- **Supply Counts** (Available vs. Sold) stacked bar chart.
- **Side-by-Side Area Comparison** for up to 3 societies at once (Avg/Marla, Median/Marla, Avg/Sq Ft, `sqft_per_marla`, supply counts, and trend %).
- **CSV Export** for filtered market data.

---

## Data Modes (`mock` vs `supabase`)

The app supports two runtime modes controlled by `NEXT_PUBLIC_DATA_MODE`:

- **`mock` (default in `.env.example`):** Runs with realistic Islamabad/Rawalpindi sample listings, demo personas (Admin, Member, Temp PW, Inactive), localStorage persistence, and local plot photography in `public/images/plots/`.
- **`supabase`:** Connects to live Supabase Auth, Postgres, RLS, and Storage.

---

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Leave `NEXT_PUBLIC_DATA_MODE=mock` for immediate frontend preview, or set `NEXT_PUBLIC_DATA_MODE=supabase` with your Supabase project credentials.

3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Verify types and production build:**
   ```bash
   npm run typecheck
   npm run build
   ```

---

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build optimized production bundle |
| `npm run start` | Start production server |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |

---

## Routes Overview

| Route | Purpose |
|---|---|
| `/login` | Sign-in page (plus quick demo account switcher in `mock` mode) |
| `/change-password` | Forced password change screen when `must_change_password = true` |
| `/plots` | Searchable, paginated plot listings with URL-synced filters & detail modal |
| `/plots/new` | Mobile-first plot entry form |
| `/plots/[id]/edit` | Edit or delete plot listing (enforces owner-or-admin rule) |
| `/analytics` | Market analysis charts, side-by-side comparison, and CSV export |
| `/admin/users` | Admin-only user management & audit log |
| `/api/admin/users` | Server-only Admin API route (`POST`, `PATCH`, `DELETE`) |

---

## Supabase Setup

Database migrations, RLS policies, custom JWT hook, analytics views, and Islamabad/Rawalpindi seed data live in [`supabase/`](./supabase/):

- `supabase/migrations/0001_initial_schema.sql` — Core tables, generated `sq_ft`/`price_per_sqft` columns, partitioned `price_history`, indexes, `market_stats_daily`, `audit_log`
- `supabase/migrations/0002_auth_hook_and_rls.sql` — `custom_access_token_hook`, JWT-based RLS policies, `plot-photos` storage bucket & grants
- `supabase/migrations/0003_analytics_views_and_cron.sql` — `v_area_size_market_summary` view and `refresh_market_stats_daily` function
- `supabase/seed.sql` — Islamabad & Rawalpindi cities, areas (`sqft_per_marla`), and blocks

To connect a Supabase project:

1. **Create a Supabase Project** in a nearby region (e.g., Mumbai `ap-south-1` or Singapore `ap-southeast-1`).
2. **Disable Public Signups:** In **Authentication -> Providers -> Email**, turn **OFF** "Allow new users to sign up", and enable MFA for your admin account.
3. **Run SQL Migrations & Seed:** Execute `0001_initial_schema.sql`, `0002_auth_hook_and_rls.sql`, `0003_analytics_views_and_cron.sql`, and `supabase/seed.sql` in order.
4. **Enable Custom Access Token Hook:** In **Authentication -> Hooks -> Custom Access Token (JWT)**, select `public.custom_access_token_hook` and set JWT expiry to `900–3600` seconds.
5. **Create the First Admin:** Create your admin user in **Authentication -> Users**, then insert their row into `public.profiles` with `role = 'admin'`, `is_active = true`, `must_change_password = false`.
6. **Configure `.env.local`:** Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, set `NEXT_PUBLIC_DATA_MODE=supabase`, and use the Supavisor transaction pooler (`port 6543`) for `DATABASE_URL`.

---

## Project Structure

```text
├── public/images/plots/       # Plot listing photos for mock/demo mode
├── src/
│   ├── app/                   # Next.js App Router pages & API routes
│   ├── components/            # AppShell, PlotCard, PlotFiltersBar, PlotForm, AnalyticsCharts
│   ├── lib/
│   │   ├── supabase/          # Browser, server, admin, middleware & DB types
│   │   ├── analytics.ts       # Market summary, trend & CSV aggregators
│   │   ├── format.ts          # PKR Lac/Crore & marla/sq ft helpers
│   │   ├── mock-data.ts       # Islamabad/Rawalpindi mock dataset
│   │   ├── store.tsx          # Unified client store (mock + supabase modes)
│   │   ├── types.ts           # Shared domain TypeScript interfaces
│   │   └── validation.ts      # Zod schemas & price sanity checks
│   └── middleware.ts          # Session & JWT claims enforcement in supabase mode
├── supabase/                  # SQL migrations & seed data
├── plot-app-plan-and-architecture.md
└── .env.example
```
