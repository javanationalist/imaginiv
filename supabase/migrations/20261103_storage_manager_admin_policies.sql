-- ============================================================================
-- Imaginiv — Minimal Secure Supabase Storage RLS Policies for /storage Manager
-- ============================================================================
-- Purpose:
--   Grants authenticated Imaginiv studio administrators permission to:
--     1. List existing buckets via `supabase.storage.listBuckets()`
--        (SELECT-only on `storage.buckets` — NEVER creates, modifies, or deletes buckets)
--     2. List, upload, replace (`upsert`), rename/move (`move`), and delete (`remove`)
--        objects in existing buckets via `storage.objects`.
--
-- Security Invariants:
--   - Does NOT disable Row-Level Security (RLS) on `storage.buckets` or `storage.objects`.
--   - Does NOT grant `anon` or unauthenticated visitors write access (`INSERT`, `UPDATE`, `DELETE`)
--     or bucket catalog enumeration (`storage.buckets`).
--   - Does NOT alter public read behavior of existing public buckets (`banners`,
--     `article-covers`, `the-imaginers`, `assets`).
--   - Optional stricter allowlist: If non-admin `authenticated` accounts are ever
--     introduced in the future, replace `(SELECT auth.uid()) IS NOT NULL` below with
--     your server-side admin check (for example `(SELECT public.is_admin())` or an
--     email/UUID check against an admin table).
-- ============================================================================

BEGIN;

-- 1. Allow authenticated administrators to enumerate existing buckets (READ-ONLY)
DROP POLICY IF EXISTS "imaginiv_admin_select_buckets" ON storage.buckets;
CREATE POLICY "imaginiv_admin_select_buckets"
  ON storage.buckets
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

-- 2. Allow authenticated administrators to browse objects across all buckets
--    (including `assets` and any private buckets, plus signed URL generation)
DROP POLICY IF EXISTS "imaginiv_admin_select_objects" ON storage.objects;
CREATE POLICY "imaginiv_admin_select_objects"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

-- 3. Allow authenticated administrators to upload new objects into existing buckets
DROP POLICY IF EXISTS "imaginiv_admin_insert_objects" ON storage.objects;
CREATE POLICY "imaginiv_admin_insert_objects"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

-- 4. Allow authenticated administrators to replace (`upsert: true`) and rename/move (`move`) objects
DROP POLICY IF EXISTS "imaginiv_admin_update_objects" ON storage.objects;
CREATE POLICY "imaginiv_admin_update_objects"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL)
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

-- 5. Allow authenticated administrators to delete individual objects (`remove`)
DROP POLICY IF EXISTS "imaginiv_admin_delete_objects" ON storage.objects;
CREATE POLICY "imaginiv_admin_delete_objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL);

COMMIT;
