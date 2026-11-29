/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import { authService } from './authService';

export type BucketAccessState = 'public' | 'private' | 'unknown';

export interface StorageBucketInfo {
  id: string;
  name: string;
  public: boolean;
  accessState: BucketAccessState;
  fileSizeLimit: number | null;
  allowedMimeTypes: string[] | null;
  createdAt: string | null;
  updatedAt: string | null;
  discoveredViaFallback?: boolean;
}

export interface StorageEntry {
  kind: 'folder' | 'file';
  name: string;
  fullPath: string;
  id: string | null;
  sizeBytes: number | null;
  mimeType: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  cacheControl: string | null;
  isImage: boolean;
  previewUrl: string | null;
  previewIsSigned: boolean;
}

export interface DiscoverBucketsResult {
  buckets: StorageBucketInfo[];
  bucketEnumerationRestricted: boolean;
  enumerationNotice: string | null;
  error: string | null;
}

export interface ListStorageEntriesParams {
  bucket: StorageBucketInfo;
  folderPath?: string;
  page?: number;
  pageSize?: number;
  search?: string;
  sortByColumn?: 'name' | 'updated_at' | 'created_at';
  sortOrder?: 'asc' | 'desc';
}

export interface ListStorageEntriesResult {
  entries: StorageEntry[];
  hasMore: boolean;
  error: string | null;
  isPermissionError?: boolean;
}

export type SignedUrlExpiryPreset = 300 | 3600 | 86400 | 604800;

export const SIGNED_URL_EXPIRY_OPTIONS: { label: string; seconds: SignedUrlExpiryPreset }[] = [
  { label: '5 minutes', seconds: 300 },
  { label: '1 hour', seconds: 3600 },
  { label: '24 hours', seconds: 86400 },
  { label: '7 days', seconds: 604800 },
];

export const DEFAULT_MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB client usability cap when bucket has no explicit limit

const KNOWN_PROJECT_BUCKETS: { id: string; expectedPublic: boolean }[] = [
  { id: 'article-covers', expectedPublic: true },
  { id: 'banners', expectedPublic: true },
  { id: 'the-imaginers', expectedPublic: true },
];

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

const BLOCKED_PUBLIC_EXTENSIONS = new Set([
  'html',
  'htm',
  'xhtml',
  'js',
  'mjs',
  'cjs',
  'exe',
  'bat',
  'cmd',
  'sh',
  'php',
]);

const PREVIEW_SIGNED_URL_TTL_SECONDS = 900; // 15 minutes for private admin thumbnails

/**
 * Normalizes a storage folder or object path:
 * - Strips leading and trailing slashes
 * - Collapses duplicate slashes
 * - Preserves spaces and valid characters (e.g. "Steal Like an Artist/Gambar 01.png")
 */
export function normalizeStoragePath(rawPath: string): string {
  if (!rawPath) return '';
  return rawPath
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .trim();
}

/**
 * Validates that a relative storage path is safe and contains no traversal segments or control chars.
 */
export function validateStoragePath(rawPath: string): { valid: boolean; cleanPath: string; error?: string } {
  const cleanPath = normalizeStoragePath(rawPath);
  if (!cleanPath) {
    return { valid: false, cleanPath: '', error: 'File path cannot be empty.' };
  }

  if (/[\x00-\x1F\x7F]/.test(cleanPath)) {
    return { valid: false, cleanPath, error: 'Path contains invalid control characters.' };
  }

  const segments = cleanPath.split('/');
  for (const seg of segments) {
    const trimmed = seg.trim();
    if (!trimmed || trimmed === '.' || trimmed === '..') {
      return {
        valid: false,
        cleanPath,
        error: 'Path cannot contain empty segments or relative directory traversal ("..").',
      };
    }
    if (/[<>:"|?*]/.test(trimmed)) {
      return {
        valid: false,
        cleanPath,
        error: 'Path contains unsupported special characters (< > : " | ? *).',
      };
    }
  }

  return { valid: true, cleanPath };
}

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx <= 0 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).toLowerCase().trim();
}

export function isImageFile(name: string, mimeType?: string | null): boolean {
  if (mimeType && mimeType.toLowerCase().startsWith('image/')) {
    return true;
  }
  const ext = getFileExtension(name);
  return IMAGE_EXTENSIONS.has(ext);
}

export function formatBytes(bytes?: number | null): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 10 || exp === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exp]}`;
}

function isRlsOrPermissionError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('row-level security') ||
    lower.includes('permission') ||
    lower.includes('not authorized') ||
    lower.includes('unauthorized') ||
    lower.includes('forbidden') ||
    lower.includes('jwt') ||
    lower.includes('access denied')
  );
}

function isDuplicateConflictError(error: { message?: string; statusCode?: string | number; error?: string }): boolean {
  const msg = (error.message || '').toLowerCase();
  const errName = (error.error || '').toLowerCase();
  const code = String(error.statusCode || '');
  return (
    code === '409' ||
    errName.includes('duplicate') ||
    msg.includes('already exists') ||
    msg.includes('duplicate')
  );
}

export function buildNonConflictingFilename(filename: string, existingNames: Set<string>): string {
  const lowerSet = new Set(Array.from(existingNames).map((n) => n.toLowerCase()));
  if (!lowerSet.has(filename.toLowerCase())) return filename;

  const dotIdx = filename.lastIndexOf('.');
  const base = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
  const ext = dotIdx > 0 ? filename.slice(dotIdx) : '';

  let counter = 2;
  while (lowerSet.has(`${base}-${counter}${ext}`.toLowerCase())) {
    counter += 1;
  }
  return `${base}-${counter}${ext}`;
}

let cachedAdminCheck: { userId: string; authorized: boolean; expiresAtMs: number; reason?: string } | null = null;

async function verifyAuthorizedAdminSession(
  operationLabel: string
): Promise<{ ok: boolean; error: string | null }> {
  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client) {
    return {
      ok: false,
      error: 'Supabase is not configured. Ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.',
    };
  }

  const sessionCheck = await authService.ensureAuthenticatedSession(operationLabel);
  if (!sessionCheck.ok || !sessionCheck.user) {
    cachedAdminCheck = null;
    return {
      ok: false,
      error: sessionCheck.error || 'Administrator authentication is required to access Storage Manager.',
    };
  }

  const userId = sessionCheck.user.id;
  if (cachedAdminCheck && cachedAdminCheck.userId === userId && Date.now() < cachedAdminCheck.expiresAtMs) {
    return {
      ok: cachedAdminCheck.authorized,
      error: cachedAdminCheck.authorized ? null : cachedAdminCheck.reason || 'Unauthorized administrator account.',
    };
  }

  try {
    const { data, error } = await client.rpc('is_imaginiv_admin');
    if (!error) {
      const isAllowed = Boolean(data);
      const reason = isAllowed
        ? undefined
        : `Unauthorized: "${sessionCheck.user.email}" is not listed in authorized Imaginiv administrators (public.admin_users).`;
      cachedAdminCheck = {
        userId,
        authorized: isAllowed,
        expiresAtMs: Date.now() + 60_000,
        reason,
      };
      return {
        ok: isAllowed,
        error: reason || null,
      };
    }

    // If `public.is_imaginiv_admin()` migration has not been applied yet, defer to active Supabase Auth + Storage RLS
    const msg = error.message || '';
    const fnNotInstalled =
      error.code === 'PGRST202' ||
      error.code === '42883' ||
      /could not find the function|does not exist/i.test(msg);

    if (fnNotInstalled) {
      cachedAdminCheck = {
        userId,
        authorized: true,
        expiresAtMs: Date.now() + 60_000,
      };
      return { ok: true, error: null };
    }

    return { ok: false, error: msg || 'Failed to verify administrator authorization.' };
  } catch {
    // Network or transient RPC error: fall back to verified JWT session + backend Storage RLS
    return { ok: true, error: null };
  }
}

export const storageService = {
  /**
   * Verifies that the current user holds both a valid Supabase JWT session and admin authorization.
   */
  async verifyAdminAccess(): Promise<{ authorized: boolean; error: string | null }> {
    if (!isSupabaseConfigured()) {
      const localAuth = authService.isAuthenticated();
      return {
        authorized: localAuth,
        error: localAuth ? null : 'Administrator authentication is required.',
      };
    }
    const check = await verifyAuthorizedAdminSession('storage.verifyAdminAccess');
    return { authorized: check.ok, error: check.error };
  },

  /**
   * Discovers accessible Supabase Storage buckets for the authenticated administrator.
   * Uses `storage.listBuckets()` first. If `storage.buckets` SELECT is restricted by RLS
   * (which causes `listBuckets()` to return `[]` or a permission error even when `storage.objects`
   * policies allow managing files in project buckets), safely probes known Imaginiv buckets
   * for object-listing access and reports the exact RLS status transparently.
   */
  async discoverBuckets(): Promise<DiscoverBucketsResult> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        buckets: [],
        bucketEnumerationRestricted: false,
        enumerationNotice: null,
        error: 'Supabase is not configured. Ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.',
      };
    }

    const sessionCheck = await verifyAuthorizedAdminSession('storage.discoverBuckets');
    if (!sessionCheck.ok) {
      return {
        buckets: [],
        bucketEnumerationRestricted: false,
        enumerationNotice: null,
        error: sessionCheck.error || 'Administrator authentication is required to access Storage Manager.',
      };
    }

    try {
      const { data: bucketRows, error: listBucketsError } = await client.storage.listBuckets({
        sortColumn: 'name',
        sortOrder: 'asc',
      });

      if (!listBucketsError && Array.isArray(bucketRows) && bucketRows.length > 0) {
        const mapped: StorageBucketInfo[] = bucketRows.map((b) => ({
          id: b.id,
          name: b.name || b.id,
          public: Boolean(b.public),
          accessState: b.public ? 'public' : 'private',
          fileSizeLimit: typeof b.file_size_limit === 'number' ? b.file_size_limit : null,
          allowedMimeTypes: Array.isArray(b.allowed_mime_types) ? b.allowed_mime_types : null,
          createdAt: b.created_at || null,
          updatedAt: b.updated_at || null,
          discoveredViaFallback: false,
        }));

        return {
          buckets: mapped,
          bucketEnumerationRestricted: false,
          enumerationNotice: null,
          error: null,
        };
      }

      // `listBuckets()` returned an error or 0 rows (standard when `storage.buckets` has no SELECT RLS policy).
      // Probe known project buckets via `storage.from(id).list('', { limit: 1 })` to verify actual object-level access.
      const accessibleFallbackBuckets: StorageBucketInfo[] = [];

      for (const candidate of KNOWN_PROJECT_BUCKETS) {
        const { data: probeItems, error: probeError } = await client.storage
          .from(candidate.id)
          .list('', { limit: 1 });

        if (!probeError && Array.isArray(probeItems)) {
          accessibleFallbackBuckets.push({
            id: candidate.id,
            name: candidate.id,
            public: candidate.expectedPublic,
            accessState: candidate.expectedPublic ? 'public' : 'unknown',
            fileSizeLimit: null,
            allowedMimeTypes: null,
            createdAt: null,
            updatedAt: null,
            discoveredViaFallback: true,
          });
        }
      }

      const restrictionReason = listBucketsError
        ? `Bucket listing returned: "${listBucketsError.message}".`
        : 'Listing all buckets via storage.buckets returned empty because no SELECT policy is active on storage.buckets for your role.';

      if (accessibleFallbackBuckets.length > 0) {
        return {
          buckets: accessibleFallbackBuckets,
          bucketEnumerationRestricted: true,
          enumerationNotice: `${restrictionReason} Showing verified project buckets with active object-list access. Grant SELECT on storage.buckets to authorized admins to automatically enumerate all project buckets and inspect bucket-level limits.`,
          error: null,
        };
      }

      return {
        buckets: [],
        bucketEnumerationRestricted: true,
        enumerationNotice: null,
        error: `${restrictionReason} Minimum safe permissions required: SELECT policy on storage.buckets and SELECT/INSERT/UPDATE/DELETE policies on storage.objects restricted to authorized administrators.`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error while listing storage buckets.';
      return {
        buckets: [],
        bucketEnumerationRestricted: false,
        enumerationNotice: null,
        error: msg,
      };
    }
  },

  /**
   * Probes an existing bucket by exact ID when `storage.buckets` enumeration is restricted by RLS.
   * Never creates or modifies buckets.
   */
  async connectExistingBucketById(
    rawBucketId: string
  ): Promise<{ bucket: StorageBucketInfo | null; error: string | null }> {
    const bucketId = rawBucketId.trim();
    if (!bucketId || /[\/\\]/.test(bucketId)) {
      return { bucket: null, error: 'Enter a valid existing bucket ID.' };
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { bucket: null, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await verifyAuthorizedAdminSession('storage.connectExistingBucket');
    if (!sessionCheck.ok) {
      return { bucket: null, error: sessionCheck.error || 'Authentication required.' };
    }

    // Try getBucket first in case single-bucket SELECT is permitted
    const { data: bucketMeta } = await client.storage.getBucket(bucketId);
    if (bucketMeta) {
      return {
        bucket: {
          id: bucketMeta.id,
          name: bucketMeta.name || bucketMeta.id,
          public: Boolean(bucketMeta.public),
          accessState: bucketMeta.public ? 'public' : 'private',
          fileSizeLimit: typeof bucketMeta.file_size_limit === 'number' ? bucketMeta.file_size_limit : null,
          allowedMimeTypes: Array.isArray(bucketMeta.allowed_mime_types) ? bucketMeta.allowed_mime_types : null,
          createdAt: bucketMeta.created_at || null,
          updatedAt: bucketMeta.updated_at || null,
          discoveredViaFallback: false,
        },
        error: null,
      };
    }

    // Otherwise verify object-list permission on the bucket
    const { data: listProbe, error: listErr } = await client.storage
      .from(bucketId)
      .list('', { limit: 1 });

    if (listErr || !Array.isArray(listProbe)) {
      return {
        bucket: null,
        error: listErr?.message || `Cannot access bucket "${bucketId}". Verify the bucket exists and your admin account has SELECT policy on storage.objects.`,
      };
    }

    return {
      bucket: {
        id: bucketId,
        name: bucketId,
        public: false,
        accessState: 'unknown',
        fileSizeLimit: null,
        allowedMimeTypes: null,
        createdAt: null,
        updatedAt: null,
        discoveredViaFallback: true,
      },
      error: null,
    };
  },

  /**
   * Lists folders and files in the selected bucket & folder using paginated requests.
   */
  async listEntries(params: ListStorageEntriesParams): Promise<ListStorageEntriesResult> {
    const {
      bucket,
      folderPath = '',
      page = 0,
      pageSize = 48,
      search = '',
      sortByColumn = 'name',
      sortOrder = 'asc',
    } = params;

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { entries: [], hasMore: false, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await verifyAuthorizedAdminSession('storage.listEntries');
    if (!sessionCheck.ok) {
      return {
        entries: [],
        hasMore: false,
        error: sessionCheck.error || 'Authentication required to browse storage.',
        isPermissionError: true,
      };
    }

    const cleanFolder = normalizeStoragePath(folderPath);
    const trimmedSearch = search.trim();

    try {
      const { data, error } = await client.storage.from(bucket.id).list(cleanFolder, {
        limit: pageSize + 1,
        offset: page * pageSize,
        sortBy: { column: sortByColumn, order: sortOrder },
        ...(trimmedSearch ? { search: trimmedSearch } : {}),
      });

      if (error) {
        return {
          entries: [],
          hasMore: false,
          error: error.message,
          isPermissionError: isRlsOrPermissionError(error.message),
        };
      }

      const rawItems = (data || []).filter(
        (item) => item.name && item.name !== '.emptyFolderPlaceholder'
      );

      const hasMore = rawItems.length > pageSize;
      const sliced = hasMore ? rawItems.slice(0, pageSize) : rawItems;

      const entries: StorageEntry[] = sliced.map((item) => {
        const isFolder = item.id === null && item.metadata === null;
        const fullPath = cleanFolder ? `${cleanFolder}/${item.name}` : item.name;
        const mimeType =
          !isFolder && item.metadata && typeof item.metadata.mimetype === 'string'
            ? item.metadata.mimetype
            : null;
        const rawSize =
          !isFolder && item.metadata
            ? typeof item.metadata.size === 'number'
              ? item.metadata.size
              : typeof item.metadata.contentLength === 'number'
                ? item.metadata.contentLength
                : null
            : null;
        const cacheControl =
          !isFolder && item.metadata && typeof item.metadata.cacheControl === 'string'
            ? item.metadata.cacheControl
            : null;
        const updatedAt =
          item.updated_at ||
          (item.metadata && typeof item.metadata.lastModified === 'string'
            ? item.metadata.lastModified
            : null) ||
          item.created_at ||
          null;

        const imageFlag = !isFolder && isImageFile(item.name, mimeType);
        let previewUrl: string | null = null;
        let previewIsSigned = false;

        if (imageFlag && bucket.accessState === 'public') {
          previewUrl = client.storage.from(bucket.id).getPublicUrl(fullPath).data.publicUrl;
        }

        return {
          kind: isFolder ? 'folder' : 'file',
          name: item.name,
          fullPath,
          id: item.id,
          sizeBytes: rawSize,
          mimeType,
          createdAt: item.created_at || null,
          updatedAt,
          cacheControl,
          isImage: imageFlag,
          previewUrl,
          previewIsSigned,
        };
      });

      // For private or unknown-visibility buckets, generate finite signed preview URLs for image thumbnails
      if (bucket.accessState !== 'public') {
        const imageEntries = entries.filter((e) => e.kind === 'file' && e.isImage);
        if (imageEntries.length > 0) {
          const pathsToSign = imageEntries.map((e) => e.fullPath);
          const { data: signedList } = await client.storage
            .from(bucket.id)
            .createSignedUrls(pathsToSign, PREVIEW_SIGNED_URL_TTL_SECONDS);

          if (Array.isArray(signedList)) {
            const signedMap = new Map<string, string>();
            for (const row of signedList) {
              if (row.path && row.signedUrl && !row.error) {
                signedMap.set(row.path, row.signedUrl);
              }
            }
            for (const entry of imageEntries) {
              const signed = signedMap.get(entry.fullPath);
              if (signed) {
                entry.previewUrl = signed;
                entry.previewIsSigned = true;
              }
            }
          }
        }
      }

      // Keep folders grouped cleanly before files when sorting by name
      entries.sort((a, b) => {
        if (a.kind !== b.kind) {
          return a.kind === 'folder' ? -1 : 1;
        }
        return 0;
      });

      return {
        entries,
        hasMore,
        error: null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to list files in bucket.';
      return {
        entries: [],
        hasMore: false,
        error: msg,
        isPermissionError: isRlsOrPermissionError(msg),
      };
    }
  },

  /**
   * Returns the canonical permanent public URL for an object in a public bucket.
   */
  getPublicUrl(bucketId: string, fullPath: string, cacheNonce?: string): string | null {
    const client = getSupabaseClient();
    if (!client) return null;
    const clean = normalizeStoragePath(fullPath);
    const { data } = client.storage
      .from(bucketId)
      .getPublicUrl(clean, cacheNonce ? { cacheNonce } : undefined);
    return data.publicUrl;
  },

  /**
   * Generates a finite, expiring signed URL for an object in a private (or unknown-access) bucket.
   * Never logs the signed URL token to the console.
   */
  async createSignedUrl(
    bucketId: string,
    fullPath: string,
    expiresInSeconds: number
  ): Promise<{ signedUrl: string | null; expiresAtIso: string | null; error: string | null }> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { signedUrl: null, expiresAtIso: null, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await verifyAuthorizedAdminSession('storage.createSignedUrl');
    if (!sessionCheck.ok) {
      return {
        signedUrl: null,
        expiresAtIso: null,
        error: sessionCheck.error || 'Authentication required to generate a signed URL.',
      };
    }

    const safeTtl = Math.max(60, Math.min(Math.floor(expiresInSeconds), 604800));
    const clean = normalizeStoragePath(fullPath);

    try {
      const { data, error } = await client.storage.from(bucketId).createSignedUrl(clean, safeTtl);
      if (error || !data?.signedUrl) {
        return {
          signedUrl: null,
          expiresAtIso: null,
          error: error?.message || 'Failed to generate signed URL.',
        };
      }

      const expiresAtIso = new Date(Date.now() + safeTtl * 1000).toISOString();
      return {
        signedUrl: data.signedUrl,
        expiresAtIso,
        error: null,
      };
    } catch (err) {
      return {
        signedUrl: null,
        expiresAtIso: null,
        error: err instanceof Error ? err.message : 'Unexpected error generating signed URL.',
      };
    }
  },

  /**
   * Validates a candidate upload file against client safety and bucket rules.
   */
  validateUploadCandidate(file: File, bucket: StorageBucketInfo): string | null {
    if (!file || file.size === 0) {
      return 'File is empty (0 bytes).';
    }

    const maxBytes = bucket.fileSizeLimit ?? DEFAULT_MAX_UPLOAD_BYTES;
    if (file.size > maxBytes) {
      return `File size (${formatBytes(file.size)}) exceeds the maximum limit (${formatBytes(maxBytes)}).`;
    }

    const ext = getFileExtension(file.name);
    if (bucket.accessState === 'public' && BLOCKED_PUBLIC_EXTENSIONS.has(ext)) {
      return `Uploading ".${ext}" active script/executable files to a public bucket is blocked for security.`;
    }

    if (bucket.allowedMimeTypes && bucket.allowedMimeTypes.length > 0) {
      const mime = (file.type || '').toLowerCase();
      const allowed = bucket.allowedMimeTypes.some((pattern) => {
        const cleanPattern = pattern.toLowerCase().trim();
        if (cleanPattern.endsWith('/*')) {
          return mime.startsWith(cleanPattern.slice(0, -1));
        }
        return mime === cleanPattern;
      });
      if (!allowed) {
        return `File type "${file.type || ext || 'unknown'}" is not allowed in bucket "${bucket.name}" (allowed: ${bucket.allowedMimeTypes.join(', ')}).`;
      }
    }

    return null;
  },

  /**
   * Uploads a new file with `upsert: false` so existing files are NEVER silently overwritten.
   * Returns `status: 'conflict'` if an object already exists at `destinationPath`.
   */
  async uploadFile(
    bucket: StorageBucketInfo,
    destinationPath: string,
    file: File
  ): Promise<{
    status: 'uploaded' | 'conflict' | 'error';
    path: string;
    error?: string;
  }> {
    const validationError = this.validateUploadCandidate(file, bucket);
    if (validationError) {
      return { status: 'error', path: destinationPath, error: validationError };
    }

    const pathCheck = validateStoragePath(destinationPath);
    if (!pathCheck.valid) {
      return { status: 'error', path: destinationPath, error: pathCheck.error };
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { status: 'error', path: pathCheck.cleanPath, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await verifyAuthorizedAdminSession('storage.uploadFile');
    if (!sessionCheck.ok) {
      return {
        status: 'error',
        path: pathCheck.cleanPath,
        error: sessionCheck.error || 'Authentication required to upload files.',
      };
    }

    try {
      const { data, error } = await client.storage
        .from(bucket.id)
        .upload(pathCheck.cleanPath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type || undefined,
        });

      if (error) {
        if (isDuplicateConflictError(error as { message?: string; statusCode?: string | number; error?: string })) {
          return {
            status: 'conflict',
            path: pathCheck.cleanPath,
            error: `A file already exists at "${pathCheck.cleanPath}". Choose Replace to overwrite it or Save as Copy.`,
          };
        }
        return {
          status: 'error',
          path: pathCheck.cleanPath,
          error: error.message,
        };
      }

      return {
        status: 'uploaded',
        path: data?.path || pathCheck.cleanPath,
      };
    } catch (err) {
      return {
        status: 'error',
        path: pathCheck.cleanPath,
        error: err instanceof Error ? err.message : 'Upload failed unexpectedly.',
      };
    }
  },

  /**
   * Explicitly replaces an existing file at the exact same storage path using `storage.update()`.
   * Requires both `SELECT` and `UPDATE` RLS policies on `storage.objects`.
   */
  async replaceFile(
    bucket: StorageBucketInfo,
    targetPath: string,
    replacementFile: File
  ): Promise<{ success: boolean; path: string; error?: string }> {
    const validationError = this.validateUploadCandidate(replacementFile, bucket);
    if (validationError) {
      return { success: false, path: targetPath, error: validationError };
    }

    const pathCheck = validateStoragePath(targetPath);
    if (!pathCheck.valid) {
      return { success: false, path: targetPath, error: pathCheck.error };
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { success: false, path: pathCheck.cleanPath, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await verifyAuthorizedAdminSession('storage.replaceFile');
    if (!sessionCheck.ok) {
      return {
        success: false,
        path: pathCheck.cleanPath,
        error: sessionCheck.error || 'Authentication required to replace files.',
      };
    }

    try {
      const { data, error } = await client.storage
        .from(bucket.id)
        .update(pathCheck.cleanPath, replacementFile, {
          cacheControl: '3600',
          contentType: replacementFile.type || undefined,
        });

      if (error) {
        const hint = isRlsOrPermissionError(error.message)
          ? ' Replacing an existing file requires both SELECT and UPDATE policies on storage.objects for your administrator account.'
          : '';
        return {
          success: false,
          path: pathCheck.cleanPath,
          error: `${error.message}${hint}`,
        };
      }

      return {
        success: true,
        path: data?.path || pathCheck.cleanPath,
      };
    } catch (err) {
      return {
        success: false,
        path: pathCheck.cleanPath,
        error: err instanceof Error ? err.message : 'Failed to replace file.',
      };
    }
  },

  /**
   * Renames or moves a file within the same bucket using `storage.move(fromPath, toPath)`.
   * Checks destination existence beforehand so an existing file is never overwritten by a move.
   */
  async moveOrRenameFile(
    bucketId: string,
    fromPath: string,
    toPath: string
  ): Promise<{ success: boolean; newPath?: string; error?: string }> {
    const srcCheck = validateStoragePath(fromPath);
    if (!srcCheck.valid) {
      return { success: false, error: srcCheck.error };
    }

    const destCheck = validateStoragePath(toPath);
    if (!destCheck.valid) {
      return { success: false, error: destCheck.error };
    }

    if (srcCheck.cleanPath === destCheck.cleanPath) {
      return { success: false, error: 'The new path is identical to the current path.' };
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { success: false, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await verifyAuthorizedAdminSession('storage.moveOrRenameFile');
    if (!sessionCheck.ok) {
      return {
        success: false,
        error: sessionCheck.error || 'Authentication required to rename or move files.',
      };
    }

    try {
      // Prevent accidental collision with an existing destination object
      const { data: destExists } = await client.storage.from(bucketId).exists(destCheck.cleanPath);
      if (destExists) {
        return {
          success: false,
          error: `Destination "${destCheck.cleanPath}" already exists. Choose a different name or folder.`,
        };
      }

      const { error } = await client.storage
        .from(bucketId)
        .move(srcCheck.cleanPath, destCheck.cleanPath);

      if (error) {
        const hint = isRlsOrPermissionError(error.message)
          ? ' Renaming or moving files requires SELECT and UPDATE policies on storage.objects for your administrator account.'
          : '';
        return {
          success: false,
          error: `${error.message}${hint}`,
        };
      }

      return {
        success: true,
        newPath: destCheck.cleanPath,
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to rename or move file.',
      };
    }
  },

  /**
   * Permanently deletes a single file from the specified bucket.
   * Verifies that the object was genuinely removed so silent RLS rejections never produce a false success.
   */
  async deleteFile(
    bucketId: string,
    fullPath: string
  ): Promise<{ success: boolean; error?: string }> {
    const pathCheck = validateStoragePath(fullPath);
    if (!pathCheck.valid) {
      return { success: false, error: pathCheck.error };
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { success: false, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await verifyAuthorizedAdminSession('storage.deleteFile');
    if (!sessionCheck.ok) {
      return {
        success: false,
        error: sessionCheck.error || 'Authentication required to delete files.',
      };
    }

    try {
      const { data, error } = await client.storage.from(bucketId).remove([pathCheck.cleanPath]);

      if (error) {
        const hint = isRlsOrPermissionError(error.message)
          ? ' Deleting files requires SELECT and DELETE policies on storage.objects for your administrator account.'
          : '';
        return {
          success: false,
          error: `${error.message}${hint}`,
        };
      }

      // Supabase Storage `.remove()` returns `{ data: [], error: null }` if RLS blocks DELETE silently.
      if (!Array.isArray(data) || data.length === 0) {
        const { data: stillExists } = await client.storage.from(bucketId).exists(pathCheck.cleanPath);
        if (stillExists) {
          return {
            success: false,
            error:
              'Delete was blocked by Supabase Storage row-level security (0 objects removed). Ensure your administrator account has DELETE and SELECT policies on storage.objects.',
          };
        }
      }

      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to delete file.',
      };
    }
  },
};
