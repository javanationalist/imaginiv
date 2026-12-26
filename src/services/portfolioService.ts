/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabaseClient, getSupabaseProjectHost, isSupabaseConfigured } from './supabase';
import { authService } from './authService';
import {
  PortfolioLayoutVariant,
  PortfolioPlaybackStatus,
  PortfolioProjectRecord,
  PortfolioSubtitleStatus,
} from '../types';
import { SubtitleTrack } from '../utils/vttUtils';
import { getFileExtension, normalizeStoragePath, validateStoragePath } from './storageService';

/**
 * Preserved legacy fallback for the existing working signed URL on
 * "Cinematic Coffee Experience" (output 001.mp4). This value is NEVER written
 * into the database by the admin panel as a permanent reference.
 */
const LEGACY_SIGNED_VIDEO_FALLBACKS: Readonly<Record<string, string>> = {
  'cinematic-cafe-experience':
    'https://yjrdbggomigcotijziqf.supabase.co/storage/v1/object/sign/portfolio/video/output%20001.mp4?token=eyJraWQiOiJlM2NhZGZhYy1lYzRmLTQ5NjQtOGIzOC1kZDQ1ZDU2YWQ2ODIiLCJhbGciOiJIUzUxMiJ9.eyJ1cmwiOiJwb3J0Zm9saW8vdmlkZW8vb3V0cHV0IDAwMS5tcDQiLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3Njg3NzQyLCJleHAiOjE5NTUzNjc3NDJ9.zByWzLcOR_sx_sQON2ztyCNnrZtbL1noqGGdR6r7NOiO5UDRDJEf1w5WaNlgR3NyoCYUdRZmcY_PJRjG0neAYA',
};

export const DEFAULT_PORTFOLIO_PROJECTS: readonly PortfolioProjectRecord[] = [
  {
    id: 'cafe-storytelling',
    project_name: 'Coffee Storytelling',
    section_name: 'Portfolio',
    url_hash: 'cafe-storytelling',
    description:
      'A barista interview presented through voice-over and supported by visuals of the cafe.',
    video_file_label: 'output 002.mp4',
    video_url:
      'https://yjrdbggomigcotijziqf.supabase.co/storage/v1/object/public/portfolio/video/output%20002.mp4',
    storage_bucket: 'portfolio',
    storage_object_path: 'video/output 002.mp4',
    expected_ratio: '9 / 16',
    aspect_label: 'Portrait 9:16',
    concept_link: '/project#concept-01',
    video_duration_seconds: null,
    video_format: 'MP4',
    subtitle_file_name: null,
    subtitle_storage_path: null,
    subtitle_url: null,
    subtitle_language: 'en',
    subtitle_format: 'WebVTT (.vtt)',
    subtitle_status: 'unavailable',
    poster_url: null,
    poster_storage_path: null,
    playback_status: 'unknown',
    display_order: 1,
    is_visible: true,
    layout_variant: 'text-first',
  },
  {
    id: 'cinematic-cafe-experience',
    project_name: 'Cinematic Coffee Experience',
    section_name: 'Portfolio',
    url_hash: 'cinematic-cafe-experience',
    description:
      'A visual-driven video showcasing the cafe experience through cinematic footage, music, and ambient sound.',
    video_file_label: 'output 001.mp4',
    video_url: '',
    storage_bucket: 'portfolio',
    storage_object_path: 'video/output 001.mp4',
    expected_ratio: '16 / 9',
    aspect_label: 'Landscape 16:9',
    concept_link: '/project#concept-02',
    video_duration_seconds: 54.53,
    video_format: 'MP4',
    subtitle_file_name: null,
    subtitle_storage_path: null,
    subtitle_url: null,
    subtitle_language: 'en',
    subtitle_format: 'WebVTT (.vtt)',
    subtitle_status: 'unavailable',
    poster_url: null,
    poster_storage_path: null,
    playback_status: 'unknown',
    display_order: 2,
    is_visible: true,
    layout_variant: 'video-first',
  },
];

export function clonePortfolioProject(project: PortfolioProjectRecord): PortfolioProjectRecord {
  return { ...project };
}

export function isTemporarySignedUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.pathname.includes('/object/sign/') || parsed.searchParams.has('token');
  } catch {
    return /\/object\/sign\/|[?&]token=/i.test(trimmed);
  }
}

export function isValidHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Returns the effective playable video URL for a Portfolio project.
 * If the database record has a permanent `video_url`, that URL is always used.
 * Otherwise, if this project has a preserved legacy working URL fallback,
 * that fallback keeps existing playback uninterrupted.
 */
export function resolveEffectiveVideoUrl(project: PortfolioProjectRecord): string {
  const explicit = project.video_url?.trim();
  if (explicit) return explicit;
  return LEGACY_SIGNED_VIDEO_FALLBACKS[project.id] || '';
}

export function hasLegacySignedFallback(projectId: string): boolean {
  return Boolean(LEGACY_SIGNED_VIDEO_FALLBACKS[projectId]);
}

export function buildSubtitleTracksForProject(project: PortfolioProjectRecord): SubtitleTrack[] {
  if (!project.subtitle_url?.trim() || project.subtitle_status !== 'available') {
    return [];
  }
  const lang = project.subtitle_language?.trim() || 'en';
  const labelName = project.subtitle_file_name?.trim() || 'Subtitles';
  return [
    {
      id: `sub-${project.id}-${lang}`,
      label: `${labelName} (${lang.toUpperCase()})`,
      language: lang,
      src: project.subtitle_url.trim(),
      isDefault: false,
    },
  ];
}

export function formatVideoDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return 'Unavailable';
  }
  const totalSeconds = Math.floor(seconds);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')} (${seconds.toFixed(1)}s)`;
}

function normalizeSubtitleStatus(value: unknown): PortfolioSubtitleStatus {
  if (value === 'available' || value === 'unavailable' || value === 'checking' || value === 'error') {
    return value;
  }
  return 'unavailable';
}

function normalizePlaybackStatus(value: unknown): PortfolioPlaybackStatus {
  if (value === 'playable' || value === 'unavailable' || value === 'checking' || value === 'unknown') {
    return value;
  }
  return 'unknown';
}

function normalizeLayoutVariant(value: unknown, id: string): PortfolioLayoutVariant {
  if (value === 'text-first' || value === 'video-first') return value;
  return id === 'cinematic-cafe-experience' ? 'video-first' : 'text-first';
}

function normalizePortfolioRow(row: Record<string, unknown>): PortfolioProjectRecord {
  const id = typeof row.id === 'string' ? row.id : '';
  const fallback = DEFAULT_PORTFOLIO_PROJECTS.find((p) => p.id === id);

  const rawDuration = row.video_duration_seconds;
  const parsedDuration =
    typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration > 0
      ? rawDuration
      : typeof rawDuration === 'string' && rawDuration.trim() && Number.isFinite(Number(rawDuration))
        ? Number(rawDuration)
        : null;

  return {
    id,
    project_name:
      typeof row.project_name === 'string' && row.project_name.trim()
        ? row.project_name
        : fallback?.project_name || id,
    section_name:
      typeof row.section_name === 'string' && row.section_name.trim()
        ? row.section_name
        : fallback?.section_name || 'Portfolio',
    url_hash:
      typeof row.url_hash === 'string' && row.url_hash.trim()
        ? row.url_hash.trim().replace(/^#+/, '')
        : fallback?.url_hash || id,
    description: typeof row.description === 'string' ? row.description : fallback?.description || '',
    video_file_label:
      typeof row.video_file_label === 'string'
        ? row.video_file_label
        : fallback?.video_file_label || '',
    video_url: typeof row.video_url === 'string' ? row.video_url : '',
    storage_bucket:
      typeof row.storage_bucket === 'string' && row.storage_bucket.trim()
        ? row.storage_bucket.trim()
        : fallback?.storage_bucket || 'portfolio',
    storage_object_path:
      typeof row.storage_object_path === 'string'
        ? row.storage_object_path
        : fallback?.storage_object_path || '',
    expected_ratio:
      typeof row.expected_ratio === 'string' && row.expected_ratio.trim()
        ? row.expected_ratio.trim()
        : fallback?.expected_ratio || '16 / 9',
    aspect_label:
      typeof row.aspect_label === 'string' ? row.aspect_label : fallback?.aspect_label || '',
    concept_link:
      typeof row.concept_link === 'string' ? row.concept_link : fallback?.concept_link || '',
    video_duration_seconds: parsedDuration,
    video_format:
      typeof row.video_format === 'string' && row.video_format.trim()
        ? row.video_format.trim()
        : fallback?.video_format || 'MP4',
    subtitle_file_name:
      typeof row.subtitle_file_name === 'string' && row.subtitle_file_name.trim()
        ? row.subtitle_file_name
        : null,
    subtitle_storage_path:
      typeof row.subtitle_storage_path === 'string' && row.subtitle_storage_path.trim()
        ? row.subtitle_storage_path
        : null,
    subtitle_url:
      typeof row.subtitle_url === 'string' && row.subtitle_url.trim() ? row.subtitle_url : null,
    subtitle_language:
      typeof row.subtitle_language === 'string' && row.subtitle_language.trim()
        ? row.subtitle_language.trim()
        : 'en',
    subtitle_format:
      typeof row.subtitle_format === 'string' && row.subtitle_format.trim()
        ? row.subtitle_format.trim()
        : 'WebVTT (.vtt)',
    subtitle_status: normalizeSubtitleStatus(row.subtitle_status),
    poster_url:
      typeof row.poster_url === 'string' && row.poster_url.trim() ? row.poster_url : null,
    poster_storage_path:
      typeof row.poster_storage_path === 'string' && row.poster_storage_path.trim()
        ? row.poster_storage_path
        : null,
    playback_status: normalizePlaybackStatus(row.playback_status),
    display_order:
      typeof row.display_order === 'number' && Number.isFinite(row.display_order)
        ? Math.floor(row.display_order)
        : fallback?.display_order ?? 0,
    is_visible: typeof row.is_visible === 'boolean' ? row.is_visible : true,
    layout_variant: normalizeLayoutVariant(row.layout_variant, id),
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /relation .*portfolio_items.* does not exist|could not find the table/i.test(
      error.message || ''
    )
  );
}

export interface PortfolioLoadResult {
  items: PortfolioProjectRecord[];
  source: 'supabase' | 'default';
  tableAvailable: boolean;
  error: string | null;
}

export interface PortfolioSaveResult {
  success: boolean;
  data?: PortfolioProjectRecord;
  error?: string;
  migrationRequired?: boolean;
}

export const portfolioService = {
  /**
   * Public reader for `/portfolio`. Returns visible rows from `public.portfolio_items`
   * ordered by `display_order`, safely falling back to DEFAULT_PORTFOLIO_PROJECTS
   * when Supabase is unconfigured, the migration is not yet applied, or unreachable.
   */
  async getPublishedProjects(): Promise<PortfolioLoadResult> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        items: DEFAULT_PORTFOLIO_PROJECTS.map(clonePortfolioProject),
        source: 'default',
        tableAvailable: false,
        error: null,
      };
    }

    try {
      const { data, error } = await client
        .from('portfolio_items')
        .select('*')
        .eq('is_visible', true)
        .order('display_order', { ascending: true });

      if (error) {
        return {
          items: DEFAULT_PORTFOLIO_PROJECTS.map(clonePortfolioProject),
          source: 'default',
          tableAvailable: !isMissingTableError(error),
          error: isMissingTableError(error) ? null : error.message,
        };
      }

      if (!Array.isArray(data) || data.length === 0) {
        return {
          items: DEFAULT_PORTFOLIO_PROJECTS.map(clonePortfolioProject),
          source: 'default',
          tableAvailable: true,
          error: null,
        };
      }

      return {
        items: data.map((row) => normalizePortfolioRow(row as Record<string, unknown>)),
        source: 'supabase',
        tableAvailable: true,
        error: null,
      };
    } catch (err) {
      return {
        items: DEFAULT_PORTFOLIO_PROJECTS.map(clonePortfolioProject),
        source: 'default',
        tableAvailable: false,
        error: err instanceof Error ? err.message : null,
      };
    }
  },

  /**
   * Admin reader showing all Portfolio projects (including hidden entries).
   * Falls back clearly to DEFAULT_PORTFOLIO_PROJECTS with `tableAvailable: false`
   * if the migration has not yet been applied.
   */
  async getAllProjectsForAdmin(): Promise<PortfolioLoadResult> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        items: DEFAULT_PORTFOLIO_PROJECTS.map(clonePortfolioProject),
        source: 'default',
        tableAvailable: false,
        error: 'Supabase is not configured. Connect VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to persist Portfolio changes.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('portfolio_items.listAdmin');
    if (!sessionCheck.ok) {
      return {
        items: [],
        source: 'default',
        tableAvailable: false,
        error: sessionCheck.error || 'Administrator authentication is required to manage Portfolio projects.',
      };
    }

    try {
      const { data, error } = await client
        .from('portfolio_items')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) {
        const missing = isMissingTableError(error);
        return {
          items: DEFAULT_PORTFOLIO_PROJECTS.map(clonePortfolioProject),
          source: 'default',
          tableAvailable: !missing,
          error: missing
            ? 'Database table public.portfolio_items has not been created yet. Run supabase/migrations/20261226_portfolio_items.sql in the Supabase SQL Editor to enable live saving.'
            : error.message,
        };
      }

      if (!Array.isArray(data) || data.length === 0) {
        return {
          items: DEFAULT_PORTFOLIO_PROJECTS.map(clonePortfolioProject),
          source: 'default',
          tableAvailable: true,
          error: null,
        };
      }

      return {
        items: data.map((row) => normalizePortfolioRow(row as Record<string, unknown>)),
        source: 'supabase',
        tableAvailable: true,
        error: null,
      };
    } catch (err) {
      return {
        items: DEFAULT_PORTFOLIO_PROJECTS.map(clonePortfolioProject),
        source: 'default',
        tableAvailable: false,
        error: err instanceof Error ? err.message : 'Unable to fetch Portfolio projects.',
      };
    }
  },

  /**
   * Saves changes to a single Portfolio project row.
   * Refuses temporary signed URL tokens as permanent `video_url` references and
   * never reports fake success if Supabase RLS or schema blocks the write.
   */
  async saveProject(record: PortfolioProjectRecord): Promise<PortfolioSaveResult> {
    const cleanId = record.id.trim();
    const cleanName = record.project_name.trim();
    const cleanHash = record.url_hash.trim().replace(/^#+/, '');

    if (!cleanId) return { success: false, error: 'Project identifier is required.' };
    if (!cleanName) return { success: false, error: 'Project name is required.' };
    if (!cleanHash || !/^[a-z0-9-]+$/i.test(cleanHash)) {
      return {
        success: false,
        error: 'URL hash may only contain letters, numbers, and hyphens (e.g. cafe-storytelling).',
      };
    }

    const trimmedVideoUrl = record.video_url.trim();
    if (trimmedVideoUrl) {
      if (!isValidHttpUrl(trimmedVideoUrl)) {
        return { success: false, error: 'Video source URL must start with https:// or http://.' };
      }
      if (isTemporarySignedUrl(trimmedVideoUrl)) {
        return {
          success: false,
          error:
            'Temporary signed URLs cannot be stored as permanent video references. Provide a permanent public URL or upload the video file to a public bucket.',
        };
      }
    }

    const trimmedPosterUrl = (record.poster_url || '').trim();
    if (trimmedPosterUrl && !isValidHttpUrl(trimmedPosterUrl)) {
      return { success: false, error: 'Poster image URL must start with https:// or http://.' };
    }

    const trimmedSubUrl = (record.subtitle_url || '').trim();
    if (trimmedSubUrl) {
      if (!isValidHttpUrl(trimmedSubUrl)) {
        return { success: false, error: 'Subtitle URL must start with https:// or http://.' };
      }
      if (isTemporarySignedUrl(trimmedSubUrl)) {
        return {
          success: false,
          error: 'Temporary signed URLs cannot be stored as permanent subtitle references.',
        };
      }
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        success: false,
        error: 'Supabase is not configured. Changes were not saved.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('portfolio_items.save');
    if (!sessionCheck.ok) {
      return {
        success: false,
        error: sessionCheck.error || 'Administrator authentication is required to save Portfolio changes.',
      };
    }

    const payload = {
      id: cleanId,
      project_name: cleanName,
      section_name: record.section_name.trim() || 'Portfolio',
      url_hash: cleanHash,
      description: record.description.trim(),
      video_file_label: record.video_file_label.trim(),
      video_url: trimmedVideoUrl,
      storage_bucket: record.storage_bucket.trim() || 'portfolio',
      storage_object_path: normalizeStoragePath(record.storage_object_path),
      expected_ratio: record.expected_ratio.trim() || '16 / 9',
      aspect_label: record.aspect_label.trim(),
      concept_link: record.concept_link.trim(),
      video_duration_seconds:
        record.video_duration_seconds !== null &&
        Number.isFinite(record.video_duration_seconds) &&
        record.video_duration_seconds > 0
          ? Number(record.video_duration_seconds.toFixed(2))
          : null,
      video_format: record.video_format.trim() || 'MP4',
      subtitle_file_name: record.subtitle_file_name?.trim() || null,
      subtitle_storage_path: record.subtitle_storage_path
        ? normalizeStoragePath(record.subtitle_storage_path)
        : null,
      subtitle_url: trimmedSubUrl || null,
      subtitle_language: record.subtitle_language.trim() || 'en',
      subtitle_format: record.subtitle_format.trim() || 'WebVTT (.vtt)',
      subtitle_status: record.subtitle_status,
      poster_url: trimmedPosterUrl || null,
      poster_storage_path: record.poster_storage_path
        ? normalizeStoragePath(record.poster_storage_path)
        : null,
      playback_status: record.playback_status,
      display_order: Math.max(0, Math.floor(Number(record.display_order) || 0)),
      is_visible: Boolean(record.is_visible),
      layout_variant: record.layout_variant,
      updated_at: new Date().toISOString(),
    };

    try {
      const { data: updatedRow, error: updateError } = await client
        .from('portfolio_items')
        .update(payload)
        .eq('id', cleanId)
        .select('*')
        .maybeSingle();

      if (updateError) {
        const missing = isMissingTableError(updateError);
        console.error('[SupabaseDiag:WriteError]', {
          table: 'portfolio_items',
          operation: 'update',
          projectHost: getSupabaseProjectHost(),
          userId: sessionCheck.user?.id ?? null,
          message: updateError.message,
        });
        return {
          success: false,
          migrationRequired: missing,
          error: missing
            ? 'Database table public.portfolio_items does not exist yet. Run supabase/migrations/20261226_portfolio_items.sql in the Supabase SQL Editor.'
            : `Database save failed: ${updateError.message}`,
        };
      }

      if (updatedRow) {
        return {
          success: true,
          data: normalizePortfolioRow(updatedRow as Record<string, unknown>),
        };
      }

      // Check whether the row exists (blocked by RLS) vs needs initial insert
      const { data: existingRow, error: checkError } = await client
        .from('portfolio_items')
        .select('id')
        .eq('id', cleanId)
        .maybeSingle();

      if (!checkError && existingRow) {
        return {
          success: false,
          error: `Write permission denied by Supabase RLS for account "${sessionCheck.user?.email || 'current user'}". Only authorized Imaginiv administrators may modify Portfolio items.`,
        };
      }

      const { data: insertedRow, error: insertError } = await client
        .from('portfolio_items')
        .insert(payload)
        .select('*')
        .single();

      if (insertError) {
        const missing = isMissingTableError(insertError);
        return {
          success: false,
          migrationRequired: missing,
          error: missing
            ? 'Database table public.portfolio_items does not exist yet. Run supabase/migrations/20261226_portfolio_items.sql in the Supabase SQL Editor.'
            : `Database insert failed: ${insertError.message}`,
        };
      }

      return {
        success: true,
        data: normalizePortfolioRow(insertedRow as Record<string, unknown>),
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unexpected error while saving Portfolio project.',
      };
    }
  },

  /**
   * Uploads a Portfolio asset (video, subtitle .vtt, or poster image) into the existing
   * Supabase Storage bucket and returns its object path and permanent public URL.
   */
  async uploadAsset(params: {
    bucket: string;
    folder: 'video' | 'subtitles' | 'posters';
    file: File;
    projectId: string;
  }): Promise<{
    success: boolean;
    objectPath?: string;
    publicUrl?: string;
    fileName?: string;
    format?: string;
    error?: string;
  }> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { success: false, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('portfolio.uploadAsset');
    if (!sessionCheck.ok) {
      return { success: false, error: sessionCheck.error || 'Administrator authentication is required.' };
    }

    const { bucket, folder, file, projectId } = params;
    const ext = getFileExtension(file.name);

    if (folder === 'subtitles' && ext !== 'vtt') {
      return { success: false, error: 'Only WebVTT (.vtt) subtitle files are supported.' };
    }
    if (folder === 'video' && !['mp4', 'webm', 'mov', 'm4v'].includes(ext)) {
      return { success: false, error: 'Supported video formats: MP4, WebM, MOV, M4V.' };
    }
    if (folder === 'posters' && !['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(ext)) {
      return { success: false, error: 'Supported poster formats: JPG, PNG, WebP, AVIF.' };
    }

    const safeFileName = file.name.replace(/[^a-zA-Z0-9._ -]/g, '-').trim();
    const targetPath = `${folder}/${projectId}-${Date.now()}-${safeFileName}`;
    const pathCheck = validateStoragePath(targetPath);
    if (!pathCheck.valid) {
      return { success: false, error: pathCheck.error };
    }

    const contentType =
      folder === 'subtitles'
        ? 'text/vtt;charset=utf-8'
        : file.type || (folder === 'video' ? `video/${ext === 'mov' ? 'quicktime' : ext}` : `image/${ext}`);

    try {
      const { data, error } = await client.storage
        .from(bucket || 'portfolio')
        .upload(pathCheck.cleanPath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType,
        });

      if (error) {
        return { success: false, error: `Upload failed: ${error.message}` };
      }

      const finalPath = data?.path || pathCheck.cleanPath;
      const { data: pubData } = client.storage.from(bucket || 'portfolio').getPublicUrl(finalPath);

      return {
        success: true,
        objectPath: finalPath,
        publicUrl: pubData.publicUrl,
        fileName: safeFileName,
        format: folder === 'subtitles' ? 'WebVTT (.vtt)' : ext.toUpperCase(),
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unexpected upload error.',
      };
    }
  },

  /**
   * Removes a subtitle object from Supabase Storage when an admin explicitly deletes it.
   */
  async removeSubtitleObject(bucket: string, objectPath: string): Promise<{ success: boolean; error?: string }> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return { success: false, error: 'Supabase client is not configured.' };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('portfolio.removeSubtitle');
    if (!sessionCheck.ok) {
      return { success: false, error: sessionCheck.error || 'Administrator authentication is required.' };
    }

    const cleanPath = normalizeStoragePath(objectPath);
    if (!cleanPath) return { success: true };

    const { error } = await client.storage.from(bucket || 'portfolio').remove([cleanPath]);
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  },

  /**
   * Verifies that a remote subtitle or video URL responds with HTTP 2xx (or 206 Partial Content).
   * For subtitles, also verifies the file begins with the WEBVTT header.
   */
  async verifyAssetAccessibility(
    url: string,
    kind: 'video' | 'subtitle'
  ): Promise<{ ok: boolean; status?: number; detail: string; text?: string }> {
    const trimmed = url.trim();
    if (!trimmed) {
      return { ok: false, detail: 'No URL configured.' };
    }

    try {
      if (kind === 'subtitle') {
        const res = await fetch(trimmed, { method: 'GET', cache: 'no-store' });
        if (!res.ok) {
          return { ok: false, status: res.status, detail: `HTTP ${res.status} — subtitle file not accessible.` };
        }
        const text = await res.text();
        if (!text.replace(/^\uFEFF/, '').trim().startsWith('WEBVTT')) {
          return { ok: false, status: res.status, detail: 'File returned HTTP 200 but lacks a valid WEBVTT header.' };
        }
        return { ok: true, status: res.status, detail: `Verified WebVTT accessible (HTTP ${res.status}).`, text };
      }

      const head = await fetch(trimmed, { method: 'HEAD', cache: 'no-store' });
      if (head.ok || head.status === 206) {
        return { ok: true, status: head.status, detail: `Video URL reachable (HTTP ${head.status}).` };
      }

      // Some storage CDNs disallow HEAD — fall back to 1-byte Range GET
      const range = await fetch(trimmed, {
        method: 'GET',
        headers: { Range: 'bytes=0-1' },
        cache: 'no-store',
      });
      if (range.ok || range.status === 206) {
        return { ok: true, status: range.status, detail: `Video URL reachable (HTTP ${range.status}).` };
      }
      return { ok: false, status: range.status, detail: `HTTP ${range.status} — video URL is not publicly reachable.` };
    } catch (err) {
      return {
        ok: false,
        detail: err instanceof Error ? `Network/CORS error: ${err.message}` : 'Network check failed.',
      };
    }
  },
};
