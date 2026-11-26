-- Migration 0003: SQL Analytics Views and Scheduled Daily Refresh

-- Live view for smaller deployments (Stage 1); reads market_stats_daily at scale (Stage 2/3)
create or replace view public.v_area_size_market_summary
with (security_invoker = true) as
select
  a.id as area_id,
  a.name as area_name,
  c.name as city_name,
  a.sqft_per_marla,
  p.marla_label as size_bucket,
  count(*)::int as listing_count,
  count(*) filter (where p.status = 'available')::int as available_count,
  count(*) filter (where p.status = 'sold')::int as sold_count,
  round(avg(p.price_per_sqft * a.sqft_per_marla), 0) as avg_price_per_marla,
  round((percentile_cont(0.5) within group (order by p.price_per_sqft * a.sqft_per_marla))::numeric, 0) as median_price_per_marla,
  round(avg(p.price_per_sqft), 0) as avg_price_per_sqft
from public.plots p
join public.areas a on a.id = p.area_id
join public.cities c on c.id = p.city_id
group by a.id, a.name, c.name, a.sqft_per_marla, p.marla_label;

-- Nightly refresh procedure for market_stats_daily (invoke via pg_cron at 02:00 UTC)
create or replace function public.refresh_market_stats_daily(target_day date default current_date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.market_stats_daily (
    area_id,
    size_bucket,
    day,
    listing_count,
    available_count,
    sold_count,
    avg_ppsf,
    median_ppsf,
    p25_ppsf,
    p75_ppsf
  )
  select
    p.area_id,
    p.marla_label as size_bucket,
    target_day as day,
    count(*)::int as listing_count,
    count(*) filter (where p.status = 'available')::int as available_count,
    count(*) filter (where p.status = 'sold')::int as sold_count,
    round(avg(p.price_per_sqft), 2) as avg_ppsf,
    round((percentile_cont(0.5) within group (order by p.price_per_sqft))::numeric, 2) as median_ppsf,
    round((percentile_cont(0.25) within group (order by p.price_per_sqft))::numeric, 2) as p25_ppsf,
    round((percentile_cont(0.75) within group (order by p.price_per_sqft))::numeric, 2) as p75_ppsf
  from public.plots p
  group by p.area_id, p.marla_label
  on conflict (area_id, size_bucket, day) do update set
    listing_count   = excluded.listing_count,
    available_count = excluded.available_count,
    sold_count      = excluded.sold_count,
    avg_ppsf        = excluded.avg_ppsf,
    median_ppsf     = excluded.median_ppsf,
    p25_ppsf        = excluded.p25_ppsf,
    p75_ppsf        = excluded.p75_ppsf;
end;
$$;

-- Uncomment after enabling pg_cron extension in Supabase Dashboard:
-- select cron.schedule(
--   'refresh-market-stats-daily',
--   '0 2 * * *',
--   $$select public.refresh_market_stats_daily(current_date);$$
-- );
