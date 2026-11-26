-- Plot Listings & Market Analysis App
-- Migration 0001: Core tables, generated columns, partitioning, and indexes

-- Extensions
create extension if not exists pg_trgm with schema extensions;

-- 1. Profiles (extends auth.users; public signup disabled in Supabase Auth settings)
create table if not exists public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  name                 text not null,
  email                text not null unique,
  role                 text not null default 'member' check (role in ('admin', 'member')),
  is_active            boolean not null default true,
  must_change_password boolean not null default true,
  team_id              uuid null, -- future delegated/team admin support
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- 2. Lookup tables: Cities -> Areas/Societies -> Phases/Blocks/Sectors
create table if not exists public.cities (
  id         int generated always as identity primary key,
  name       text not null unique,
  slug       text not null unique,
  sort_order int not null default 0
);

create table if not exists public.areas (
  id             int generated always as identity primary key,
  city_id        int not null references public.cities(id) on delete restrict,
  name           text not null,
  slug           text not null,
  sqft_per_marla numeric(6,2) not null default 225.00 check (sqft_per_marla > 0),
  sort_order     int not null default 0,
  unique (city_id, slug)
);

create table if not exists public.blocks (
  id         int generated always as identity primary key,
  area_id    int not null references public.areas(id) on delete restrict,
  name       text not null,
  slug       text not null,
  sort_order int not null default 0,
  unique (area_id, slug)
);

-- 3. Plots (length x width and sq_ft are source of truth; marla derived via area.sqft_per_marla)
create table if not exists public.plots (
  id             bigint generated always as identity primary key,
  city_id        int not null references public.cities(id),
  area_id        int not null references public.areas(id),
  block_id       int not null references public.blocks(id),
  plot_number    text not null,
  length_ft      numeric(6,2) not null check (length_ft > 0),
  width_ft       numeric(6,2) not null check (width_ft > 0),
  sq_ft          numeric(10,2) generated always as (length_ft * width_ft) stored,
  marla_label    text not null, -- human-readable derived preset/label e.g. '5 Marla', '1 Kanal'
  price          bigint not null check (price > 0),
  asking_price   bigint null check (asking_price is null or asking_price > 0),
  price_per_sqft numeric(12,2) generated always as (price / (length_ft * width_ft)) stored,
  status         text not null default 'available' check (status in ('available', 'sold')),
  features       jsonb not null default '{"corner": false, "parkFacing": false, "mainRoad": false}'::jsonb,
  contact        text null,
  notes          text null,
  photos         text[] not null default '{}',
  created_by     uuid not null references auth.users(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Indexes tuned for search, duplicate check, keyset pagination, and RLS
create index if not exists idx_plots_main_filter
  on public.plots (area_id, status, sq_ft, price);

create index if not exists idx_plots_duplicate_check
  on public.plots (block_id, lower(plot_number));

create index if not exists idx_plots_keyset_created
  on public.plots (created_at desc, id desc);

create index if not exists idx_plots_created_by
  on public.plots (created_by);

create index if not exists idx_plots_available_partial
  on public.plots (area_id, price, sq_ft)
  where status = 'available';

create index if not exists idx_plots_search_trgm
  on public.plots using gin ((plot_number || ' ' || coalesce(notes, '')) extensions.gin_trgm_ops);

-- 4. Price history (append-only, partitioned by year)
create table if not exists public.price_history (
  id          bigint generated always as identity,
  plot_id     bigint not null,
  price       bigint not null check (price > 0),
  recorded_at timestamptz not null default now(),
  primary key (id, recorded_at)
) partition by range (recorded_at);

create table if not exists public.price_history_2025
  partition of public.price_history
  for values from ('2025-01-01 00:00:00+00') to ('2026-01-01 00:00:00+00');

create table if not exists public.price_history_2026
  partition of public.price_history
  for values from ('2026-01-01 00:00:00+00') to ('2027-01-01 00:00:00+00');

create table if not exists public.price_history_2027
  partition of public.price_history
  for values from ('2027-01-01 00:00:00+00') to ('2028-01-01 00:00:00+00');

create index if not exists idx_price_history_plot_date
  on public.price_history (plot_id, recorded_at desc);

create index if not exists idx_price_history_recorded_brin
  on public.price_history using brin (recorded_at);

-- Automatically append price_history on insert or price change
create or replace function public.record_plot_price_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.price is distinct from old.price) then
    insert into public.price_history (plot_id, price, recorded_at)
    values (new.id, new.price, now());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_record_plot_price_history on public.plots;
create trigger trg_record_plot_price_history
  after insert or update of price on public.plots
  for each row execute function public.record_plot_price_history();

-- 5. Daily pre-aggregated market stats (refreshed by pg_cron)
create table if not exists public.market_stats_daily (
  area_id         int not null references public.areas(id),
  size_bucket     text not null, -- e.g. '5 Marla', '7 Marla', '10 Marla', '1 Kanal', 'Other'
  day             date not null,
  listing_count   int not null default 0,
  available_count int not null default 0,
  sold_count      int not null default 0,
  avg_ppsf        numeric(12,2) not null default 0,
  median_ppsf     numeric(12,2) not null default 0,
  p25_ppsf        numeric(12,2) not null default 0,
  p75_ppsf        numeric(12,2) not null default 0,
  primary key (area_id, size_bucket, day)
);

-- 6. Admin Audit Log
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid not null references auth.users(id),
  action      text not null, -- e.g. 'user.create', 'user.deactivate', 'user.reset_password'
  target_id   text null,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists idx_audit_log_created_at
  on public.audit_log (created_at desc);
