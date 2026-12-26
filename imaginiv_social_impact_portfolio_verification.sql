-- ============================================================================
-- IMAGINIV — Social Impact & Portfolio Verification Script (READ-ONLY)
-- File: imaginiv_social_impact_portfolio_verification.sql
--
-- Project:
--   Website:              https://imaginiv.site (GitHub Pages base: /imaginiv/)
--   Supabase Project Ref: yjrdbggomigcotijziqf
--
-- Purpose:
--   Run AFTER `imaginiv_social_impact_portfolio_setup.sql` in the Supabase
--   SQL Editor. Every query below is strictly READ-ONLY (SELECT only) and
--   verifies:
--     1. Tables exist and Row-Level Security (RLS) is enabled.
--     2. Columns, data types, defaults, and nullability match frontend models.
--     3. Constraints (PK, UNIQUE, CHECK) and performance indexes exist.
--     4. Triggers for automatic `updated_at` timestamps exist.
--     5. RLS policies protect admin writes and expose only allowed public data.
--     6. Admin allowlist (`public.admin_users`) and helper function status.
--     7. `public.social_impact_page` seeded `'main'` record, top-level keys,
--        locked `proposed_label`, and nested item counts.
--     8. `public.portfolio_items` seeded records, identifiers, URL hashes,
--        display order, visibility, layout variants, media paths, subtitle
--        fields, and absence of temporary signed URL tokens (`?token=`).
--     9. Existing Storage buckets (checks whether `portfolio` exists and is public).
-- ============================================================================

-- 1. Tables & RLS Enabled Status
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as force_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('admin_users', 'social_impact_page', 'portfolio_items')
order by c.relname;

-- 2. Column Inventory & Data Types
select
  table_name,
  ordinal_position,
  column_name,
  data_type,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('admin_users', 'social_impact_page', 'portfolio_items')
order by table_name, ordinal_position;

-- 3. Constraints (Primary Key, Foreign Key, Unique, Check)
select
  tc.table_name,
  tc.conname as constraint_name,
  case tc.contype
    when 'p' then 'PRIMARY KEY'
    when 'u' then 'UNIQUE'
    when 'c' then 'CHECK'
    when 'f' then 'FOREIGN KEY'
    else tc.contype::text
  end as constraint_type,
  pg_get_constraintdef(tc.oid) as definition
from pg_constraint tc
join pg_class c on c.oid = tc.conrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('admin_users', 'social_impact_page', 'portfolio_items')
order by tc.table_name, constraint_type, tc.conname;

-- 4. Indexes
select
  tablename as table_name,
  indexname as index_name,
  indexdef as definition
from pg_indexes
where schemaname = 'public'
  and tablename in ('admin_users', 'social_impact_page', 'portfolio_items')
order by tablename, indexname;

-- 5. Triggers (`updated_at` automation)
select
  event_object_table as table_name,
  trigger_name,
  action_timing,
  event_manipulation,
  action_statement
from information_schema.triggers
where trigger_schema = 'public'
  and event_object_table in ('social_impact_page', 'portfolio_items')
order by event_object_table, trigger_name;

-- 6. RLS Policies (Public tables + Storage policies for review)
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual as using_expression,
  with_check as with_check_expression
from pg_policies
where (schemaname = 'public' and tablename in ('admin_users', 'social_impact_page', 'portfolio_items'))
   or (schemaname = 'storage' and tablename in ('buckets', 'objects'))
order by schemaname, tablename, policyname;

-- 7. Admin Allowlist & Helper Function Verification
select
  count(*) as seeded_admin_count,
  array_agg(email order by email) as admin_emails
from public.admin_users;

select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  p.prosecdef as is_security_definer,
  p.proconfig as function_config
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('is_imaginiv_admin', 'set_updated_at')
order by p.proname;

-- 8. Social Impact Seeded Record & Content Structure Verification
select
  id,
  jsonb_typeof(content) as content_type,
  content->'header'->>'title' as header_title,
  content->'header'->>'proposed_label' as proposed_label,
  content->'program'->>'name' as program_name,
  content->'sdgs'->>'badge' as sdg_badge,
  jsonb_array_length(coalesce(content->'glance'->'items', '[]'::jsonb)) as glance_items_count,
  jsonb_array_length(coalesce(content->'program'->'problems', '[]'::jsonb)) as problems_count,
  jsonb_array_length(coalesce(content->'objectives'->'objectives', '[]'::jsonb)) as objectives_count,
  jsonb_array_length(coalesce(content->'activities'->'stages', '[]'::jsonb)) as stages_count,
  jsonb_array_length(coalesce(content->'impact'->'items', '[]'::jsonb)) as impact_items_count,
  jsonb_array_length(coalesce(content->'sustainability'->'items', '[]'::jsonb)) as sustainability_items_count,
  created_at,
  updated_at
from public.social_impact_page
order by id;

-- 8b. Social Impact Top-Level Section Keys (Expect 9 keys)
select
  id,
  array_agg(k order by k) as top_level_keys
from public.social_impact_page,
     jsonb_object_keys(content) as k
group by id;

-- 9. Portfolio Seeded Records, Ordering, Visibility & Media References
select
  id,
  project_name,
  section_name,
  url_hash,
  display_order,
  is_visible,
  layout_variant,
  expected_ratio,
  aspect_label,
  concept_link,
  video_file_label,
  video_format,
  video_duration_seconds,
  storage_bucket,
  storage_object_path,
  case
    when video_url = '' then '(empty — uses client fallback or awaiting permanent public URL)'
    else video_url
  end as video_url_status,
  (video_url ~* '(/object/sign/|[?&]token=)') as contains_signed_token_warning,
  subtitle_file_name,
  subtitle_storage_path,
  subtitle_language,
  subtitle_format,
  subtitle_status,
  playback_status,
  poster_url,
  created_at,
  updated_at
from public.portfolio_items
order by display_order asc, id asc;

-- 9b. Portfolio Data Quality Guards (Expect 0 rows for each anomaly check)
select 'duplicate_url_hash' as check_name, url_hash as detail
from public.portfolio_items
group by url_hash
having count(*) > 1
union all
select 'temporary_signed_video_url' as check_name, id as detail
from public.portfolio_items
where video_url ~* '(/object/sign/|[?&]token=)'
union all
select 'temporary_signed_subtitle_url' as check_name, id as detail
from public.portfolio_items
where coalesce(subtitle_url, '') ~* '(/object/sign/|[?&]token=)'
union all
select 'missing_project_name' as check_name, id as detail
from public.portfolio_items
where btrim(project_name) = '';

-- 10. Storage Bucket Readiness Check (`portfolio` must exist and be public for public video URLs)
select
  id as bucket_id,
  name as bucket_name,
  public as is_public,
  created_at
from storage.buckets
where id in ('portfolio', 'article-covers', 'banners', 'the-imaginers', 'assets')
order by id;

-- 11. Expected Portfolio Video Objects Check (confirms objects exist in Storage)
select
  bucket_id,
  name as object_path,
  metadata->>'mimetype' as mime_type,
  metadata->>'size' as size_bytes,
  updated_at
from storage.objects
where bucket_id = 'portfolio'
  and name in ('video/output 001.mp4', 'video/output 002.mp4')
order by name;
