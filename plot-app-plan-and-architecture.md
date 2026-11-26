# Plot Listings & Market Analysis App

**Final Plan + Architecture for 1 Million Users**

**What it is:** A private, mobile-first web app where admin-created users record plot listings, search them with filters, and analyze the local market (Islamabad/Rawalpindi first).

**Stack:** Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (Auth, Postgres, RLS) + Recharts

---

# Part 1: Final Plan

## 1. Access & Auth

- First admin is created once via the Supabase dashboard or a seed script.
- Public signup is **disabled** in Supabase settings. There is only a sign-in page.
- Admin creates users from **Admin → Users** (name, email, role, temporary password).
- Admin can reset passwords, deactivate (`is_active`), or delete users.
- First login forces a password change (`must_change_password` flag, enforced by middleware).
- The user-creation route is server-only and uses the service role key (never exposed to the client).
- Roles: **Admin** (manage users, edit all data) and **Member** (add plots, edit own, search, analyze).

## 2. Plot Entry (mobile-first form)

- **Location:** cascading dropdowns: City → Area/Society (Faisal Hills, B-17) → Phase/Block/Sector.
- **Size:** presets (5, 7, 10 marla, 1 kanal) plus dimension options (25×50, 30×60, 35×70).
- **Fields:** plot number, price, asking price, features (corner, park-facing, main road), status (available/sold), contact, notes, optional photos.
- **Auto-calculated:** sq ft and price per marla / per sq ft.
- **Validation:** price sanity checks and a duplicate warning (same area, block, plot number).

## 3. Search & Filters

- Filters: location, size, price range, status, features.
- Applied filters are **highlighted as removable chips**, with a "Clear all" button.
- On mobile, filters open in a bottom sheet. The URL reflects the filters so searches can be shared.
- Paginated results, with sorting by price, date, and size.

## 4. Market Analysis

- Average and median price per marla by area and size.
- Price trends over time per area.
- Side-by-side area comparison.
- Supply counts (available vs. sold).
- Computed in SQL views or aggregate queries, not on the client.
- Later: CSV export.

## 5. Database (core tables)

- `profiles` (id, name, role, is_active, must_change_password)
- `cities`, `areas`, `blocks` (lookup tables)
- `plots` (location FKs, length, width, sq_ft, marla_label, features, status, created_by)
- `price_history` (plot_id, price, recorded_at)
- **RLS:** members read all plots and edit only their own. Admin edits all. Inactive users are blocked.
- **Indexes:** area, block, size, price, status, created_at.

## 6. Key Design Rules

- Store **length × width and sq ft** as the source of truth. Marla is a derived label, because marla size varies by society (225 vs 272.25 sq ft).
- Keep **price history** with dates instead of overwriting prices.
- Use dropdowns instead of free text to keep data clean for analysis.
- Use `(select auth.uid())` in RLS policies and Supabase's connection pooler for performance.
- Enable MFA on the admin account.

## 7. Build Order

1. Auth, admin user creation, roles, forced password change
2. Lookup tables and plot entry form
3. List, search, and highlighted filter chips
4. Basic analytics (average price per marla by area)
5. Trends, comparison, CSV export

## 8. Honest Notes (Plan)

- Admin-set passwords are the weakest link. The temporary password plus forced change reduces the risk. A password-setup link is safer if you can relax the strict "admin provides credentials" rule.
- Market analysis is only as good as the data. Collect real entries for a few weeks before building the charts.

---

# Part 2: Architecture for 1 Million Users

The plan above stays unchanged. This part covers only how to build it so it holds up at 1M registered users.

## 1. Load Assumptions

| Metric | Estimate |
|---|---|
| Registered users | 1,000,000 |
| Daily active users | 100k to 150k |
| Peak concurrent users | 5k to 10k |
| Peak requests | 300 to 800 per second |
| Plots at maturity | 5M to 15M rows |
| Price history | 30M to 50M rows |
| Read/write ratio | About 95 / 5 (search and analytics dominate) |

These are estimates. Replace them with real numbers as you collect traffic. This is a read-heavy workload, which is the easiest profile for Postgres.

## 2. System Architecture

```
 Mobile browsers (PWA, mobile-first)
            |
   CDN + WAF + edge rate limiting
            |
   Next.js app tier (stateless, auto-scaled)
   - Server Components + cached lookups
   - Route Handlers / Server Actions
   - Middleware (JWT claims check)
            |
   +--------+-----------------------+
   |        |                       |
 Supabase  Supavisor pooler    Supabase Storage + CDN
 Auth      (transaction mode)  (compressed photos)
   |        |
   |   Postgres PRIMARY ---- streaming ---> READ REPLICA(S)
   |   (writes, auth, RLS)                  (search, analytics)
   |        |
   |   pg_cron: refresh summaries, partition maintenance
   |
 Background jobs (queue): bulk user creation, CSV export
            |
 Observability: pg_stat_statements, Sentry, uptime alerts
```

## 3. Layer by Layer

### Region and latency

Put the database and the Next.js functions in the same region, as close to Pakistan as available (Mumbai or Singapore; check current Supabase regions). A server in a distant region from the database adds latency to every query.

### App tier

- Stateless, so it scales horizontally with no session affinity.
- Use Server Components for list and analytics pages, which keeps client bundles small for mobile networks.
- Cache lookup data (cities, areas, blocks, size presets) with tag-based revalidation. These almost never change, so most requests never touch the database.
- Lazy-load Recharts only on analytics pages.

### Auth at scale

- Use a Supabase **custom access token hook** to put `app_role`, `is_active` and `must_change_password` into the JWT. RLS and middleware then read claims instead of querying `profiles` on every request.
- Tradeoff: claims go stale until the token refreshes. Use short JWT expiry (15 to 60 minutes), and when the admin deactivates a user, also revoke their sessions through the admin API.
- The service role key lives only in server environment variables, used only in admin routes that re-verify the caller is an admin.

### Connections

Always use the Supavisor pooler (transaction mode) from serverless code. Never use direct connections from functions.

## 4. Database Design for Scale

```sql
-- plots: derived values are generated, not computed in the app
create table plots (
  id            bigint generated always as identity primary key,
  city_id       int not null, area_id int not null, block_id int not null,
  plot_number   text not null,
  length_ft     numeric(6,2) not null, width_ft numeric(6,2) not null,
  sq_ft         numeric(10,2) generated always as (length_ft * width_ft) stored,
  price         bigint not null check (price > 0),
  price_per_sqft numeric(12,2) generated always as (price / (length_ft * width_ft)) stored,
  status        text not null default 'available',
  features      jsonb not null default '{}',
  created_by    uuid not null references auth.users(id),
  created_at    timestamptz not null default now()
);

-- price_history: partitioned by time
create table price_history (
  plot_id bigint not null, price bigint not null,
  recorded_at timestamptz not null default now()
) partition by range (recorded_at);
```

### Indexes

- `(area_id, status, sq_ft, price)` for the main filter combination
- `(block_id, plot_number)` for the duplicate warning
- `(created_at desc, id desc)` for keyset pagination
- `(created_by)` for "my plots" and RLS
- Partial index on `status = 'available'`
- `pg_trgm` index on plot number and notes if you add text search
- `price_history`: `(plot_id, recorded_at desc)` plus a BRIN index on `recorded_at`, with monthly or yearly partitions created by `pg_cron`

### Marla handling

`areas` stores `sqft_per_marla`, and the marla label is derived from it, so 225 vs 272.25 never gets baked into plot rows.

### RLS (same rules as the plan, optimized)

```sql
create policy "members read plots" on plots for select
  using ((select auth.jwt() ->> 'is_active')::boolean);

create policy "owner or admin edits" on plots for update
  using ((created_by = (select auth.uid()))
         or (select auth.jwt() ->> 'app_role') = 'admin');
```

## 5. Search

- Keyset pagination only (`WHERE (created_at, id) < (:last_created, :last_id)`), never `OFFSET`.
- Page size 20 to 50, enforced on the server.
- Filters are validated with Zod, mapped to parameterized queries, and mirrored in the URL (which is also what drives the highlighted chips).
- Route search and analytics reads to a **read replica** once primary CPU shows pressure. Check the current Supabase docs for how read replica routing is configured.

## 6. Market Analysis at Scale

Never aggregate millions of rows per request.

- `market_stats_daily(area_id, size_bucket, day, listing_count, available_count, sold_count, avg_ppsf, median_ppsf, p25, p75)`, filled by a nightly `pg_cron` job (median via `percentile_cont`).
- Area trends and side-by-side comparison read from this table, so each query touches hundreds of rows instead of millions.
- Alternatively use materialized views with `REFRESH ... CONCURRENTLY`.
- Cache analytics responses for 5 to 15 minutes in the Next.js data cache.
- Heavy refresh jobs run on the primary during off-peak hours, or on the replica.

## 7. Storage and Photos

- Compress and resize on the client before upload (target about 200 to 400 KB).
- Enforce size and type limits with storage policies, and a max photo count per plot.
- Serve through the CDN, with image transformations for thumbnails in lists.

## 8. Admin User Management at Scale

The plan stays admin-created accounts only, so the architecture supports it at volume:

- Single create (as planned) plus **bulk CSV import**, processed by a background job in batches that respect Auth Admin API rate limits, with per-row success and failure reporting.
- The Admin → Users page is server-paginated and searchable, never a full list.
- Temporary passwords are shown once, with `must_change_password` enforced by middleware via the JWT claim.
- All admin actions go to an `audit_log` table.

## 9. Abuse Protection

Because every member can read all plots, one account could scrape everything. Without changing access rules:

- Per-user rate limits on search and export (Redis-based such as Upstash, or a Postgres counter table)
- Hard cap on page size
- CSV export as an async job with a daily quota
- Audit log and an alert on unusual read volume

## 10. Reliability and Security

- Point-in-time recovery and daily backups enabled, with a tested restore.
- Admin MFA, WAF, sign-in rate limiting, and RLS enabled on every table.
- Run Supabase's security and performance advisors before each release.

## 11. Growth Stages (don't pay for 1M on day one)

| Stage | Users | Setup |
|---|---|---|
| 1 | Up to 10k | Small/medium compute, pooler, correct indexes, summary tables |
| 2 | 10k to 100k | Larger compute, caching tuned, rate limiting, monitoring alerts |
| 3 | 100k to 1M | XL-class compute, read replica, partitioned history, async jobs |

**Scale triggers:** sustained CPU above about 60%, p95 query time above 200 ms, connection saturation, or storage near plan limits. Each trigger has a clear response (bigger compute, replica, index fix, partition).

Supabase pricing depends on compute, database size, bandwidth, and monthly active users, and changes over time. Check current pricing before committing to Stage 3.

## 12. Validation Before Launch

- Seed 10M plots and 40M price history rows in a staging project.
- Load test with k6 (search, filter combos, analytics, sign-in bursts) at 2x expected peak.
- Review `EXPLAIN ANALYZE` on every core query and fix sequential scans.

---

# Honest Notes (Architecture)

1. **Operations, not technology, is the limit.** The stack handles 1M. But one admin creating and supporting 1M accounts is not realistic, even with bulk import. The architecture supports it, but you will almost certainly need several admins or delegated admins eventually. Adding a nullable `team_id` column now costs almost nothing if you want that door open later.
2. **JWT claims trade freshness for speed.** Deactivation is instant only if you also revoke sessions, as described in the Auth at scale section.
3. **Data volume is an assumption.** If users add far fewer plots than estimated, you may never need Stage 3.
