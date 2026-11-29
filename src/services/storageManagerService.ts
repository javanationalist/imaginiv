/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabaseClient, getSupabaseProjectHost, isSupabaseConfigured } from './supabase';
import { authService } from './authService';
import {
  StorageBucketAccessMode,
  StorageBucketSummary,
  StorageObjectEntry,
  StorageSortField,
  StorageSortOrder,
} from '../types';

export const DEFAULT_MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB client usability safeguard
export const STORAGE_PAGE_SIZE = 60;

/**
 * Existing Imaginiv buckets referenced by the application codebase.
 * Used ONLY as read-only probe candidates when `storage.buckets` RLS hides `listBuckets()`,
 * and strictly verified against the live Supabase Storage endpoint before being shown.
 */
const KNOWN_PROJECT_BUCKET_CANDIDATES = [
  'banners',
  'article-covers',
  'the-imaginers',
  'assets',
] as const;

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'svg',
  'avif',
  'bmp',
  'ico',
]);

const EXTENSION_MIME_FALLBACK: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  pdf: 'application/pdf',
  json: 'application/json',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  zip: 'application/zip',
};

export interface BucketDiscoveryResult {
  ok: boolean;
  buckets: StorageBucketSummary[];
  bucketCatalogRestricted: boolean;
  catalogNotice: string | null;
  error: string | null;
}

export interface DirectoryListResult {
  ok: boolean;
  folders: StorageObjectEntry[];
  files: StorageObjectEntry[];
  hasMore: boolean;
  nextOffset: number;
  permissionDenied: boolean;
  error: string | null;
}

export interface SignedUrlResult {
  ok: boolean;
  signedUrl: string | null;
  expiresInSeconds: number;
  expiresAtIso: string | null;
  error: string | null;
}

export interface FileUploadOperationResult {
  ok: boolean;
  fullPath: string;
  isConflict?: boolean;
  wasReplaced?: boolean;
  error: string | null;
}

export function extractExtension(fileName: string): string {
  const clean = fileName.trim();
  const lastDot = clean.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === clean.length - 1) return '';
  return clean.slice(lastDot + 1).toLowerCase();
}

export function inferMimeTypeFromName(fileName: string, reportedMime?: string | null): string {
  if (reportedMime && typeof reportedMime === 'string' && reportedMime.trim()) {
    return reportedMime.trim();
  }
  const ext = extractExtension(fileName);
  return EXTENSION_MIME_FALLBACK[ext] || 'application/octet-stream';
}

export function isImageObject(fileName: string, mimeType: string): boolean {
  if (mimeType.toLowerCase().startsWith('image/')) return true;
  const ext = extractExtension(fileName);
  return IMAGE_EXTENSIONS.has(ext);
}

export function formatStorageBytes(bytes: number | null | undefined): string {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx += 1;
  }
  return `${value >= 10 || unitIdx === 0 ? value.toFixed(unitIdx === 0 ? 0 : 1) : value.toFixed(2)} ${units[unitIdx]}`;
}

/**
 * Normalizes a relative storage folder or object path inside a bucket.
 * Strips leading/trailing slashes and collapses duplicate slashes.
 */
export function normalizeStoragePath(rawPath: string): string {
  if (!rawPath) return '';
  return rawPath
    .trim()
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '');
}

export function joinStoragePath(...parts: (string | null | undefined)[]): string {
  return parts
    .map((p) => (p ? normalizeStoragePath(p) : ''))
    .filter(Boolean)
    .join('/');
}

export function getParentFolderPath(fullPath: string): string {
  const clean = normalizeStoragePath(fullPath);
  const idx = clean.lastIndexOf('/');
  return idx === -1 ? '' : clean.slice(0, idx);
}

export function getBaseFileName(fullPath: string): string {
  const clean = normalizeStoragePath(fullPath);
  const idx = clean.lastIndexOf('/');
  return idx === -1 ? clean : clean.slice(idx + 1);
}

export function splitPathSegments(folderPath: string): { label: string; fullPath: string }[] {
  const clean = normalizeStoragePath(folderPath);
  if (!clean) return [];
  const parts = clean.split('/');
  const acc: { label: string; fullPath: string }[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    acc.push({
      label: parts[i],
      fullPath: parts.slice(0, i + 1).join('/'),
    });
  }
  return acc;
}

/**
 * Validates a user-entered object or subfolder path inside a bucket.
 * Prevents path traversal (`..`), control characters, or empty path segments.
 */
export function validateStorageObjectPath(
  rawPath: string,
  options: { allowEmpty?: boolean } = {}
): { valid: boolean; normalized: string; error: string | null } {
  const trimmed = rawPath.trim();
  if (!trimmed) {
    if (options.allowEmpty) {
      return { valid: true, normalized: '', error: null };
    }
    return { valid: false, normalized: '', error: 'File path cannot be empty.' };
  }

  if (trimmed.startsWith('/') || trimmed.endsWith('/')) {
    return {
      valid: false,
      normalized: normalizeStoragePath(trimmed),
      error: 'Path must not start or end with a slash ("/").',
    };
  }

  if (trimmed.includes('\\')) {
    return {
      valid: false,
      normalized: normalizeStoragePath(trimmed),
      error: 'Use forward slashes ("/") instead of backslashes ("\\").',
    };
  }

  if (trimmed.includes('//')) {
    return {
      valid: false,
      normalized: normalizeStoragePath(trimmed),
      error: 'Path must not contain consecutive slashes ("//").',
    };
  }

  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      error: 'Path contains invalid control characters.',
    };
  }

  const segments = trimmed.split('/');
  for (const seg of segments) {
    const cleanSeg = seg.trim();
    if (!cleanSeg || cleanSeg === '.' || cleanSeg === '..') {
      return {
        valid: false,
        normalized: '',
        error: 'Path cannot contain "." or ".." directory traversal segments.',
      };
    }
    if (cleanSeg === '.emptyFolderPlaceholder') {
      return {
        valid: false,
        normalized: '',
        error: '".emptyFolderPlaceholder" is reserved by Supabase Storage.',
      };
    }
  }

  return { valid: true, normalized: segments.join('/'), error: null };
}

export function buildNonConflictingFileName(originalName: string): string {
  const ext = extractExtension(originalName);
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, '')
    .slice(0, 14);
  if (!ext) {
    return `${originalName}_${stamp}`;
  }
  const stem = originalName.slice(0, originalName.length - ext.length - 1);
  return `${stem}_${stamp}.${ext}`;
}

function isRlsOrPermissionError(message: string | undefined | null): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('row-level security') ||
    lower.includes('permission denied') ||
    lower.includes('not authorized') ||
    lower.includes('unauthorized') ||
    lower.includes('insufficient_privilege') ||
    lower.includes('forbidden')
  );
}

function isConflictUploadError(
  message: string | undefined | null,
  statusCode?: string | number | null
): boolean {
  if (String(statusCode) === '409') return true;
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('already exists') ||
    lower.includes('duplicate') ||
    lower.includes('resource already exists')
  );
}

function mapRawStorageBucket(
  raw: {
    id: string;
    name?: string;
    public?: boolean;
    file_size_limit?: number | null;
    allowed_mime_types?: string[] | null;
    created_at?: string | null;
    updated_at?: string | null;
  },
  source: StorageBucketSummary['source'] = 'api'
): StorageBucketSummary {
  const isPub = typeof raw.public === 'boolean' ? raw.public : null;
  const accessMode: StorageBucketAccessMode =
    isPub === true ? 'public' : isPub === false ? 'private' : 'unknown';

  return {
    id: raw.id,
    name: raw.name || raw.id,
    isPublic: isPub,
    accessMode,
    fileSizeLimit: typeof raw.file_size_limit === 'number' ? raw.file_size_limit : null,
    allowedMimeTypes: Array.isArray(raw.allowed_mime_types) ? raw.allowed_mime_types : null,
    createdAt: raw.created_at ?? null,
    updatedAt: raw.updated_at ?? null,
    source,
  };
}

/**
 * Safely probes whether an existing bucket ID genuinely exists in Supabase Storage
 * and whether it is publicly readable or private, WITHOUT creating or modifying anything.
 */
async function probeExistingBucketReadOnly(
  bucketId: string,
  source: StorageBucketSummary['source']
): Promise<StorageBucketSummary | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return null;

  // 1. Try official getBucket() first (works when storage.buckets SELECT policy is enabled)
  const { data: bucketMeta, error: getBucketError } = await client.storage.getBucket(bucketId);
  if (!getBucketError && bucketMeta) {
    return mapRawStorageBucket(bucketMeta, source);
  }

  // 2. When storage.buckets SELECT is restricted by RLS, check the public object endpoint
  // with a guaranteed non-existent key:
  // - Real public bucket returns 400/404 with "Object not found" / code "NoSuchKey"
  // - Private or non-existent bucket returns "Bucket not found" / code "NoSuchBucket"
  const host = getSupabaseProjectHost();
  const probeKey = '__imaginiv_readonly_bucket_probe_do_not_create__';

  if (host && host !== 'unconfigured' && host !== 'invalid-url') {
    try {
      const publicProbeUrl = `https://${host}/storage/v1/object/public/${encodeURIComponent(bucketId)}/${probeKey}`;
      const resp = await fetch(publicProbeUrl, { method: 'GET' });
      const payload = (await resp.json().catch(() => null)) as {
        error?: string;
        message?: string;
        code?: string;
      } | null;

      const combined = `${payload?.error || ''} ${payload?.message || ''} ${payload?.code || ''}`.toLowerCase();
      if (combined.includes('object not found') || combined.includes('nosuchkey')) {
        return {
          id: bucketId,
          name: bucketId,
          isPublic: true,
          accessMode: 'public',
          fileSizeLimit: null,
          allowedMimeTypes: null,
          createdAt: null,
          updatedAt: null,
          source,
        };
      }
    } catch {
      // Ignore network error on public probe and fall through to authenticated check
    }
  }

  // 3. Check whether it is an existing PRIVATE bucket accessible to this authenticated admin.
  // Calling createSignedUrl on a non-existent key never creates an object and never yields a usable URL:
  // - Existing private bucket returns error "Object not found"
  // - Non-existent or inaccessible bucket returns "Bucket not found" or RLS error
  const { error: signedProbeError } = await client.storage
    .from(bucketId)
    .createSignedUrl(probeKey, 60);

  if (signedProbeError) {
    const lowerMsg = signedProbeError.message.toLowerCase();
    if (lowerMsg.includes('object not found') || lowerMsg.includes('nosuchkey')) {
      return {
        id: bucketId,
        name: bucketId,
        isPublic: false,
        accessMode: 'private',
        fileSizeLimit: null,
        allowedMimeTypes: null,
        createdAt: null,
        updatedAt: null,
        source,
      };
    }
  }

  return null;
}

export const storageManagerService = {
  /**
   * Lists accessible Supabase Storage buckets for the authenticated administrator.
   * Never creates, alters, or deletes buckets.
   */
  async discoverBuckets(): Promise<BucketDiscoveryResult> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        ok: false,
        buckets: [],
        bucketCatalogRestricted: false,
        catalogNotice: null,
        error: 'Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('storage.discoverBuckets');
    if (!sessionCheck.ok) {
      return {
        ok: false,
        buckets: [],
        bucketCatalogRestricted: false,
        catalogNotice: null,
        error: sessionCheck.error || 'Administrator authentication is required to access Storage.',
      };
    }

    try {
      const { data: apiBuckets, error: listError } = await client.storage.listBuckets();

      if (!listError && Array.isArray(apiBuckets) && apiBuckets.length > 0) {
        const sorted = apiBuckets
          .map((b) => mapRawStorageBucket(b, 'api'))
          .sort((a, b) => a.name.localeCompare(b.name));

        return {
          ok: true,
          buckets: sorted,
          bucketCatalogRestricted: false,
          catalogNotice: null,
          error: null,
        };
      }

      // `listBuckets()` returned [] or an RLS error because `storage.buckets` has no SELECT policy yet.
      // Verify known Imaginiv project buckets against live Storage so admins can work immediately,
      // while surfacing a clear explanation of the `storage.buckets` SELECT policy.
      const verifiedResults = await Promise.all(
        KNOWN_PROJECT_BUCKET_CANDIDATES.map((candidate) =>
          probeExistingBucketReadOnly(candidate, 'verified_project_bucket')
        )
      );

      const verifiedBuckets = verifiedResults.filter(
        (b): b is StorageBucketSummary => b !== null
      );

      const restrictionReason = listError
        ? `Supabase blocked storage.listBuckets() (${listError.message}).`
        : 'Supabase returned 0 rows from storage.listBuckets() because storage.buckets has Row-Level Security enabled without a SELECT policy for authenticated admins.';

      const catalogNotice =
        verifiedBuckets.length > 0
          ? `${restrictionReason} Verified existing Imaginiv buckets (${verifiedBuckets.map((b) => b.id).join(', ')}) were connected directly. Apply the optional SELECT policy on storage.buckets to auto-discover all public and private buckets.`
          : `${restrictionReason} Add a SELECT policy on storage.buckets for authenticated administrators (see migration file) or open an existing bucket by exact ID.`;

      return {
        ok: true,
        buckets: verifiedBuckets,
        bucketCatalogRestricted: true,
        catalogNotice,
        error: null,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to list storage buckets.';
      return {
        ok: false,
        buckets: [],
        bucketCatalogRestricted: false,
        catalogNotice: null,
        error: message,
      };
    }
  },

  /**
   * Connects an existing bucket by exact ID when `storage.buckets` SELECT RLS hides bucket discovery.
   * Strictly read-only verification — NEVER creates a bucket.
   */
  async connectExistingBucketById(
    rawBucketId: string
  ): Promise<{ ok: boolean; bucket: StorageBucketSummary | null; error: string | null }> {
    const bucketId = rawBucketId.trim();
    if (!bucketId) {
      return { ok: false, bucket: null, error: 'Enter an existing bucket ID.' };
    }
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,62}$/.test(bucketId)) {
      return {
        ok: false,
        bucket: null,
        error: 'Invalid bucket ID format. Use letters, numbers, hyphens, underscores, or dots.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('storage.connectBucketById');
    if (!sessionCheck.ok) {
      return {
        ok: false,
        bucket: null,
        error: sessionCheck.error || 'Administrator session required.',
      };
    }

    const found = await probeExistingBucketReadOnly(bucketId, 'manual');
    if (!found) {
      return {
        ok: false,
        bucket: null,
        error: `Bucket "${bucketId}" does not exist or your account lacks permission to inspect it. Buckets are never created automatically.`,
      };
    }

    return { ok: true, bucket: found, error: null };
  },

  /**
   * Lists folders and files inside `bucketId` at `folderPath` with pagination, search, and sorting.
   */
  async listDirectory(params: {
    bucketId: string;
    folderPath: string;
    limit?: number;
    offset?: number;
    sortField?: StorageSortField;
    sortOrder?: StorageSortOrder;
    search?: string;
  }): Promise<DirectoryListResult> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        ok: false,
        folders: [],
        files: [],
        hasMore: false,
        nextOffset: 0,
        permissionDenied: false,
        error: 'Supabase client is not configured.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('storage.listDirectory');
    if (!sessionCheck.ok) {
      return {
        ok: false,
        folders: [],
        files: [],
        hasMore: false,
        nextOffset: 0,
        permissionDenied: true,
        error: sessionCheck.error || 'Administrator authentication required.',
      };
    }

    const normalizedFolder = normalizeStoragePath(params.folderPath);
    const pageLimit = Math.max(1, Math.min(params.limit ?? STORAGE_PAGE_SIZE, 200));
    const offset = Math.max(0, params.offset ?? 0);
    const sortField = params.sortField ?? 'name';
    const sortOrder = params.sortOrder ?? 'asc';
    const cleanSearch = params.search?.trim() || undefined;

    // Supabase Storage `.list()` natively supports 'name' | 'updated_at' | 'created_at' for sortBy.column.
    const apiSortColumn = sortField === 'updated_at' ? 'updated_at' : 'name';
    const apiSortOrder = sortField === 'size' ? 'asc' : sortOrder;

    try {
      const { data, error } = await client.storage.from(params.bucketId).list(normalizedFolder, {
        limit: pageLimit + 1,
        offset,
        sortBy: { column: apiSortColumn, order: apiSortOrder },
        ...(cleanSearch ? { search: cleanSearch } : {}),
      });

      if (error) {
        const permDenied = isRlsOrPermissionError(error.message);
        return {
          ok: false,
          folders: [],
          files: [],
          hasMore: false,
          nextOffset: offset,
          permissionDenied: permDenied,
          error: permDenied
            ? `Permission denied while listing "${params.bucketId}/${normalizedFolder}". Ensure authenticated admins have a SELECT policy on storage.objects.`
            : error.message,
        };
      }

      const rawItems = Array.isArray(data) ? data : [];
      const hasMore = rawItems.length > pageLimit;
      const sliced = hasMore ? rawItems.slice(0, pageLimit) : rawItems;

      const folders: StorageObjectEntry[] = [];
      const files: StorageObjectEntry[] = [];

      for (const item of sliced) {
        if (!item || !item.name) continue;
        if (item.name === '.emptyFolderPlaceholder') continue;

        const itemFullPath = joinStoragePath(normalizedFolder, item.name);
        const isFolder = item.id === null && item.metadata === null;

        if (isFolder) {
          folders.push({
            kind: 'folder',
            id: null,
            name: item.name,
            fullPath: itemFullPath,
            mimeType: 'inode/directory',
            extension: '',
            sizeBytes: null,
            createdAt: item.created_at ?? null,
            updatedAt: item.updated_at ?? null,
            lastAccessedAt: item.last_accessed_at ?? null,
            cacheControl: null,
            eTag: null,
            rawMetadata: null,
            isImage: false,
          });
        } else {
          const meta = (item.metadata ?? null) as Record<string, unknown> | null;
          const rawMime =
            (typeof meta?.mimetype === 'string' && meta.mimetype) ||
            (typeof meta?.contentType === 'string' && meta.contentType) ||
            null;
          const resolvedMime = inferMimeTypeFromName(item.name, rawMime);
          const rawSize =
            typeof meta?.size === 'number'
              ? meta.size
              : typeof meta?.contentLength === 'number'
                ? meta.contentLength
                : null;

          files.push({
            kind: 'file',
            id: item.id ?? null,
            name: item.name,
            fullPath: itemFullPath,
            mimeType: resolvedMime,
            extension: extractExtension(item.name),
            sizeBytes: rawSize,
            createdAt: item.created_at ?? null,
            updatedAt: item.updated_at ?? null,
            lastAccessedAt: item.last_accessed_at ?? null,
            cacheControl: typeof meta?.cacheControl === 'string' ? meta.cacheControl : null,
            eTag: typeof meta?.eTag === 'string' ? meta.eTag : null,
            rawMetadata: meta,
            isImage: isImageObject(item.name, resolvedMime),
          });
        }
      }

      folders.sort((a, b) => a.name.localeCompare(b.name));

      if (sortField === 'size') {
        files.sort((a, b) => {
          const sa = a.sizeBytes ?? -1;
          const sb = b.sizeBytes ?? -1;
          return sortOrder === 'asc' ? sa - sb : sb - sa;
        });
      } else if (sortField === 'updated_at') {
        files.sort((a, b) => {
          const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
          const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
          return sortOrder === 'asc' ? ta - tb : tb - ta;
        });
      } else {
        files.sort((a, b) =>
          sortOrder === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
        );
      }

      return {
        ok: true,
        folders,
        files,
        hasMore,
        nextOffset: offset + sliced.length,
        permissionDenied: false,
        error: null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to list directory contents.';
      return {
        ok: false,
        folders: [],
        files: [],
        hasMore: false,
        nextOffset: offset,
        permissionDenied: isRlsOrPermissionError(msg),
        error: msg,
      };
    }
  },

  /**
   * Returns the official Supabase Storage public URL for an object in a public bucket.
   */
  getPublicFileUrl(bucketId: string, fullPath: string): string | null {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) return null;
    const cleanPath = normalizeStoragePath(fullPath);
    if (!cleanPath) return null;

    const { data } = client.storage.from(bucketId).getPublicUrl(cleanPath);
    return data?.publicUrl || null;
  },

  /**
   * Generates a finite-expiration signed URL for an object in a private bucket.
   * Security invariant: NEVER logs the generated signed URL.
   */
  async createSignedFileUrl(
    bucketId: string,
    fullPath: string,
    expiresInSeconds: number = 3600
  ): Promise<SignedUrlResult> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        ok: false,
        signedUrl: null,
        expiresInSeconds,
        expiresAtIso: null,
        error: 'Supabase client is not configured.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('storage.createSignedUrl');
    if (!sessionCheck.ok) {
      return {
        ok: false,
        signedUrl: null,
        expiresInSeconds,
        expiresAtIso: null,
        error: sessionCheck.error || 'Administrator authentication required.',
      };
    }

    const cleanPath = normalizeStoragePath(fullPath);
    // Clamp expiration between 60 seconds (1 min) and 604800 seconds (7 days)
    const safeSeconds = Math.max(60, Math.min(Math.floor(expiresInSeconds), 7 * 24 * 3600));

    try {
      const { data, error } = await client.storage
        .from(bucketId)
        .createSignedUrl(cleanPath, safeSeconds);

      if (error || !data?.signedUrl) {
        return {
          ok: false,
          signedUrl: null,
          expiresInSeconds: safeSeconds,
          expiresAtIso: null,
          error: error?.message || 'Unable to generate temporary signed URL.',
        };
      }

      const expiresAtIso = new Date(Date.now() + safeSeconds * 1000).toISOString();
      return {
        ok: true,
        signedUrl: data.signedUrl,
        expiresInSeconds: safeSeconds,
        expiresAtIso,
        error: null,
      };
    } catch (err) {
      return {
        ok: false,
        signedUrl: null,
        expiresInSeconds: safeSeconds,
        expiresAtIso: null,
        error: err instanceof Error ? err.message : 'Exception generating signed URL.',
      };
    }
  },

  /**
   * Batch-creates short-lived (15 minute) signed URLs for image thumbnails in a private bucket.
   * Security invariant: NEVER logs signed URLs.
   */
  async createSignedThumbnailMap(
    bucketId: string,
    filePaths: string[],
    expiresInSeconds: number = 900
  ): Promise<Record<string, { signedUrl: string; expiresAtIso: string }>> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client || filePaths.length === 0) return {};

    const sessionCheck = await authService.ensureAuthenticatedSession('storage.createSignedThumbnails');
    if (!sessionCheck.ok) return {};

    const normalizedPaths = Array.from(
      new Set(filePaths.map((p) => normalizeStoragePath(p)).filter(Boolean))
    );
    if (normalizedPaths.length === 0) return {};

    const safeSeconds = Math.max(60, Math.min(Math.floor(expiresInSeconds), 3600));

    try {
      const { data, error } = await client.storage
        .from(bucketId)
        .createSignedUrls(normalizedPaths, safeSeconds);

      if (error || !Array.isArray(data)) return {};

      const expiresAtIso = new Date(Date.now() + safeSeconds * 1000).toISOString();
      const map: Record<string, { signedUrl: string; expiresAtIso: string }> = {};

      for (const entry of data) {
        if (entry && entry.path && entry.signedUrl && !entry.error) {
          map[normalizeStoragePath(entry.path)] = {
            signedUrl: entry.signedUrl,
            expiresAtIso,
          };
        }
      }
      return map;
    } catch {
      return {};
    }
  },

  /**
   * Checks which candidate file names already exist inside `folderPath` of `bucketId`
   * so filename conflicts are surfaced before upload rather than silently overwritten.
   */
  async findExistingFileConflicts(
    bucketId: string,
    folderPath: string,
    candidateFileNames: string[]
  ): Promise<Set<string>> {
    const conflicts = new Set<string>();
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client || candidateFileNames.length === 0) {
      return conflicts;
    }

    const cleanFolder = normalizeStoragePath(folderPath);
    const uniqueNames = Array.from(new Set(candidateFileNames.map((n) => n.trim()).filter(Boolean)));

    try {
      // First fetch up to 200 entries in the target folder for fast single-trip checking
      const { data, error } = await client.storage
        .from(bucketId)
        .list(cleanFolder, { limit: 200, offset: 0 });

      if (!error && Array.isArray(data)) {
        const existingSet = new Set(
          data.filter((item) => item.id !== null).map((item) => item.name)
        );
        for (const candidate of uniqueNames) {
          if (existingSet.has(candidate)) {
            conflicts.add(candidate);
          }
        }
        // If fewer than 200 items exist in the folder, the check is complete
        if (data.length < 200) {
          return conflicts;
        }
      }

      // For folders larger than 200 items, perform targeted search for remaining candidates
      const remaining = uniqueNames.filter((name) => !conflicts.has(name));
      await Promise.all(
        remaining.map(async (fileName) => {
          const { data: matches } = await client.storage
            .from(bucketId)
            .list(cleanFolder, { limit: 20, search: fileName });
          if (
            Array.isArray(matches) &&
            matches.some((item) => item.id !== null && item.name === fileName)
          ) {
            conflicts.add(fileName);
          }
        })
      );
    } catch {
      // Upload itself still enforces upsert: false as authoritative conflict guard
    }

    return conflicts;
  },

  /**
   * Uploads a single file to an explicit `targetPath` in `bucketId`.
   * Uses `upsert: false` unless `allowOverwrite === true` was explicitly confirmed by the admin.
   */
  async uploadSingleFile(params: {
    bucketId: string;
    targetPath: string;
    file: File;
    allowOverwrite: boolean;
    maxSizeBytes?: number | null;
    allowedMimeTypes?: string[] | null;
  }): Promise<FileUploadOperationResult> {
    const pathValidation = validateStorageObjectPath(params.targetPath);
    if (!pathValidation.valid) {
      return {
        ok: false,
        fullPath: params.targetPath,
        error: pathValidation.error || 'Invalid destination path.',
      };
    }

    if (!params.file || params.file.size === 0) {
      return {
        ok: false,
        fullPath: pathValidation.normalized,
        error: 'Empty (0-byte) files cannot be uploaded.',
      };
    }

    const effectiveMaxBytes =
      typeof params.maxSizeBytes === 'number' && params.maxSizeBytes > 0
        ? params.maxSizeBytes
        : DEFAULT_MAX_UPLOAD_BYTES;

    if (params.file.size > effectiveMaxBytes) {
      return {
        ok: false,
        fullPath: pathValidation.normalized,
        error: `File size (${formatStorageBytes(params.file.size)}) exceeds the ${formatStorageBytes(effectiveMaxBytes)} limit.`,
      };
    }

    if (Array.isArray(params.allowedMimeTypes) && params.allowedMimeTypes.length > 0) {
      const fileMime = (params.file.type || inferMimeTypeFromName(params.file.name)).toLowerCase();
      const allowed = params.allowedMimeTypes.some((pattern) => {
        const cleanPattern = pattern.toLowerCase().trim();
        if (cleanPattern.endsWith('/*')) {
          return fileMime.startsWith(cleanPattern.slice(0, -1));
        }
        return fileMime === cleanPattern;
      });
      if (!allowed) {
        return {
          ok: false,
          fullPath: pathValidation.normalized,
          error: `File type "${fileMime}" is not permitted in bucket "${params.bucketId}" (allowed: ${params.allowedMimeTypes.join(', ')}).`,
        };
      }
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        ok: false,
        fullPath: pathValidation.normalized,
        error: 'Supabase client is not configured.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('storage.uploadSingleFile');
    if (!sessionCheck.ok) {
      return {
        ok: false,
        fullPath: pathValidation.normalized,
        error: sessionCheck.error || 'Administrator authentication required to upload files.',
      };
    }

    try {
      const resolvedContentType =
        params.file.type || inferMimeTypeFromName(params.file.name);

      const { error } = await client.storage
        .from(params.bucketId)
        .upload(pathValidation.normalized, params.file, {
          cacheControl: '3600',
          upsert: Boolean(params.allowOverwrite),
          contentType: resolvedContentType,
        });

      if (error) {
        const rawErr = error as { message: string; statusCode?: string | number };
        if (!params.allowOverwrite && isConflictUploadError(rawErr.message, rawErr.statusCode)) {
          return {
            ok: false,
            fullPath: pathValidation.normalized,
            isConflict: true,
            error: `A file already exists at "${pathValidation.normalized}". Choose "Replace existing" or "Keep both" to proceed.`,
          };
        }

        if (isRlsOrPermissionError(rawErr.message)) {
          const neededOp = params.allowOverwrite ? 'INSERT and UPDATE' : 'INSERT';
          return {
            ok: false,
            fullPath: pathValidation.normalized,
            error: `Upload rejected by Supabase Storage RLS (${rawErr.message}). Authenticated admins need ${neededOp} policy on storage.objects for bucket "${params.bucketId}".`,
          };
        }

        return {
          ok: false,
          fullPath: pathValidation.normalized,
          error: rawErr.message || 'Storage upload failed.',
        };
      }

      return {
        ok: true,
        fullPath: pathValidation.normalized,
        wasReplaced: Boolean(params.allowOverwrite),
        error: null,
      };
    } catch (err) {
      return {
        ok: false,
        fullPath: pathValidation.normalized,
        error: err instanceof Error ? err.message : 'Unexpected upload failure.',
      };
    }
  },

  /**
   * Explicitly replaces an existing file at the exact same storage path (`upsert: true`)
   * so existing public URLs remain stable.
   */
  async replaceExistingFile(params: {
    bucketId: string;
    targetPath: string;
    file: File;
    maxSizeBytes?: number | null;
    allowedMimeTypes?: string[] | null;
  }): Promise<FileUploadOperationResult> {
    return this.uploadSingleFile({
      bucketId: params.bucketId,
      targetPath: params.targetPath,
      file: params.file,
      allowOverwrite: true,
      maxSizeBytes: params.maxSizeBytes,
      allowedMimeTypes: params.allowedMimeTypes,
    });
  },

  /**
   * Renames or moves an existing file within the same bucket via `storage.from(bucket).move(from, to)`.
   * Verifies that `toPath` does not already exist so another file is never overwritten.
   */
  async renameOrMoveFile(params: {
    bucketId: string;
    fromPath: string;
    toPath: string;
  }): Promise<{ ok: boolean; newPath: string; error: string | null }> {
    const fromValidation = validateStorageObjectPath(params.fromPath);
    if (!fromValidation.valid) {
      return {
        ok: false,
        newPath: params.toPath,
        error: fromValidation.error || 'Invalid source file path.',
      };
    }

    const toValidation = validateStorageObjectPath(params.toPath);
    if (!toValidation.valid) {
      return {
        ok: false,
        newPath: params.toPath,
        error: toValidation.error || 'Invalid destination file path.',
      };
    }

    if (fromValidation.normalized === toValidation.normalized) {
      return {
        ok: false,
        newPath: toValidation.normalized,
        error: 'Destination path is identical to the current path.',
      };
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        ok: false,
        newPath: toValidation.normalized,
        error: 'Supabase client is not configured.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('storage.renameOrMoveFile');
    if (!sessionCheck.ok) {
      return {
        ok: false,
        newPath: toValidation.normalized,
        error: sessionCheck.error || 'Administrator authentication required.',
      };
    }

    // Prevent clobbering an existing file at destination
    const destFolder = getParentFolderPath(toValidation.normalized);
    const destFileName = getBaseFileName(toValidation.normalized);
    const existingDestConflicts = await this.findExistingFileConflicts(
      params.bucketId,
      destFolder,
      [destFileName]
    );

    if (existingDestConflicts.has(destFileName)) {
      return {
        ok: false,
        newPath: toValidation.normalized,
        error: `Cannot move or rename: another file already exists at "${toValidation.normalized}".`,
      };
    }

    try {
      const { error } = await client.storage
        .from(params.bucketId)
        .move(fromValidation.normalized, toValidation.normalized);

      if (error) {
        if (isRlsOrPermissionError(error.message)) {
          return {
            ok: false,
            newPath: toValidation.normalized,
            error: `Rename/move blocked by Supabase Storage RLS (${error.message}). Authenticated admins require SELECT and UPDATE policies on storage.objects.`,
          };
        }
        return {
          ok: false,
          newPath: toValidation.normalized,
          error: error.message || 'Failed to rename or move file.',
        };
      }

      return {
        ok: true,
        newPath: toValidation.normalized,
        error: null,
      };
    } catch (err) {
      return {
        ok: false,
        newPath: toValidation.normalized,
        error: err instanceof Error ? err.message : 'Exception while renaming/moving file.',
      };
    }
  },

  /**
   * Permanently deletes a single file from `bucketId` at `fullPath`.
   * Guards against Supabase's silent empty-array response when RLS blocks DELETE.
   */
  async deleteSingleFile(params: {
    bucketId: string;
    fullPath: string;
  }): Promise<{ ok: boolean; error: string | null }> {
    const validation = validateStorageObjectPath(params.fullPath);
    if (!validation.valid) {
      return {
        ok: false,
        error: validation.error || 'Invalid file path.',
      };
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        ok: false,
        error: 'Supabase client is not configured.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('storage.deleteSingleFile');
    if (!sessionCheck.ok) {
      return {
        ok: false,
        error: sessionCheck.error || 'Administrator authentication required.',
      };
    }

    try {
      const { data, error } = await client.storage
        .from(params.bucketId)
        .remove([validation.normalized]);

      if (error) {
        if (isRlsOrPermissionError(error.message)) {
          return {
            ok: false,
            error: `Deletion blocked by Supabase Storage RLS (${error.message}). Authenticated admins require a DELETE policy on storage.objects.`,
          };
        }
        return {
          ok: false,
          error: error.message || 'Failed to delete file.',
        };
      }

      // Supabase Storage .remove() can return data: [] without an error when RLS DELETE policy rejects the user.
      if (!Array.isArray(data) || data.length === 0) {
        const parentFolder = getParentFolderPath(validation.normalized);
        const targetName = getBaseFileName(validation.normalized);
        const stillExists = await this.findExistingFileConflicts(params.bucketId, parentFolder, [
          targetName,
        ]);

        if (stillExists.has(targetName)) {
          return {
            ok: false,
            error: `Deletion was rejected by Supabase Storage Row-Level Security (0 rows removed). Ensure authenticated admins have a DELETE policy on storage.objects for bucket "${params.bucketId}".`,
          };
        }
      }

      return { ok: true, error: null };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Exception while deleting file.',
      };
    }
  },
};
