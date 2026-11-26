-- Migration 0002: Custom Access Token Hook + Row Level Security (RLS) + Storage Policies

-- 1. Custom Access Token Hook (injects app_role, is_active, must_change_password into JWT)
-- Enable this in Supabase Dashboard -> Authentication -> Hooks -> Custom Access Token Hook
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  claims jsonb;
  user_profile record;
begin
  select role, is_active, must_change_password
    into user_profile
  from public.profiles
  where id = (event ->> 'user_id')::uuid;

  claims := coalesce(event -> 'claims', '{}'::jsonb);

  if found then
    claims := jsonb_set(claims, '{app_role}', to_jsonb(user_profile.role));
    claims := jsonb_set(claims, '{is_active}', to_jsonb(user_profile.is_active));
    claims := jsonb_set(claims, '{must_change_password}', to_jsonb(user_profile.must_change_password));
  else
    claims := jsonb_set(claims, '{app_role}', '"member"'::jsonb);
    claims := jsonb_set(claims, '{is_active}', 'false'::jsonb);
    claims := jsonb_set(claims, '{must_change_password}', 'true'::jsonb);
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;

grant usage on schema public to supabase_auth_admin, authenticated;
grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;
grant select on table public.profiles to supabase_auth_admin;

-- Table & sequence privileges for authenticated (RLS enforces row-level authorization)
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.cities, public.areas, public.blocks, public.plots to authenticated;
grant select on table public.price_history, public.market_stats_daily, public.audit_log to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Helper predicates using (select auth.jwt()) for optimal query plan caching
create or replace function public.is_active_user()
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce(((select auth.jwt()) ->> 'is_active')::boolean, false);
$$;

create or replace function public.is_admin_user()
returns boolean
language sql
stable
set search_path = public
as $$
  select public.is_active_user()
    and ((select auth.jwt()) ->> 'app_role') = 'admin';
$$;

-- 2. Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.cities enable row level security;
alter table public.areas enable row level security;
alter table public.blocks enable row level security;
alter table public.plots enable row level security;
alter table public.price_history enable row level security;
alter table public.market_stats_daily enable row level security;
alter table public.audit_log enable row level security;

-- 3. Profiles policies
create policy "users read own profile or admin reads all"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.is_admin_user()
  );

create policy "users can clear own must_change_password"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()) and public.is_active_user())
  with check (
    id = (select auth.uid())
    and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
    and is_active = (select p.is_active from public.profiles p where p.id = (select auth.uid()))
  );

create policy "admin manages profiles"
  on public.profiles for all
  to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- 4. Lookup tables (read by active users, edited by admin)
create policy "active users read cities" on public.cities
  for select to authenticated using (public.is_active_user());
create policy "admin manages cities" on public.cities
  for all to authenticated using (public.is_admin_user()) with check (public.is_admin_user());

create policy "active users read areas" on public.areas
  for select to authenticated using (public.is_active_user());
create policy "admin manages areas" on public.areas
  for all to authenticated using (public.is_admin_user()) with check (public.is_admin_user());

create policy "active users read blocks" on public.blocks
  for select to authenticated using (public.is_active_user());
create policy "admin manages blocks" on public.blocks
  for all to authenticated using (public.is_admin_user()) with check (public.is_admin_user());

-- 5. Plots policies
create policy "active members read all plots"
  on public.plots for select
  to authenticated
  using (public.is_active_user());

create policy "active members insert own plots"
  on public.plots for insert
  to authenticated
  with check (
    public.is_active_user()
    and created_by = (select auth.uid())
  );

create policy "owner or admin updates plots"
  on public.plots for update
  to authenticated
  using (
    public.is_active_user()
    and (created_by = (select auth.uid()) or public.is_admin_user())
  )
  with check (
    public.is_active_user()
    and (created_by = (select auth.uid()) or public.is_admin_user())
  );

create policy "owner or admin deletes plots"
  on public.plots for delete
  to authenticated
  using (
    public.is_active_user()
    and (created_by = (select auth.uid()) or public.is_admin_user())
  );

-- 6. Price history & market stats (read by active users)
create policy "active users read price history"
  on public.price_history for select
  to authenticated
  using (public.is_active_user());

create policy "active users read market stats"
  on public.market_stats_daily for select
  to authenticated
  using (public.is_active_user());

-- 7. Audit log (admin only)
create policy "admin reads audit log"
  on public.audit_log for select
  to authenticated
  using (public.is_admin_user());

-- 8. Storage bucket for compressed plot photos (max 2MB, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'plot-photos',
  'plot-photos',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "active users read plot photos"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'plot-photos' and public.is_active_user());

create policy "active users upload plot photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'plot-photos' and public.is_active_user());
