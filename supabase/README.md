# Supabase Integration Guide

Right now the frontend runs in **Mock Mode** (`NEXT_PUBLIC_DATA_MODE=mock`) using realistic Islamabad/Rawalpindi plot data so you can test every workflow immediately.

When you are ready to connect your new Supabase project:

1. **Create a Supabase Project** in a nearby region (Mumbai `ap-south-1` or Singapore `ap-southeast-1`).
2. **Disable Public Signups:**
   - Go to **Authentication -> Providers -> Email** and turn **OFF** "Allow new users to sign up".
   - Enable MFA for your admin account.
3. **Run SQL Migrations & Seed:**
   - Execute `supabase/migrations/0001_initial_schema.sql`
   - Execute `supabase/migrations/0002_auth_hook_and_rls.sql`
   - Execute `supabase/migrations/0003_analytics_views_and_cron.sql`
   - Execute `supabase/seed.sql`
4. **Enable Custom Access Token Hook:**
   - Go to **Authentication -> Hooks -> Custom Access Token (JWT)** and select `public.custom_access_token_hook`.
   - Set JWT expiry to 900–3600 seconds.
5. **Create the First Admin:**
   - Create your admin user in **Authentication -> Users**, then insert their row into `public.profiles` with `role = 'admin'`, `is_active = true`, `must_change_password = false`.
6. **Configure Environment Variables:**
   - Copy `.env.example` to `.env.local`, fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and set `NEXT_PUBLIC_DATA_MODE=supabase`.
   - Use Supavisor transaction pooler (`port 6543`) for `DATABASE_URL`.
