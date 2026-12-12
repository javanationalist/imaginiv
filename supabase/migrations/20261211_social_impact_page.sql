-- ============================================================================
-- Imaginiv Social Impact Page — Minimal Secure RLS Migration
-- File: supabase/migrations/20261211_social_impact_page.sql
--
-- Purpose:
--   Creates `public.social_impact_page` singleton table (`id = 'main'`) to
--   store editable JSON content for the public `/social-impact` page.
--   - Public visitors can SELECT `id = 'main'` so changes appear live.
--   - Only verified admins (`public.is_imaginiv_admin()`) can INSERT or UPDATE.
-- ============================================================================

create table if not exists public.social_impact_page (
  id text primary key,
  content jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.social_impact_page enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'social_impact_page'
      and policyname = 'Public can read social_impact_page'
  ) then
    create policy "Public can read social_impact_page"
      on public.social_impact_page
      for select
      to anon, authenticated
      using (true);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'social_impact_page'
      and policyname = 'Admins can insert social_impact_page'
  ) then
    create policy "Admins can insert social_impact_page"
      on public.social_impact_page
      for insert
      to authenticated
      with check (
        id = 'main'
        and public.is_imaginiv_admin()
      );
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'social_impact_page'
      and policyname = 'Admins can update social_impact_page'
  ) then
    create policy "Admins can update social_impact_page"
      on public.social_impact_page
      for update
      to authenticated
      using (id = 'main' and public.is_imaginiv_admin())
      with check (id = 'main' and public.is_imaginiv_admin());
  end if;
end $$;
