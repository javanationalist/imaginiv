-- ============================================================================
-- Imaginiv Storage Manager — Minimal Secure Admin RLS Migration
-- File: supabase/migrations/20261103_storage_admin_policies.sql
--
-- Purpose:
--   1. Establishes an explicit `public.admin_users` allowlist table and a
--      `public.is_imaginiv_admin()` helper so backend RLS policies verify real
--      administrator identity rather than trusting client-side flags or granting
--      broad write access to arbitrary authenticated accounts.
--   2. Grants authorized administrators:
--      - SELECT on `storage.buckets` (required by `supabase.storage.listBuckets()`)
--      - SELECT, INSERT, UPDATE, DELETE on `storage.objects` (required to list
--        private buckets, upload, replace via `update()`, rename/move via `move()`,
--        create signed URLs, and delete via `remove()`).
--
-- Safety Guarantees:
--   - Non-destructive: does NOT drop existing tables, buckets, or public read policies.
--   - Does NOT disable RLS or grant anonymous write access.
--   - Run manually in the Supabase SQL Editor after reviewing and seeding your
--     authorized admin email(s) in Step 2 below.
-- ============================================================================

-- 1. Explicit Administrator Allowlist Table
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'admin_users'
      and policyname = 'Admins can read own allowlist record'
  ) then
    create policy "Admins can read own allowlist record"
      on public.admin_users
      for select
      to authenticated
      using (auth.uid() = user_id);
  end if;
end $$;

-- 2. Seed existing authorized Imaginiv admin user(s) from auth.users (edit email if needed)
insert into public.admin_users (user_id, email)
select id, lower(email)
from auth.users
where lower(email) in ('admin@imaginiv.site', 'imaginiv@tuta.io', 'zenobiagiven@gmail.com')
on conflict (user_id) do nothing;

-- 3. Security-definer helper for Storage & Table RLS checks
create or replace function public.is_imaginiv_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_imaginiv_admin() from public;
grant execute on function public.is_imaginiv_admin() to authenticated;

-- 4. Allow authorized admins to enumerate Storage buckets (`storage.listBuckets()`)
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'buckets'
      and policyname = 'Imaginiv admins can select buckets'
  ) then
    create policy "Imaginiv admins can select buckets"
      on storage.buckets
      for select
      to authenticated
      using (public.is_imaginiv_admin());
  end if;
end $$;

-- 5. Allow authorized admins to manage objects across project buckets (`storage.objects`)
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Imaginiv admins can select storage objects'
  ) then
    create policy "Imaginiv admins can select storage objects"
      on storage.objects
      for select
      to authenticated
      using (public.is_imaginiv_admin());
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Imaginiv admins can insert storage objects'
  ) then
    create policy "Imaginiv admins can insert storage objects"
      on storage.objects
      for insert
      to authenticated
      with check (public.is_imaginiv_admin());
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Imaginiv admins can update storage objects'
  ) then
    create policy "Imaginiv admins can update storage objects"
      on storage.objects
      for update
      to authenticated
      using (public.is_imaginiv_admin())
      with check (public.is_imaginiv_admin());
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Imaginiv admins can delete storage objects'
  ) then
    create policy "Imaginiv admins can delete storage objects"
      on storage.objects
      for delete
      to authenticated
      using (public.is_imaginiv_admin());
  end if;
end $$;
