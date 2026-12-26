/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Volume1,
  Maximize,
  Minimize,
  RotateCcw,
  Upload,
  Check,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Link2,
} from 'lucide-react';
import { authService } from '../../services/authService';
import { getPortfolioShareUrl, isSafePublicShareUrl } from '../../utils/urlUtils';
import {
  buildVideoDiagnosticReport,
  getVisitorErrorMessage,
  probeVideoUrl,
  VideoDiagnosticReport,
  VideoHttpProbeResult,
} from '../../utils/videoDiagnostics';
import {
  findActiveCueText,
  parseWebVtt,
  SubtitleCue,
  SubtitleTrack,
} from '../../utils/vttUtils';

export interface VideoPlayerProps {
  src: string;
  title: string;
  expectedRatio: string;
  subtitleTracks?: readonly SubtitleTrack[];
  projectHash?: string;
  shareUrl?: string;
  posterUrl?: string;
  onDurationResolved?: (durationSeconds: number) => void;
}

const SINGLE_PLAY_EVENT = 'imaginiv:portfolio-video-play';
const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLDivElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type IosVideoElement = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
};

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  const totalSeconds = Math.floor(seconds);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function parseRatioValue(ratio: string): number | null {
  const parts = ratio.split('/').map((part) => Number.parseFloat(part.trim()));
  if (
    parts.length === 2 &&
    Number.isFinite(parts[0]) &&
    Number.isFinite(parts[1]) &&
    parts[0] > 0 &&
    parts[1] > 0
  ) {
    return parts[0] / parts[1];
  }
  return null;
}

function isPortraitRatioString(ratio: string): boolean {
  const value = parseRatioValue(ratio);
  return value !== null && value < 1;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  src,
  title,
  expectedRatio,
  subtitleTracks = [],
  projectHash,
  shareUrl,
  posterUrl,
  onDurationResolved,
}) => {
  const instanceId = useId();
  const shellRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const speedMenuRef = useRef<HTMLDivElement | null>(null);
  const ccMenuRef = useRef<HTMLDivElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyNoticeTimerRef = useRef<number | null>(null);

  const isSeekingRef = useRef(false);
  const isLoadedRef = useRef(false);
  const createdBlobUrlsRef = useRef<string[]>([]);

  // Custom right-click context menu state (download deterrence)
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [copyLinkNotice, setCopyLinkNotice] = useState<string | null>(null);

  const resolvedShareUrl = useMemo(() => {
    if (shareUrl && isSafePublicShareUrl(shareUrl)) {
      return shareUrl.trim();
    }
    const safeHash =
      projectHash?.trim().replace(/^#+/, '') ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return getPortfolioShareUrl(safeHash);
  }, [shareUrl, projectHash, title]);

  // Playback & loading state
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasMetadata, setHasMetadata] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoplayNotice, setAutoplayNotice] = useState<string | null>(null);

  // Error & diagnostics state
  const [hasError, setHasError] = useState(false);
  const [visitorError, setVisitorError] = useState<string>('This video couldn’t be loaded.');
  const [diagnosticReport, setDiagnosticReport] = useState<VideoDiagnosticReport | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Audio, time & speed state
  const [isMuted, setIsMuted] = useState(true);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(NaN);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);

  // Fullscreen state (native API, iOS native video, or CSS fallback)
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFallbackFullscreen, setIsFallbackFullscreen] = useState(false);
  const [isNativeIosFullscreen, setIsNativeIosFullscreen] = useState(false);

  // Subtitle / CC state
  const [localTracks, setLocalTracks] = useState<SubtitleTrack[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(() => {
    const defaultTrack = subtitleTracks.find((t) => t.isDefault);
    return defaultTrack ? defaultTrack.id : null;
  });
  const [ccMenuOpen, setCcMenuOpen] = useState(false);
  const [trackCues, setTrackCues] = useState<SubtitleCue[]>([]);
  const [trackBlobUrl, setTrackBlobUrl] = useState<string | null>(null);
  const [subtitleStatus, setSubtitleStatus] = useState<string | null>(null);

  const [aspectRatio, setAspectRatio] = useState(expectedRatio);
  const [isPortrait, setIsPortrait] = useState(() => isPortraitRatioString(expectedRatio));

  const allTracks = useMemo(
    () => [...subtitleTracks, ...localTracks],
    [subtitleTracks, localTracks]
  );
  const activeTrack = useMemo(
    () => allTracks.find((t) => t.id === activeTrackId) ?? null,
    [allTracks, activeTrackId]
  );

  // Check verified admin session so diagnostic details are never exposed to anonymous visitors
  useEffect(() => {
    let active = true;
    authService.getSession().then((user) => {
      if (active) setIsAdmin(Boolean(user));
    });
    const unsubscribe = authService.onAuthStateChange((user) => {
      if (active) setIsAdmin(Boolean(user));
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Revoke any object URLs and clear copy toast timer on unmount
  useEffect(() => {
    return () => {
      createdBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      createdBlobUrlsRef.current = [];
      if (copyNoticeTimerRef.current !== null) {
        window.clearTimeout(copyNoticeTimerRef.current);
      }
    };
  }, []);

  // Anchor player aspect ratio to its prop
  useEffect(() => {
    setAspectRatio(expectedRatio);
    setIsPortrait(isPortraitRatioString(expectedRatio));
  }, [expectedRatio]);

  // Reset transient error/loading state when src changes
  useEffect(() => {
    isLoadedRef.current = false;
    setIsLoaded(false);
    setHasMetadata(false);
    setIsBuffering(false);
    setHasError(false);
    setVisitorError('This video couldn’t be loaded.');
    setDiagnosticReport(null);
    setAutoplayNotice(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(NaN);

    const video = videoRef.current;
    if (video) {
      video.muted = isMuted;
      video.volume = volume;
      video.playbackRate = playbackRate;
    }
    // Intentionally reset only when src changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  // Load and parse active WebVTT track into plain-text cues + same-origin blob URL
  useEffect(() => {
    let cancelled = false;

    if (!activeTrack) {
      setTrackCues([]);
      setTrackBlobUrl(null);
      setSubtitleStatus(null);
      return;
    }

    (async () => {
      try {
        setSubtitleStatus('Loading subtitles…');
        const response = await fetch(activeTrack.src);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const vttText = await response.text();
        if (cancelled) return;

        if (!vttText.trim().startsWith('WEBVTT')) {
          throw new Error('Invalid WebVTT header');
        }

        const parsed = parseWebVtt(vttText);
        const blob = new Blob([vttText], { type: 'text/vtt;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        createdBlobUrlsRef.current.push(blobUrl);

        setTrackCues(parsed);
        setTrackBlobUrl(blobUrl);
        setSubtitleStatus(
          parsed.length > 0 ? null : 'Subtitle file loaded, but contains no timed cues.'
        );
      } catch (err) {
        if (cancelled) return;
        setTrackCues([]);
        setTrackBlobUrl(null);
        setSubtitleStatus(
          `Could not load subtitles (${err instanceof Error ? err.message : 'network error'}).`
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTrack]);

  // Sync native <track> mode: hidden in inline/standard FS (custom overlay renders cues cleanly),
  // showing during iOS native video fullscreen so native captions stay visible.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !video.textTracks) return;
    for (let i = 0; i < video.textTracks.length; i++) {
      const track = video.textTracks[i];
      if (activeTrack && trackBlobUrl) {
        track.mode = isNativeIosFullscreen ? 'showing' : 'hidden';
      } else {
        track.mode = 'disabled';
      }
    }
  }, [activeTrack, trackBlobUrl, isNativeIosFullscreen]);

  // Track browser fullscreen events across desktop/Android/iOS
  useEffect(() => {
    const doc = document as FullscreenDocument;
    const handleFsChange = () => {
      const activeEl = doc.fullscreenElement || doc.webkitFullscreenElement || null;
      setIsFullscreen(Boolean(activeEl && activeEl === shellRef.current));
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  // Lock body scroll and allow Escape to exit CSS fallback fullscreen
  useEffect(() => {
    if (!isFallbackFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFallbackFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFallbackFullscreen]);

  // Close custom context menu on outside click, Escape, scroll, resize, or navigation
  useEffect(() => {
    if (!contextMenuPos) return;

    const closeMenu = () => setContextMenuPos(null);

    const handlePointerDown = (e: PointerEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', closeMenu, { passive: true, capture: true });
    window.addEventListener('resize', closeMenu);
    window.addEventListener('popstate', closeMenu);
    window.addEventListener('hashchange', closeMenu);
    window.addEventListener('blur', closeMenu);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('popstate', closeMenu);
      window.removeEventListener('hashchange', closeMenu);
      window.removeEventListener('blur', closeMenu);
    };
  }, [contextMenuPos]);

  // Close speed / CC popovers on outside click or Escape
  useEffect(() => {
    if (!speedMenuOpen && !ccMenuOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (speedMenuOpen && speedMenuRef.current && !speedMenuRef.current.contains(target)) {
        setSpeedMenuOpen(false);
      }
      if (ccMenuOpen && ccMenuRef.current && !ccMenuRef.current.contains(target)) {
        setCcMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSpeedMenuOpen(false);
        setCcMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [speedMenuOpen, ccMenuOpen]);

  // Native video event listeners + single-playback coordination
  useEffect(() => {
    const video = videoRef.current as IosVideoElement | null;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setHasMetadata(true);
      if (Number.isFinite(video.duration)) {
        setDuration(video.duration);
        if (video.duration > 0) {
          onDurationResolved?.(video.duration);
        }
      }
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        setAspectRatio(`${video.videoWidth} / ${video.videoHeight}`);
        setIsPortrait(video.videoHeight > video.videoWidth);
      }
    };

    const handleLoadedData = () => {
      isLoadedRef.current = true;
      setIsLoaded(true);
      setIsBuffering(false);
      setHasError(false);
      setDiagnosticReport(null);
    };

    const handleWaiting = () => {
      if (isLoadedRef.current) setIsBuffering(true);
    };

    const handleCanPlay = () => {
      setIsBuffering(false);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setAutoplayNotice(null);
      window.dispatchEvent(
        new CustomEvent(SINGLE_PLAY_EVENT, { detail: { instanceId } })
      );
    };

    const handlePlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      setAutoplayNotice(null);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleTimeUpdate = () => {
      if (!isSeekingRef.current) {
        setCurrentTime(video.currentTime);
      }
    };

    const handleDurationChange = () => {
      if (Number.isFinite(video.duration)) {
        setDuration(video.duration);
      }
    };

    const handleRateChange = () => {
      setPlaybackRate(video.playbackRate);
    };

    const handleVolumeChange = () => {
      setIsMuted(video.muted || video.volume === 0);
      setVolume(video.volume);
    };

    const handleEnded = () => {
      video.currentTime = 0;
      setCurrentTime(0);
      setIsPlaying(false);
    };

    const handleIosBeginFullscreen = () => {
      setIsNativeIosFullscreen(true);
    };

    const handleIosEndFullscreen = () => {
      setIsNativeIosFullscreen(false);
    };

    const handleError = () => {
      const mediaError = video.error;
      isLoadedRef.current = false;
      setHasError(true);
      setIsLoaded(false);
      setHasMetadata(false);
      setIsBuffering(false);
      setIsPlaying(false);
      setVisitorError(getVisitorErrorMessage(mediaError, null));

      // Run lightweight diagnostic probe ONLY after a failure occurs
      const fallbackProbe: VideoHttpProbeResult = {
        httpStatus: 'HTTP status unavailable',
        httpStatusCode: null,
        contentType: null,
        storageErrorCode: null,
        storageErrorMessage: null,
        networkDetail: 'Checking response diagnostics…',
      };
      setDiagnosticReport(
        buildVideoDiagnosticReport({ title, src, mediaError, probe: fallbackProbe })
      );

      probeVideoUrl(src).then((probe) => {
        setVisitorError(getVisitorErrorMessage(mediaError, probe));
        setDiagnosticReport(
          buildVideoDiagnosticReport({ title, src, mediaError, probe })
        );
      });
    };

    const handleOtherVideoPlay = (event: Event) => {
      const customEvent = event as CustomEvent<{ instanceId?: string }>;
      if (customEvent.detail?.instanceId !== instanceId && !video.paused) {
        video.pause();
      }
    };

    const handleWindowPointerEnd = () => {
      isSeekingRef.current = false;
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('loadeddata', handleLoadedData);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('play', handlePlay);
    video.addEventListener('playing', handlePlaying);
    video.addEventListener('pause', handlePause);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('ratechange', handleRateChange);
    video.addEventListener('volumechange', handleVolumeChange);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);
    video.addEventListener('webkitbeginfullscreen', handleIosBeginFullscreen);
    video.addEventListener('webkitendfullscreen', handleIosEndFullscreen);
    window.addEventListener(SINGLE_PLAY_EVENT, handleOtherVideoPlay);
    window.addEventListener('pointerup', handleWindowPointerEnd);
    window.addEventListener('pointercancel', handleWindowPointerEnd);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('loadeddata', handleLoadedData);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('durationchange', handleDurationChange);
      video.removeEventListener('ratechange', handleRateChange);
      video.removeEventListener('volumechange', handleVolumeChange);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('webkitbeginfullscreen', handleIosBeginFullscreen);
      video.removeEventListener('webkitendfullscreen', handleIosEndFullscreen);
      window.removeEventListener(SINGLE_PLAY_EVENT, handleOtherVideoPlay);
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
    };
  }, [instanceId, src, title, onDurationResolved]);

  const showCopyToast = useCallback((message: string) => {
    setCopyLinkNotice(message);
    if (copyNoticeTimerRef.current !== null) {
      window.clearTimeout(copyNoticeTimerRef.current);
    }
    copyNoticeTimerRef.current = window.setTimeout(() => {
      setCopyLinkNotice(null);
      copyNoticeTimerRef.current = null;
    }, 2600);
  }, []);

  const handleVideoContextMenu = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      // Suppress native browser video context menu (hides built-in Download Video option)
      event.preventDefault();
      event.stopPropagation();

      // Do not interfere with mobile touch long-press gestures
      const nativeEvent = event.nativeEvent as MouseEvent & { pointerType?: string };
      if (nativeEvent.pointerType === 'touch') {
        return;
      }

      const frame = frameRef.current;
      if (!frame) return;

      const rect = frame.getBoundingClientRect();
      const menuWidth = 196;
      const menuHeight = 46;
      const padding = 8;

      const rawX = event.clientX - rect.left;
      const rawY = event.clientY - rect.top;
      const clampedX = Math.max(padding, Math.min(rawX, Math.max(padding, rect.width - menuWidth - padding)));
      const clampedY = Math.max(padding, Math.min(rawY, Math.max(padding, rect.height - menuHeight - padding)));

      setSpeedMenuOpen(false);
      setCcMenuOpen(false);
      setContextMenuPos({ x: clampedX, y: clampedY });
    },
    []
  );

  const handleCopyPortfolioLink = useCallback(async () => {
    setContextMenuPos(null);

    // Extra safety guard: never copy a Supabase Storage URL or signed token
    if (!isSafePublicShareUrl(resolvedShareUrl)) {
      showCopyToast('Unable to copy project link.');
      return;
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(resolvedShareUrl);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = resolvedShareUrl;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      showCopyToast('Portfolio page link copied');
    } catch {
      showCopyToast('Unable to copy link. Please copy the page address.');
    }
  }, [resolvedShareUrl, showCopyToast]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || hasError) return;

    if (video.paused || video.ended) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          setIsPlaying(false);
          if (err instanceof DOMException && err.name === 'NotAllowedError') {
            setAutoplayNotice('Playback was blocked by browser policy. Tap play again.');
          }
        });
      }
    } else {
      video.pause();
    }
  }, [hasError]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video || hasError) return;

    if (video.muted || video.volume === 0) {
      video.muted = false;
      if (video.volume === 0) {
        video.volume = 1;
        setVolume(1);
      }
      setIsMuted(false);
    } else {
      video.muted = true;
      setIsMuted(true);
    }
  }, [hasError]);

  const handleVolumeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextVol = Number.parseFloat(event.target.value);
    if (!Number.isFinite(nextVol)) return;
    const clamped = Math.min(1, Math.max(0, nextVol));
    setVolume(clamped);
    const video = videoRef.current;
    if (video) {
      video.volume = clamped;
      video.muted = clamped === 0;
    }
    setIsMuted(clamped === 0);
  };

  const handleSelectSpeed = (rate: number) => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = rate;
    }
    setPlaybackRate(rate);
    setSpeedMenuOpen(false);
  };

  const toggleFullscreen = useCallback(async () => {
    const doc = document as FullscreenDocument;
    const shell = shellRef.current as FullscreenElement | null;
    const video = videoRef.current as IosVideoElement | null;
    if (!shell || !video) return;

    // Exit active fullscreen
    if (isFallbackFullscreen) {
      setIsFallbackFullscreen(false);
      return;
    }

    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        setIsFullscreen(false);
      }
      return;
    }

    // Standard Fullscreen API on player wrapper (keeps custom controls & subtitles!)
    if (typeof shell.requestFullscreen === 'function') {
      try {
        await shell.requestFullscreen();
        return;
      } catch {
        // Fall through to vendor / native / fallback modes
      }
    } else if (typeof shell.webkitRequestFullscreen === 'function') {
      try {
        await shell.webkitRequestFullscreen();
        return;
      } catch {
        // Fall through to native / fallback modes
      }
    }

    // iOS Safari native video fullscreen (switches <track> to showing automatically)
    if (typeof video.webkitEnterFullscreen === 'function') {
      try {
        video.webkitEnterFullscreen();
        return;
      } catch {
        // Fall through to CSS fallback fullscreen
      }
    }

    // Reliable fallback fullscreen inside viewport (preserves layout on exit)
    setIsFallbackFullscreen(true);
  }, [isFallbackFullscreen]);

  const handleSeekStart = () => {
    isSeekingRef.current = true;
  };

  const handleSeekChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number.parseFloat(event.target.value);
    if (!Number.isFinite(nextTime)) return;
    setCurrentTime(nextTime);
    const video = videoRef.current;
    if (video) {
      video.currentTime = nextTime;
    }
  };

  const handleSeekEnd = () => {
    isSeekingRef.current = false;
  };

  const handleRetry = () => {
    const video = videoRef.current;
    if (!video) return;
    isLoadedRef.current = false;
    setHasError(false);
    setDiagnosticReport(null);
    setShowDiagnostics(false);
    setAutoplayNotice(null);
    setIsLoaded(false);
    setHasMetadata(false);
    setIsBuffering(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(NaN);
    video.muted = isMuted;
    video.volume = volume;
    video.playbackRate = playbackRate;
    video.load();
  };

  const handleLocalVttUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const blobUrl = URL.createObjectURL(file);
    createdBlobUrlsRef.current.push(blobUrl);
    const id = `local-${Date.now()}`;
    const cleanLabel = file.name.replace(/\.vtt$/i, '') || 'Local subtitles';

    const newTrack: SubtitleTrack = {
      id,
      label: `${cleanLabel} (local)`,
      language: 'und',
      src: blobUrl,
      isLocal: true,
    };

    setLocalTracks((prev) => [...prev, newTrack]);
    setActiveTrackId(id);
    setCcMenuOpen(false);
  };

  const handleShellKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    const video = videoRef.current;
    if (!video || hasError) return;

    switch (event.key.toLowerCase()) {
      case ' ':
      case 'k':
        if (target?.tagName === 'BUTTON') return;
        event.preventDefault();
        togglePlay();
        break;
      case 'm':
        event.preventDefault();
        toggleMute();
        break;
      case 'f':
        event.preventDefault();
        void toggleFullscreen();
        break;
      case 'c':
        event.preventDefault();
        if (activeTrackId) {
          setActiveTrackId(null);
        } else if (allTracks.length > 0) {
          setActiveTrackId(allTracks[0].id);
        } else {
          setCcMenuOpen((prev) => !prev);
        }
        break;
      case 'arrowleft':
        event.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - 5);
        setCurrentTime(video.currentTime);
        break;
      case 'arrowright':
        event.preventDefault();
        if (Number.isFinite(video.duration)) {
          video.currentTime = Math.min(video.duration, video.currentTime + 5);
          setCurrentTime(video.currentTime);
        }
        break;
      default:
        break;
    }
  };

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const progressPct =
    safeDuration > 0 ? Math.min(100, Math.max(0, (currentTime / safeDuration) * 100)) : 0;
  const showSkeleton = !isLoaded && !hasError;
  const formattedCurrent = formatTime(currentTime);
  const formattedTotal = formatTime(duration);
  const controlsDisabled = hasError || !hasMetadata;
  const numericRatio = parseRatioValue(aspectRatio) ?? (isPortrait ? 9 / 16 : 16 / 9);
  const activeCueText = useMemo(
    () => (activeTrack && !isNativeIosFullscreen ? findActiveCueText(trackCues, currentTime) : ''),
    [activeTrack, isNativeIosFullscreen, trackCues, currentTime]
  );
  const isAnyFullscreen = isFullscreen || isFallbackFullscreen;
  const volumeDisplayPct = isMuted ? 0 : Math.round(volume * 100);

  return (
    <div
      ref={shellRef}
      tabIndex={-1}
      onKeyDown={handleShellKeyDown}
      role="region"
      aria-label={`${title} video player`}
      className={`portfolio-player-shell outline-none ${
        isFallbackFullscreen ? 'portfolio-player-fallback-fs' : ''
      } ${
        isPortrait
          ? 'w-full max-w-[380px] mx-auto flex flex-col gap-2.5'
          : 'w-full max-w-[960px] mx-auto flex flex-col gap-2.5'
      }`}
    >
      {/* Hidden local VTT file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".vtt,text/vtt"
        onChange={handleLocalVttUpload}
        className="sr-only"
        aria-label="Load local WebVTT subtitle file"
      />

      {/* Video Frame */}
      <div
        ref={frameRef}
        onContextMenu={handleVideoContextMenu}
        className={`portfolio-player-frame relative rounded-[10px] overflow-hidden bg-[#2B1D13] border border-[rgba(74,50,34,0.22)] w-full ${
          isPortrait ? 'mx-auto' : ''
        }`}
        style={{
          aspectRatio,
          ...(isPortrait && !isAnyFullscreen
            ? {
                maxHeight: 'min(80vh, 720px)',
                maxWidth: `min(100%, calc(min(80vh, 720px) * ${numericRatio.toFixed(6)}))`,
              }
            : {}),
        }}
        aria-busy={showSkeleton || isBuffering ? 'true' : undefined}
      >
        <video
          ref={videoRef}
          src={src}
          poster={posterUrl || undefined}
          preload="metadata"
          controlsList="nodownload"
          playsInline
          muted
          aria-label={title}
          onClick={togglePlay}
          onContextMenu={handleVideoContextMenu}
          className={`w-full h-full object-contain block bg-[#1C120B] cursor-pointer ${
            hasError ? 'invisible' : 'visible'
          }`}
        >
          {activeTrack && trackBlobUrl && (
            <track
              key={trackBlobUrl}
              kind="subtitles"
              src={trackBlobUrl}
              srcLang={activeTrack.language}
              label={activeTrack.label}
              default
            />
          )}
        </video>

        {/* Custom right-click context menu (single action: Copy Link Address) */}
        {contextMenuPos && (
          <div
            ref={contextMenuRef}
            role="menu"
            aria-label="Video link options"
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            style={{ left: `${contextMenuPos.x}px`, top: `${contextMenuPos.y}px` }}
            className="absolute z-40 w-[196px] rounded-[8px] bg-[#FBF6EA] border border-[rgba(43,29,19,0.22)] shadow-[0_10px_28px_rgba(28,18,11,0.32)] py-1 text-left"
          >
            <button
              type="button"
              role="menuitem"
              autoFocus
              onClick={() => void handleCopyPortfolioLink()}
              className="w-full px-3 py-2.5 text-xs font-body font-semibold text-[#2B1D13] hover:bg-[#EBE0CB] flex items-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2E5F36] focus-visible:outline-inset"
            >
              <Link2 className="w-3.5 h-3.5 text-[#7A3216] shrink-0" strokeWidth={2} />
              <span>Copy Link Address</span>
            </button>
          </div>
        )}

        {/* Confirmation notice after copying Portfolio project link */}
        {copyLinkNotice && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-[6px] bg-[#1C120B]/92 border border-[#F0CF86]/40 text-[#FBF6EA] font-body text-xs font-medium inline-flex items-center gap-1.5 shadow-md whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5 text-[#8FA860] shrink-0" strokeWidth={2.2} />
            <span>{copyLinkNotice}</span>
          </div>
        )}

        {/* Initial loading skeleton */}
        {showSkeleton && (
          <div
            className="absolute inset-0 video-skeleton-surface flex flex-col items-center justify-center gap-2 text-[#4A3222]"
            aria-label={`Loading ${title}`}
          >
            <span className="font-mono text-xs tracking-wide opacity-80">
              Loading video…
            </span>
          </div>
        )}

        {/* Mid-playback buffering overlay */}
        {isLoaded && isBuffering && !hasError && (
          <div
            className="absolute inset-0 video-skeleton-overlay pointer-events-none flex items-center justify-center"
            aria-live="polite"
          >
            <span className="px-3 py-1 rounded bg-[#1C120B]/85 text-[#F4ECDD] font-mono text-xs">
              Buffering…
            </span>
          </div>
        )}

        {/* Synchronized custom WebVTT subtitle overlay */}
        {activeCueText && !hasError && !isNativeIosFullscreen && (
          <div
            className="absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-6 sm:right-6 flex justify-center pointer-events-none text-center z-10"
            aria-live="off"
          >
            <span className="portfolio-subtitle-cue font-body font-medium max-w-[92%]">
              {activeCueText}
            </span>
          </div>
        )}

        {/* Centered play button when loaded and paused */}
        {isLoaded && !isPlaying && !hasError && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label={`Play ${title}`}
            className="absolute inset-0 m-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#FBF6EA]/95 text-[#2B1D13] border border-[#2B1D13]/80 flex items-center justify-center hover:bg-[#F4ECDD] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#F0CF86] focus-visible:outline-offset-2"
          >
            <Play className="w-6 h-6 sm:w-7 sm:h-7 ml-0.5 fill-current" strokeWidth={1.5} />
          </button>
        )}

        {/* Visitor Error Overlay (no tokens, secrets, or sensitive URLs) */}
        {hasError && (
          <div
            role="alert"
            className="absolute inset-0 bg-[#2B1D13] text-[#F4ECDD] p-5 sm:p-7 flex flex-col items-center justify-center text-center gap-4 overflow-y-auto"
          >
            <AlertCircle className="w-7 h-7 text-[#D9772F] shrink-0" strokeWidth={1.75} />
            <div className="space-y-1.5 max-w-[34ch]">
              <p className="font-display font-semibold text-lg leading-snug text-[#FBF6EA]">
                Unable to play video
              </p>
              <p className="font-body text-sm leading-relaxed text-[#E2D5BE]">
                {visitorError}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleRetry}
                className="min-h-[40px] px-4 py-2 rounded-[6px] bg-[#FBF6EA] text-[#2B1D13] font-body text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#EBE0CB] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#F0CF86] focus-visible:outline-offset-2"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={2} />
                <span>Retry</span>
              </button>

              {isAdmin && diagnosticReport && (
                <button
                  type="button"
                  onClick={() => setShowDiagnostics((prev) => !prev)}
                  className="min-h-[40px] px-3 py-2 rounded-[6px] border border-[#F4ECDD]/35 text-[#F4ECDD] font-body text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#3A271A] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#F0CF86] focus-visible:outline-offset-2"
                >
                  <span>Diagnostics</span>
                  {showDiagnostics ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Autoplay restriction notice */}
      {autoplayNotice && !hasError && (
        <p className="text-xs text-[#7A3216] font-body px-1 text-left" role="status">
          {autoplayNotice}
        </p>
      )}

      {/* Administrator-only Diagnostics Drawer */}
      {hasError && isAdmin && showDiagnostics && diagnosticReport && (
        <div
          className="w-full rounded-[8px] bg-[#FBF6EA] border border-[rgba(122,50,22,0.28)] p-4 text-left font-body text-xs text-[#2B1D13] space-y-2"
          aria-label="Administrator video diagnostics"
        >
          <p className="font-mono text-[11px] font-semibold text-[#7A3216]">
            Administrator diagnostics
          </p>
          <dl className="grid grid-cols-1 gap-1.5 break-words">
            <div>
              <dt className="font-semibold text-[#6B5645] inline">Video title: </dt>
              <dd className="inline">{diagnosticReport.title}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#6B5645] inline">Source path: </dt>
              <dd className="inline font-mono text-[11px]">{diagnosticReport.sanitizedPath}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#6B5645] inline">HTTP status: </dt>
              <dd className="inline font-mono text-[11px]">{diagnosticReport.httpStatus}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#6B5645] inline">MediaError code: </dt>
              <dd className="inline font-mono text-[11px]">
                {diagnosticReport.mediaErrorCode} ({diagnosticReport.mediaErrorName})
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#6B5645] inline">MediaError message: </dt>
              <dd className="inline">{diagnosticReport.mediaErrorMessage}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#6B5645] inline">Network details: </dt>
              <dd className="inline">{diagnosticReport.networkDetails}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#6B5645] inline">Browser compatibility: </dt>
              <dd className="inline font-mono text-[11px]">
                {diagnosticReport.browserCompatibility}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#6B5645] inline">Timestamp: </dt>
              <dd className="inline font-mono text-[11px]">{diagnosticReport.timestampIso}</dd>
            </div>
            <div className="pt-1 border-t border-[rgba(74,50,34,0.16)]">
              <dt className="font-semibold text-[#7A3216] inline">Suggested action: </dt>
              <dd className="inline">{diagnosticReport.suggestedAction}</dd>
            </div>
          </dl>
        </div>
      )}

      {/* Subtitle status note (if a loaded track failed or is empty) */}
      {subtitleStatus && !hasError && (
        <p className="text-xs text-[#6B5645] font-body px-1 text-left" role="status">
          {subtitleStatus}
        </p>
      )}

      {/* Integrated Controls Bar directly below video */}
      <div
        className="portfolio-player-controls w-full rounded-[8px] bg-[#FBF6EA] border border-[rgba(74,50,34,0.2)] px-2.5 sm:px-3 py-2 flex flex-col gap-1.5"
        aria-busy={!hasMetadata && !hasError ? 'true' : undefined}
      >
        {!hasMetadata && !hasError ? (
          <div className="w-full flex items-center gap-2.5 py-1" aria-hidden="true">
            <div className="w-9 h-9 rounded-[6px] video-skeleton-surface shrink-0" />
            <div className="w-10 h-3 rounded video-skeleton-surface shrink-0" />
            <div className="flex-1 h-2 rounded video-skeleton-surface" />
            <div className="w-10 h-3 rounded video-skeleton-surface shrink-0" />
            <div className="w-9 h-9 rounded-[6px] video-skeleton-surface shrink-0" />
          </div>
        ) : (
          <>
            {/* Row 1: Seek timeline */}
            <div className="w-full flex items-center gap-2">
              <span className="portfolio-ctrl-text font-mono text-[11px] sm:text-xs font-medium text-[#2B1D13] tabular-nums min-w-[2.4rem] text-left shrink-0">
                {formattedCurrent}
              </span>

              <div className="flex-1 min-w-0 flex items-center">
                <input
                  type="range"
                  min={0}
                  max={safeDuration || 0}
                  step={0.1}
                  value={Math.min(currentTime, safeDuration || 0)}
                  disabled={controlsDisabled}
                  aria-label="Seek timeline"
                  aria-valuetext={`${formattedCurrent} of ${formattedTotal}`}
                  onPointerDown={handleSeekStart}
                  onPointerUp={handleSeekEnd}
                  onPointerCancel={handleSeekEnd}
                  onMouseDown={handleSeekStart}
                  onMouseUp={handleSeekEnd}
                  onTouchStart={handleSeekStart}
                  onTouchEnd={handleSeekEnd}
                  onBlur={handleSeekEnd}
                  onChange={handleSeekChange}
                  style={{ ['--progress' as string]: `${progressPct}%` }}
                  className="video-seek-input"
                />
              </div>

              <span className="portfolio-ctrl-muted font-mono text-[11px] sm:text-xs font-medium text-[#6B5645] tabular-nums min-w-[2.4rem] text-right shrink-0">
                {formattedTotal}
              </span>
            </div>

            {/* Row 2: Play/Pause, Mute & Volume, Speed, CC, Fullscreen */}
            <div className="w-full flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Play / Pause */}
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={controlsDisabled}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-10 h-10 rounded-[6px] bg-[#2E5F36] text-[#FBF6EA] hover:bg-[#234A2A] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" strokeWidth={1.75} />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5 fill-current" strokeWidth={1.75} />
                  )}
                </button>

                {/* Mute / Unmute */}
                <button
                  type="button"
                  onClick={toggleMute}
                  disabled={controlsDisabled}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  aria-pressed={isMuted}
                  className="portfolio-ctrl-btn w-10 h-10 rounded-[6px] border border-[rgba(74,50,34,0.2)] bg-[#F4ECDD] text-[#2B1D13] hover:bg-[#EBE0CB] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2"
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4" strokeWidth={1.9} />
                  ) : volume < 0.5 ? (
                    <Volume1 className="w-4 h-4" strokeWidth={1.9} />
                  ) : (
                    <Volume2 className="w-4 h-4" strokeWidth={1.9} />
                  )}
                </button>

                {/* Volume slider (hidden on very narrow portrait width to avoid crowding) */}
                {!isPortrait && (
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    disabled={controlsDisabled}
                    onChange={handleVolumeChange}
                    aria-label="Volume"
                    style={{ ['--vol-progress' as string]: `${volumeDisplayPct}%` }}
                    className="video-volume-input hidden sm:block"
                  />
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Playback Speed selector */}
                <div ref={speedMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setSpeedMenuOpen((prev) => !prev);
                      setCcMenuOpen(false);
                    }}
                    disabled={controlsDisabled}
                    aria-label={`Playback speed ${playbackRate}x`}
                    aria-expanded={speedMenuOpen}
                    aria-haspopup="menu"
                    className="portfolio-ctrl-btn h-10 px-2.5 rounded-[6px] border border-[rgba(74,50,34,0.2)] bg-[#F4ECDD] text-[#2B1D13] hover:bg-[#EBE0CB] disabled:opacity-45 disabled:cursor-not-allowed font-mono text-xs font-semibold tabular-nums inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2"
                  >
                    {playbackRate}x
                  </button>

                  {speedMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Playback speed options"
                      className="absolute bottom-full right-0 mb-2 w-28 rounded-[6px] bg-[#FBF6EA] border border-[rgba(74,50,34,0.25)] py-1 z-30 text-left text-[#2B1D13]"
                    >
                      {PLAYBACK_RATES.map((rate) => {
                        const selected = Math.abs(playbackRate - rate) < 0.01;
                        return (
                          <button
                            key={rate}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            onClick={() => handleSelectSpeed(rate)}
                            className={`w-full px-3 py-2 text-xs font-mono flex items-center justify-between hover:bg-[#EBE0CB] cursor-pointer ${
                              selected ? 'font-bold text-[#2E5F36]' : 'text-[#2B1D13]'
                            }`}
                          >
                            <span>{rate === 1 ? '1x Normal' : `${rate}x`}</span>
                            {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Closed Captions (CC) button & menu */}
                <div ref={ccMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setCcMenuOpen((prev) => !prev);
                      setSpeedMenuOpen(false);
                    }}
                    aria-label="Subtitles and closed captions"
                    aria-pressed={Boolean(activeTrack)}
                    aria-expanded={ccMenuOpen}
                    aria-haspopup="menu"
                    className={`h-10 px-2.5 rounded-[6px] border font-mono text-xs font-bold tracking-wide inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2 ${
                      activeTrack
                        ? 'bg-[#2E5F36] border-[#2E5F36] text-[#FBF6EA] hover:bg-[#234A2A]'
                        : 'portfolio-ctrl-btn border-[rgba(74,50,34,0.2)] bg-[#F4ECDD] text-[#2B1D13] hover:bg-[#EBE0CB]'
                    }`}
                  >
                    <span className={activeTrack ? 'underline underline-offset-2' : ''}>CC</span>
                  </button>

                  {ccMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Subtitle options"
                      className="absolute bottom-full right-0 mb-2 w-60 rounded-[6px] bg-[#FBF6EA] border border-[rgba(74,50,34,0.25)] py-1.5 z-30 text-left text-[#2B1D13]"
                    >
                      <p className="px-3 py-1 font-mono text-[11px] font-semibold text-[#6B5645] border-b border-[rgba(74,50,34,0.12)]">
                        Subtitles / CC
                      </p>

                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={activeTrackId === null}
                        onClick={() => {
                          setActiveTrackId(null);
                          setCcMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 text-xs font-body flex items-center justify-between hover:bg-[#EBE0CB] cursor-pointer"
                      >
                        <span>Off</span>
                        {activeTrackId === null && (
                          <Check className="w-3.5 h-3.5 text-[#2E5F36]" strokeWidth={2.2} />
                        )}
                      </button>

                      {allTracks.map((track) => {
                        const selected = activeTrackId === track.id;
                        return (
                          <button
                            key={track.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            onClick={() => {
                              setActiveTrackId(track.id);
                              setCcMenuOpen(false);
                            }}
                            className="w-full px-3 py-2 text-xs font-body flex items-center justify-between gap-2 hover:bg-[#EBE0CB] cursor-pointer"
                          >
                            <span className="text-left break-words">{track.label}</span>
                            {selected && (
                              <Check className="w-3.5 h-3.5 text-[#2E5F36] shrink-0" strokeWidth={2.2} />
                            )}
                          </button>
                        );
                      })}

                      {allTracks.length === 0 && (
                        <p className="px-3 py-2 text-[11px] leading-relaxed text-[#6B5645] border-t border-[rgba(74,50,34,0.12)]">
                          No published subtitle file is attached to this video yet. Automatic transcription requires a configured speech-to-text backend.
                        </p>
                      )}

                      <div className="pt-1 mt-1 border-t border-[rgba(74,50,34,0.12)]">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            fileInputRef.current?.click();
                          }}
                          className="w-full px-3 py-2 text-xs font-body font-medium text-[#7A3216] flex items-center gap-2 hover:bg-[#EBE0CB] cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                          <span>Load local .vtt file</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Fullscreen button */}
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  aria-label={isAnyFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  aria-pressed={isAnyFullscreen}
                  className="portfolio-ctrl-btn w-10 h-10 rounded-[6px] border border-[rgba(74,50,34,0.2)] bg-[#F4ECDD] text-[#2B1D13] hover:bg-[#EBE0CB] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2"
                >
                  {isAnyFullscreen ? (
                    <Minimize className="w-4 h-4" strokeWidth={1.9} />
                  ) : (
                    <Maximize className="w-4 h-4" strokeWidth={1.9} />
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
