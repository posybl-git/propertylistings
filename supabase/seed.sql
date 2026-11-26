-- Seed lookup tables for Islamabad & Rawalpindi (run after 0001_initial_schema.sql)

insert into public.cities (name, slug, sort_order) values
  ('Islamabad', 'islamabad', 1),
  ('Rawalpindi', 'rawalpindi', 2)
on conflict (slug) do nothing;

-- Areas (note sqft_per_marla: 225 for most societies/CDA, 272.25 for standard/older blocks)
with city_ids as (
  select id, slug from public.cities
)
insert into public.areas (city_id, name, slug, sqft_per_marla, sort_order) values
  ((select id from city_ids where slug = 'islamabad'), 'B-17 Multi Gardens', 'b-17', 225.00, 1),
  ((select id from city_ids where slug = 'islamabad'), 'Faisal Hills', 'faisal-hills', 225.00, 2),
  ((select id from city_ids where slug = 'islamabad'), 'DHA Islamabad', 'dha-islamabad', 225.00, 3),
  ((select id from city_ids where slug = 'islamabad'), 'Gulberg Greens', 'gulberg-greens', 272.25, 4),
  ((select id from city_ids where slug = 'rawalpindi'), 'Bahria Town Rawalpindi', 'bahria-town-rwp', 225.00, 1),
  ((select id from city_ids where slug = 'rawalpindi'), 'Chaklala Scheme III', 'chaklala-scheme-3', 272.25, 2)
on conflict (city_id, slug) do nothing;

-- Blocks / Phases / Sectors
with area_ids as (
  select id, slug from public.areas
)
insert into public.blocks (area_id, name, slug, sort_order) values
  ((select id from area_ids where slug = 'b-17'), 'Block A', 'block-a', 1),
  ((select id from area_ids where slug = 'b-17'), 'Block B', 'block-b', 2),
  ((select id from area_ids where slug = 'b-17'), 'Block C', 'block-c', 3),
  ((select id from area_ids where slug = 'b-17'), 'Block E', 'block-e', 4),
  ((select id from area_ids where slug = 'b-17'), 'Block G', 'block-g', 5),
  ((select id from area_ids where slug = 'faisal-hills'), 'Executive Block', 'executive', 1),
  ((select id from area_ids where slug = 'faisal-hills'), 'Block A', 'block-a', 2),
  ((select id from area_ids where slug = 'faisal-hills'), 'Block B', 'block-b', 3),
  ((select id from area_ids where slug = 'faisal-hills'), 'Block C', 'block-c', 4),
  ((select id from area_ids where slug = 'dha-islamabad'), 'Phase 2 - Sector D', 'phase-2-d', 1),
  ((select id from area_ids where slug = 'dha-islamabad'), 'Phase 5 - Sector G', 'phase-5-g', 2),
  ((select id from area_ids where slug = 'gulberg-greens'), 'Block A (Residencia)', 'block-a', 1),
  ((select id from area_ids where slug = 'gulberg-greens'), 'Block D (Farmhouses)', 'block-d', 2),
  ((select id from area_ids where slug = 'bahria-town-rwp'), 'Phase 7', 'phase-7', 1),
  ((select id from area_ids where slug = 'bahria-town-rwp'), 'Phase 8 - Sector E', 'phase-8-e', 2),
  ((select id from area_ids where slug = 'chaklala-scheme-3'), 'Commercial / Lane 4', 'lane-4', 1)
on conflict (area_id, slug) do nothing;
