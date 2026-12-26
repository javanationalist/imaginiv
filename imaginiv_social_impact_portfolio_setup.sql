-- ============================================================================
-- IMAGINIV — Social Impact & Portfolio Database Setup and Initial Data Seed
-- File: imaginiv_social_impact_portfolio_setup.sql
--
-- Project:
--   Website:              https://imaginiv.site (GitHub Pages base: /imaginiv/)
--   Supabase Project Ref: yjrdbggomigcotijziqf
--
-- Purpose:
--   Production-ready, idempotent PostgreSQL / Supabase setup script that:
--     1. Ensures `public.admin_users` allowlist and `public.is_imaginiv_admin()`
--        security-definer helper exist (matching 20261103_storage_admin_policies.sql).
--     2. Creates a reusable `public.set_updated_at()` trigger function.
--     3. Ensures `public.social_impact_page` singleton table exists, adds
--        `created_at` if missing, attaches `updated_at` trigger, enforces strict
--        constraints, enables RLS, and installs non-duplicate RLS policies.
--     4. Ensures `public.portfolio_items` table exists with full metadata
--        columns, constraints, performance indexes, `updated_at` trigger,
--        RLS enabled, and strict admin/public RLS policies.
--     5. Seeds ALL existing Social Impact content verbatim from
--        `src/data/socialImpactDefault.ts` (`id = 'main'`) using
--        `ON CONFLICT (id) DO NOTHING` so existing admin edits are NEVER overwritten.
--     6. Seeds ALL existing Portfolio project metadata verbatim from
--        `src/services/portfolioService.ts` (`cafe-storytelling` and
--        `cinematic-cafe-experience`) using `ON CONFLICT (id) DO NOTHING`.
--
-- Safety Guarantees:
--   - Atomic execution inside BEGIN ... COMMIT.
--   - Completely idempotent: safe to re-run without duplicating rows,
--     failing on existing policies/triggers/indexes, or overwriting admin edits.
--   - Non-destructive: NO DROP TABLE, NO TRUNCATE, NO DELETE.
--   - RLS remains enabled on all tables; anonymous write access is denied.
--   - Does NOT store temporary signed URL tokens (`?token=...`) in the database.
--   - Does NOT create/duplicate Storage buckets or upload media via SQL.
--   - Does NOT expose or require any service-role key.
--
-- How to Run:
--   1. Open Supabase Dashboard for project `yjrdbggomigcotijziqf`.
--   2. Navigate to SQL Editor -> New query.
--   3. Paste this entire file and click Run.
--   4. Afterwards, run `imaginiv_social_impact_portfolio_verification.sql`
--      to confirm schema, seeded data, constraints, indexes, and RLS policies.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. Administrator Allowlist & Helper Function
--    Preserves existing `supabase/migrations/20261103_storage_admin_policies.sql`
-- ============================================================================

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

-- Seed authorized Imaginiv administrator accounts already registered in auth.users
insert into public.admin_users (user_id, email)
select id, lower(email)
from auth.users
where lower(email) in (
  'admin@imaginiv.site',
  'imaginiv@tuta.io',
  'zenobiagiven@gmail.com'
)
on conflict (user_id) do nothing;

-- Security-definer helper used by Social Impact, Portfolio, and Storage RLS policies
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

-- ============================================================================
-- 2. Reusable updated_at Trigger Function
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ============================================================================
-- 3. Social Impact Singleton Table (`public.social_impact_page`)
--    Matches `src/services/socialImpactService.ts` and `SocialImpactContent`
-- ============================================================================

create table if not exists public.social_impact_page (
  id text primary key,
  content jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Non-destructive upgrade if table was previously created by 20261211_social_impact_page.sql
alter table public.social_impact_page
  add column if not exists created_at timestamptz not null default now();

-- Ensure `content` is always a JSON object (non-destructive guard)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'social_impact_page_content_object_check'
      and conrelid = 'public.social_impact_page'::regclass
  ) then
    alter table public.social_impact_page
      add constraint social_impact_page_content_object_check
      check (jsonb_typeof(content) = 'object');
  end if;
end $$;

-- Automatically maintain `updated_at` on row updates
drop trigger if exists trg_social_impact_page_updated_at on public.social_impact_page;
create trigger trg_social_impact_page_updated_at
  before update on public.social_impact_page
  for each row
  execute function public.set_updated_at();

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

-- Note: No DELETE policy is intentionally defined on `social_impact_page`
-- to protect the singleton page record from accidental deletion.

-- ============================================================================
-- 4. Portfolio Projects Table (`public.portfolio_items`)
--    Matches `src/services/portfolioService.ts` and `PortfolioProjectRecord`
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

-- Defensive integrity constraints (safe if table already existed)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'portfolio_items_url_hash_nonempty_check'
      and conrelid = 'public.portfolio_items'::regclass
  ) then
    alter table public.portfolio_items
      add constraint portfolio_items_url_hash_nonempty_check
      check (btrim(url_hash) <> '' and url_hash ~ '^[A-Za-z0-9-]+$');
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'portfolio_items_display_order_nonneg_check'
      and conrelid = 'public.portfolio_items'::regclass
  ) then
    alter table public.portfolio_items
      add constraint portfolio_items_display_order_nonneg_check
      check (display_order >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'portfolio_items_duration_positive_check'
      and conrelid = 'public.portfolio_items'::regclass
  ) then
    alter table public.portfolio_items
      add constraint portfolio_items_duration_positive_check
      check (video_duration_seconds is null or video_duration_seconds > 0);
  end if;
end $$;

-- Performance indexes for Admin ordering and public `/portfolio` query
create index if not exists idx_portfolio_items_display_order
  on public.portfolio_items (display_order asc);

create index if not exists idx_portfolio_items_visible_order
  on public.portfolio_items (is_visible, display_order asc);

-- Automatically maintain `updated_at` on row updates
drop trigger if exists trg_portfolio_items_updated_at on public.portfolio_items;
create trigger trg_portfolio_items_updated_at
  before update on public.portfolio_items
  for each row
  execute function public.set_updated_at();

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

-- ============================================================================
-- 5. Initial Data Seed — Social Impact Page (`id = 'main'`)
--    Verbatim transfer of `DEFAULT_SOCIAL_IMPACT_CONTENT` from
--    `src/data/socialImpactDefault.ts`.
--    Uses ON CONFLICT (id) DO NOTHING so admin edits are NEVER overwritten.
-- ============================================================================

insert into public.social_impact_page (id, content)
values (
  'main',
  $json${
  "header": {
    "title": "Social Impact",
    "subtitle": "Beyond business, creating social impact.",
    "proposed_label": "Proposed CSR Program",
    "notice": "The program below is a proposal created as part of the Creative Industry course (D4 Media Production, Universitas Negeri Surabaya). It has not been carried out yet. No activities, partners, participants, or results are claimed."
  },
  "glance": {
    "label": "At a glance (planned)",
    "items": [
      { "id": "glance-1", "label": "Status", "value": "Proposed" },
      { "id": "glance-2", "label": "Sessions", "value": "Four" },
      { "id": "glance-3", "label": "Session length", "value": "About 90 minutes" },
      { "id": "glance-4", "label": "Planned class size", "value": "20 to 30 participants" },
      { "id": "glance-5", "label": "SDG", "value": "4 · Quality Education" }
    ]
  },
  "commitment": {
    "heading": "Our Social Commitment",
    "body": "Imaginiv is a student creative agency. We work with content, visuals, and stories, so we see every day how easily information spreads online and how many people are never taught to use digital tools safely and confidently. We commit to using our creative skills to help young people learn, not only to promote ourselves."
  },
  "program": {
    "heading": "Our CSR Program",
    "name": "Imaginers Digital Basics",
    "background_label": "Background",
    "background": "Many students use smartphones and social media daily, yet are rarely taught how to check whether information is true, protect their personal data, respect other people's work, or use digital tools to create something useful.",
    "problems_label": "Problem we want to address",
    "problems": [
      { "id": "prob-1", "text": "Limited basic digital skills beyond entertainment and chatting" },
      { "id": "prob-2", "text": "Difficulty recognizing hoaxes and misleading content" },
      { "id": "prob-3", "text": "Low awareness of privacy, consent, and copyright online" }
    ]
  },
  "objectives": {
    "heading": "Objectives & Beneficiaries",
    "objectives_label": "Objectives",
    "objectives": [
      { "id": "obj-1", "text": "Teach basic digital and creative skills through short hands-on training" },
      { "id": "obj-2", "text": "Build digital literacy: checking information, protecting data, and using content ethically" },
      { "id": "obj-3", "text": "Provide free learning materials that anyone can reuse" }
    ],
    "beneficiaries_label": "Target beneficiaries",
    "beneficiaries": "Junior and senior high school students around Surabaya.",
    "planned_size_label": "Planned size",
    "planned_size": "One class of about 20 to 30 participants per cohort."
  },
  "activities": {
    "heading": "Program Activities",
    "format": "Planned format: four sessions of about 90 minutes each, in person or online.",
    "stages": [
      {
        "id": "stage-1",
        "stage": "Preparation",
        "plan": "Contact a school or community, confirm their needs, prepare modules and a simple pre-test"
      },
      {
        "id": "stage-2",
        "stage": "Session 1: Digital Basics",
        "plan": "Safe and productive use of devices, search, and common apps"
      },
      {
        "id": "stage-3",
        "stage": "Session 2: Digital Literacy",
        "plan": "Spotting hoaxes, checking sources, reading headlines critically"
      },
      {
        "id": "stage-4",
        "stage": "Session 3: Digital Ethics",
        "plan": "Privacy, personal data, consent, copyright, and responsible use of AI tools"
      },
      {
        "id": "stage-5",
        "stage": "Session 4: Create and Share",
        "plan": "Participants make a simple poster or short post using free tools, with feedback from the team"
      },
      {
        "id": "stage-6",
        "stage": "Evaluation",
        "plan": "Post-test and feedback form, then module improvements"
      }
    ],
    "facilitator_note": "Imaginiv members act as facilitators, with guidance from lecturers where needed."
  },
  "impact": {
    "heading": "Expected Social Impact",
    "items": [
      {
        "id": "imp-1",
        "label": "Output",
        "text": "A set of training modules, one class held per cohort, and participant works (poster or short post)"
      },
      {
        "id": "imp-2",
        "label": "Outcome",
        "text": "Participants are expected to improve in recognizing misleading information, protecting personal data, and using basic digital tools, as measured by pre-test and post-test comparison"
      },
      {
        "id": "imp-3",
        "label": "Long-term impact",
        "text": "A more critical, safer, and more capable young generation online, which supports their learning and future opportunities"
      }
    ]
  },
  "sdgs": {
    "heading": "SDGs Alignment",
    "badge": "SDG 4 · Quality Education",
    "explanation": "The program supports Target 4.4 (relevant skills among youth, including ICT skills) by giving students practical digital skills, and it supports inclusive access to learning through free materials."
  },
  "sustainability": {
    "heading": "Program Sustainability",
    "items": [
      { "id": "sust-1", "text": "Modules are published openly so other schools, teachers, and students can reuse them" },
      { "id": "sust-2", "text": "A facilitator guide lets future Imaginiv members or other student groups run the class" },
      { "id": "sust-3", "text": "Low-cost design: free tools, simple venues, and no specialized equipment" },
      { "id": "sust-4", "text": "Evaluation results are used to improve each new cohort" }
    ],
    "partnership_note": "Future partnerships with schools or campus programs are planned, but no partnership exists yet."
  }
}$json$::jsonb
)
on conflict (id) do nothing;

-- ============================================================================
-- 6. Initial Data Seed — Portfolio Projects (`public.portfolio_items`)
--    Verbatim transfer of `DEFAULT_PORTFOLIO_PROJECTS` from
--    `src/services/portfolioService.ts`.
--    IMPORTANT: Temporary signed URL tokens (`?token=...`) are intentionally
--    NOT stored in `video_url` for `cinematic-cafe-experience`; the frontend
--    continues to preserve its legacy fallback until an admin configures a
--    permanent public URL in the Admin Dashboard.
--    Uses ON CONFLICT (id) DO NOTHING so admin edits are NEVER overwritten.
-- ============================================================================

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
  subtitle_file_name,
  subtitle_storage_path,
  subtitle_url,
  subtitle_language,
  subtitle_format,
  subtitle_status,
  poster_url,
  poster_storage_path,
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
    null,
    null,
    null,
    'en',
    'WebVTT (.vtt)',
    'unavailable',
    null,
    null,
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
    null,
    null,
    null,
    'en',
    'WebVTT (.vtt)',
    'unavailable',
    null,
    null,
    'unknown',
    2,
    true,
    'video-first'
  )
on conflict (id) do nothing;

COMMIT;
