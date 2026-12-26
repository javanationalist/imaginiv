-- ============================================================================
-- Imaginiv Portfolio Projects — Centralized Management & Secure RLS Migration
-- File: supabase/migrations/20261226_portfolio_items.sql
--
-- Purpose:
--   Creates `public.portfolio_items` to centralize all Portfolio project and
--   video metadata managed inside the Admin Dashboard under "Portfolio".
--   - Public visitors (`anon`, `authenticated`) can SELECT visible items only.
--   - Only verified admins (`public.is_imaginiv_admin()`) can SELECT hidden
--     items, INSERT, UPDATE, or DELETE records.
--   - Seeds the two existing Portfolio projects without duplicating records or
--     storing temporary signed URL tokens as permanent video references.
-- ============================================================================

create table if not exists public.portfolio_items (
  id text primary key,
  project_name text not null,
  section_name text not null default 'Portfolio',
  url_hash text not null unique,
  description text not null default '',
  video_file_label text not null default '',
  video_url text not null default '',
  storage_bucket text not null default 'portfolio',
  storage_object_path text not null default '',
  expected_ratio text not null default '16 / 9',
  aspect_label text not null default '',
  concept_link text not null default '',
  video_duration_seconds numeric,
  video_format text not null default 'MP4',
  subtitle_file_name text,
  subtitle_storage_path text,
  subtitle_url text,
  subtitle_language text not null default 'en',
  subtitle_format text not null default 'WebVTT (.vtt)',
  subtitle_status text not null default 'unavailable'
    check (subtitle_status in ('available', 'unavailable', 'checking', 'error')),
  poster_url text,
  poster_storage_path text,
  playback_status text not null default 'unknown'
    check (playback_status in ('playable', 'unavailable', 'checking', 'unknown')),
  display_order integer not null default 0,
  is_visible boolean not null default true,
  layout_variant text not null default 'text-first'
    check (layout_variant in ('text-first', 'video-first')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.portfolio_items enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'portfolio_items'
      and policyname = 'Public can read visible portfolio_items'
  ) then
    create policy "Public can read visible portfolio_items"
      on public.portfolio_items
      for select
      to anon, authenticated
      using (is_visible = true);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'portfolio_items'
      and policyname = 'Admins can select all portfolio_items'
  ) then
    create policy "Admins can select all portfolio_items"
      on public.portfolio_items
      for select
      to authenticated
      using (public.is_imaginiv_admin());
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'portfolio_items'
      and policyname = 'Admins can insert portfolio_items'
  ) then
    create policy "Admins can insert portfolio_items"
      on public.portfolio_items
      for insert
      to authenticated
      with check (public.is_imaginiv_admin());
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'portfolio_items'
      and policyname = 'Admins can update portfolio_items'
  ) then
    create policy "Admins can update portfolio_items"
      on public.portfolio_items
      for update
      to authenticated
      using (public.is_imaginiv_admin())
      with check (public.is_imaginiv_admin());
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'portfolio_items'
      and policyname = 'Admins can delete portfolio_items'
  ) then
    create policy "Admins can delete portfolio_items"
      on public.portfolio_items
      for delete
      to authenticated
      using (public.is_imaginiv_admin());
  end if;
end $$;

-- Seed existing Imaginiv Portfolio entries (non-destructive; never stores temporary signed tokens)
insert into public.portfolio_items (
  id,
  project_name,
  section_name,
  url_hash,
  description,
  video_file_label,
  video_url,
  storage_bucket,
  storage_object_path,
  expected_ratio,
  aspect_label,
  concept_link,
  video_duration_seconds,
  video_format,
  subtitle_language,
  subtitle_format,
  subtitle_status,
  playback_status,
  display_order,
  is_visible,
  layout_variant
)
values
  (
    'cafe-storytelling',
    'Coffee Storytelling',
    'Portfolio',
    'cafe-storytelling',
    'A barista interview presented through voice-over and supported by visuals of the cafe.',
    'output 002.mp4',
    'https://yjrdbggomigcotijziqf.supabase.co/storage/v1/object/public/portfolio/video/output%20002.mp4',
    'portfolio',
    'video/output 002.mp4',
    '9 / 16',
    'Portrait 9:16',
    '/project#concept-01',
    null,
    'MP4',
    'en',
    'WebVTT (.vtt)',
    'unavailable',
    'unknown',
    1,
    true,
    'text-first'
  ),
  (
    'cinematic-cafe-experience',
    'Cinematic Coffee Experience',
    'Portfolio',
    'cinematic-cafe-experience',
    'A visual-driven video showcasing the cafe experience through cinematic footage, music, and ambient sound.',
    'output 001.mp4',
    '',
    'portfolio',
    'video/output 001.mp4',
    '16 / 9',
    'Landscape 16:9',
    '/project#concept-02',
    54.53,
    'MP4',
    'en',
    'WebVTT (.vtt)',
    'unavailable',
    'unknown',
    2,
    true,
    'video-first'
  )
on conflict (id) do nothing;
