/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MediaErrorMapping {
  code: number;
  name: string;
  visitorMessage: string;
  defaultSuggestion: string;
}

export const MEDIA_ERROR_MAP: Record<number, MediaErrorMapping> = {
  1: {
    code: 1,
    name: 'MEDIA_ERR_ABORTED',
    visitorMessage: 'Video loading was interrupted.',
    defaultSuggestion:
      'The browser or user aborted loading before playback began. Retry playback and check network stability.',
  },
  2: {
    code: 2,
    name: 'MEDIA_ERR_NETWORK',
    visitorMessage: 'A network error interrupted video loading.',
    defaultSuggestion:
      'Verify internet connectivity, CORS headers, and that the video host supports HTTP byte-range requests (206 Partial Content).',
  },
  3: {
    code: 3,
    name: 'MEDIA_ERR_DECODE',
    visitorMessage: 'The browser could not decode the video.',
    defaultSuggestion:
      'Re-encode the video with standard H.264 video (yuv420p) and AAC audio with faststart enabled (-movflags +faststart).',
  },
  4: {
    code: 4,
    name: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
    visitorMessage: 'The video source or format is not supported.',
    defaultSuggestion:
      'Verify that the URL returns video/mp4 with HTTP 200/206 rather than an error JSON/HTML payload, and confirm bucket visibility and object path.',
  },
};

export interface VideoHttpProbeResult {
  httpStatus: string;
  httpStatusCode: number | null;
  contentType: string | null;
  storageErrorCode: string | null;
  storageErrorMessage: string | null;
  networkDetail: string | null;
}

export interface VideoDiagnosticReport {
  title: string;
  sanitizedPath: string;
  httpStatus: string;
  httpStatusCode: number | null;
  mediaErrorCode: string;
  mediaErrorName: string;
  mediaErrorMessage: string;
  networkDetails: string;
  browserCompatibility: string;
  timestampIso: string;
  suggestedAction: string;
}

/**
 * Strips query parameters and hash fragments so signed tokens, JWTs, or secrets
 * are NEVER surfaced in visitor UI or administrator diagnostic logs.
 */
export function sanitizeDiagnosticPath(rawUrl: string): string {
  if (!rawUrl || !rawUrl.trim()) return '(empty source)';
  try {
    const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'https://imaginiv.site');
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return rawUrl.split('?')[0].split('#')[0] || '(unparseable source)';
  }
}

/**
 * Captures concise browser video & fullscreen capability metadata for diagnostics.
 */
export function getBrowserCompatibilitySummary(): string {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'Non-browser environment';
  }

  const probeVideo = document.createElement('video');
  const mp4Support = probeVideo.canPlayType('video/mp4') || 'none';
  const h264Support = probeVideo.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"') || 'none';
  const webmSupport = probeVideo.canPlayType('video/webm') || 'none';
  const docEl = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  const hasFullscreenApi =
    typeof docEl.requestFullscreen === 'function' ||
    typeof docEl.webkitRequestFullscreen === 'function';
  const hasNativeIosFullscreen =
    typeof (probeVideo as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen === 'function';

  return [
    `mp4=${mp4Support}`,
    `h264=${h264Support}`,
    `webm=${webmSupport}`,
    `fullscreenAPI=${hasFullscreenApi ? 'yes' : 'no'}`,
    `iosNativeFS=${hasNativeIosFullscreen ? 'yes' : 'no'}`,
    `online=${navigator.onLine ? 'yes' : 'no'}`,
  ].join(' | ');
}

/**
 * Lightweight diagnostic probe invoked ONLY after a media element error occurs.
 * Never fabricates HTTP status codes — returns "HTTP status unavailable" if the
 * browser cannot inspect the response status (e.g. offline, DNS, or CORS block).
 */
export async function probeVideoUrl(rawUrl: string): Promise<VideoHttpProbeResult> {
  if (!rawUrl || !rawUrl.trim()) {
    return {
      httpStatus: 'HTTP status unavailable',
      httpStatusCode: null,
      contentType: null,
      storageErrorCode: null,
      storageErrorMessage: null,
      networkDetail: 'Video source URL is empty.',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(rawUrl, {
      method: 'GET',
      headers: { Range: 'bytes=0-1' },
      cache: 'no-store',
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type');
    let storageErrorCode: string | null = null;
    let storageErrorMessage: string | null = null;

    if (!response.ok && contentType && contentType.includes('application/json')) {
      try {
        const text = await response.text();
        const json = JSON.parse(text) as {
          code?: string;
          error?: string;
          message?: string;
          statusCode?: string | number;
        };
        storageErrorCode = json.code || json.error || null;
        storageErrorMessage = json.message || null;
      } catch {
        // Ignore unparseable error body; still keep real HTTP status
      }
    }

    return {
      httpStatus: `${response.status}${response.statusText ? ` ${response.statusText}` : ''}`,
      httpStatusCode: response.status,
      contentType,
      storageErrorCode,
      storageErrorMessage,
      networkDetail: response.ok
        ? `Server returned ${response.status} (${contentType || 'unknown content-type'}).`
        : storageErrorMessage
          ? `${storageErrorCode ? `${storageErrorCode}: ` : ''}${storageErrorMessage}`
          : `Request failed with HTTP ${response.status}.`,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      httpStatus: 'HTTP status unavailable',
      httpStatusCode: null,
      contentType: null,
      storageErrorCode: null,
      storageErrorMessage: null,
      networkDetail: isAbort
        ? 'Diagnostic probe timed out after 8 seconds.'
        : err instanceof Error
          ? err.message
          : 'Network or CORS policy prevented inspecting the HTTP response.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function buildVideoDiagnosticReport(params: {
  title: string;
  src: string;
  mediaError: MediaError | null;
  probe: VideoHttpProbeResult;
}): VideoDiagnosticReport {
  const { title, src, mediaError, probe } = params;
  const mapping = mediaError ? MEDIA_ERROR_MAP[mediaError.code] : null;
  const sanitizedPath = sanitizeDiagnosticPath(src);

  let suggestedAction =
    mapping?.defaultSuggestion ||
    'Verify the storage URL is publicly accessible, points to a valid MP4 file, and returns HTTP 200 or 206.';

  const errCode = (probe.storageErrorCode || '').toLowerCase();
  const errMsg = (probe.storageErrorMessage || '').toLowerCase();

  if (errCode === 'invalidjwt' || errMsg.includes('exp') || errMsg.includes('jwt')) {
    suggestedAction =
      'The signed URL token has expired. Switch to a public Supabase Storage URL (/storage/v1/object/public/...) instead of /object/sign/.';
  } else if (errCode === 'nosuchbucket' || errMsg.includes('bucket not found')) {
    suggestedAction =
      'Supabase Storage returned "Bucket not found" for the public endpoint. Verify that the "portfolio" bucket exists AND has "Public bucket" enabled in Supabase Storage settings.';
  } else if (probe.httpStatusCode === 404) {
    suggestedAction =
      'Object not found at the specified path. Verify the exact filename and encoding (video/output 002.mp4 -> video/output%20002.mp4).';
  } else if (probe.httpStatusCode === 401 || probe.httpStatusCode === 403) {
    suggestedAction =
      'Access denied by storage policy. Confirm bucket public visibility or read RLS policies on storage.objects.';
  }

  return {
    title,
    sanitizedPath,
    httpStatus: probe.httpStatus,
    httpStatusCode: probe.httpStatusCode,
    mediaErrorCode: mediaError ? String(mediaError.code) : 'Unavailable',
    mediaErrorName: mapping?.name || 'UNKNOWN_MEDIA_ERROR',
    mediaErrorMessage:
      mapping?.visitorMessage ||
      mediaError?.message ||
      'Unable to determine MediaError details.',
    networkDetails: probe.networkDetail || 'No additional network details available.',
    browserCompatibility: getBrowserCompatibilitySummary(),
    timestampIso: new Date().toISOString(),
    suggestedAction,
  };
}

/**
 * Generates a concise, safe, visitor-facing error explanation without exposing
 * JWT tokens, secret keys, private query strings, or internal infrastructure paths.
 */
export function getVisitorErrorMessage(
  mediaError: MediaError | null,
  probe: VideoHttpProbeResult | null
): string {
  if (probe?.storageErrorCode?.toLowerCase() === 'invalidjwt') {
    return 'This video link has expired and needs to be refreshed.';
  }
  if (probe?.storageErrorCode?.toLowerCase() === 'nosuchbucket') {
    return 'This video is temporarily unavailable from storage.';
  }
  if (probe?.httpStatusCode === 404) {
    return 'This video could not be found.';
  }
  if (probe?.httpStatusCode === 403 || probe?.httpStatusCode === 401) {
    return 'This video is currently restricted and cannot be played.';
  }
  if (mediaError && MEDIA_ERROR_MAP[mediaError.code]) {
    return MEDIA_ERROR_MAP[mediaError.code].visitorMessage;
  }
  return 'This video couldn’t be loaded.';
}
