/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

export interface VideoPlayerProps {
  src: string;
  title: string;
  expectedRatio: string;
}

const SINGLE_PLAY_EVENT = 'imaginiv:portfolio-video-play';

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  const totalSeconds = Math.floor(seconds);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function parseRatioValue(ratio: string): number | null {
  const parts = ratio.split('/').map((part) => Number.parseFloat(part.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[0] > 0 && parts[1] > 0) {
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
}) => {
  const instanceId = useId();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isSeekingRef = useRef(false);
  const isLoadedRef = useRef(false);

  const [isLoaded, setIsLoaded] = useState(false);
  const [hasMetadata, setHasMetadata] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [hasError, setHasError] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(NaN);

  const [aspectRatio, setAspectRatio] = useState(expectedRatio);
  const [isPortrait, setIsPortrait] = useState(() => isPortraitRatioString(expectedRatio));

  // Keep each player instance independently anchored to its own expectedRatio prop
  useEffect(() => {
    setAspectRatio(expectedRatio);
    setIsPortrait(isPortraitRatioString(expectedRatio));
  }, [expectedRatio]);

  // Keep native video element muted state synced with default muted = true
  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.muted = true;
    }
  }, [src]);

  // Attach native video event listeners and coordinate single-playback across instances
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setHasMetadata(true);
      if (Number.isFinite(video.duration)) {
        setDuration(video.duration);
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
    };

    const handleWaiting = () => {
      if (isLoadedRef.current) {
        setIsBuffering(true);
      }
    };

    const handleCanPlay = () => {
      setIsBuffering(false);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      window.dispatchEvent(
        new CustomEvent(SINGLE_PLAY_EVENT, { detail: { instanceId } })
      );
    };

    const handlePlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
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

    const handleEnded = () => {
      video.currentTime = 0;
      setCurrentTime(0);
      setIsPlaying(false);
    };

    const handleError = () => {
      isLoadedRef.current = false;
      setHasError(true);
      setIsLoaded(false);
      setHasMetadata(false);
      setIsBuffering(false);
      setIsPlaying(false);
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
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);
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
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
      window.removeEventListener(SINGLE_PLAY_EVENT, handleOtherVideoPlay);
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
    };
  }, [instanceId, src]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || hasError) return;

    if (video.paused || video.ended) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setIsPlaying(false);
        });
      }
    } else {
      video.pause();
    }
  }, [hasError]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video || hasError) return;

    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  }, [hasError]);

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
    setIsLoaded(false);
    setHasMetadata(false);
    setIsBuffering(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(NaN);
    video.muted = isMuted;
    video.load();
  };

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const progressPct = safeDuration > 0 ? Math.min(100, Math.max(0, (currentTime / safeDuration) * 100)) : 0;
  const showSkeleton = !isLoaded && !hasError;
  const formattedCurrent = formatTime(currentTime);
  const formattedTotal = formatTime(duration);
  const controlsDisabled = hasError || !hasMetadata;

  const numericRatio = parseRatioValue(aspectRatio) ?? (isPortrait ? 9 / 16 : 16 / 9);

  return (
    <div
      className={
        isPortrait
          ? 'w-full max-w-[360px] mx-auto flex flex-col gap-3'
          : 'w-full max-w-[960px] mx-auto flex flex-col gap-3'
      }
    >
      {/* Video Frame */}
      <div
        className={`relative rounded-[20px] overflow-hidden bg-[#2B1D13] w-full ${
          isPortrait ? 'mx-auto' : ''
        }`}
        style={{
          aspectRatio,
          ...(isPortrait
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
          preload="metadata"
          playsInline
          muted
          aria-label={title}
          onClick={togglePlay}
          className={`w-full h-full object-contain block bg-[#2B1D13] cursor-pointer ${
            hasError ? 'invisible' : 'visible'
          }`}
        />

        {/* Initial loading skeleton */}
        {showSkeleton && (
          <div
            className="absolute inset-0 video-skeleton-surface flex items-center justify-center"
            aria-label={`Loading ${title}`}
          />
        )}

        {/* Subtle buffering shimmer overlay while controls remain usable */}
        {isLoaded && isBuffering && !hasError && (
          <div
            className="absolute inset-0 video-skeleton-overlay pointer-events-none"
            aria-hidden="true"
          />
        )}

        {/* Centered large round play button when loaded and paused */}
        {isLoaded && !isPlaying && !hasError && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Play"
            className="absolute inset-0 m-auto w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full bg-[#FBF6EA]/95 text-[#2B1D13] border-2 border-[#2B1D13] flex items-center justify-center hover:scale-105 active:scale-95 transition-transform duration-150 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#F0CF86] focus-visible:outline-offset-2"
          >
            <svg
              className="w-7 h-7 sm:w-8 sm:h-8 ml-0.5"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
            </svg>
          </button>
        )}

        {/* Error state inside frame */}
        {hasError && (
          <div className="absolute inset-0 bg-[#2B1D13] text-[#F4ECDD] p-6 flex flex-col items-center justify-center text-center gap-4">
            <p className="font-body text-base font-medium max-w-[30ch]">
              This video couldn’t be loaded.
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#FBF6EA] text-[#2B1D13] font-body text-sm font-semibold hover:bg-[#EBE0CB] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#F0CF86] focus-visible:outline-offset-2"
            >
              Try again
            </button>
          </div>
        )}
      </div>

      {/* Controls Bar directly below video */}
      <div
        className="w-full rounded-[14px] bg-[#FBF6EA] border border-[rgba(122,50,22,0.18)] px-2.5 sm:px-3.5 py-2 flex items-center gap-2 sm:gap-3"
        aria-busy={!hasMetadata && !hasError ? 'true' : undefined}
      >
        {!hasMetadata && !hasError ? (
          <div className="w-full flex items-center gap-3 py-1.5" aria-hidden="true">
            <div className="w-10 h-10 rounded-full video-skeleton-surface shrink-0" />
            <div className="w-10 h-3.5 rounded-full video-skeleton-surface shrink-0" />
            <div className="flex-1 h-2.5 rounded-full video-skeleton-surface" />
            <div className="w-10 h-3.5 rounded-full video-skeleton-surface shrink-0" />
            <div className="w-10 h-10 rounded-full video-skeleton-surface shrink-0" />
          </div>
        ) : (
          <>
            {/* Play / Pause Button */}
            <button
              type="button"
              onClick={togglePlay}
              disabled={controlsDisabled}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-11 h-11 rounded-full bg-[#2E5F36] text-[#FBF6EA] hover:bg-[#234A2A] disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2"
            >
              {isPlaying ? (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6.5" y="5" width="4" height="14" rx="1" />
                  <rect x="13.5" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg className="w-5 h-5 ml-0.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
                </svg>
              )}
            </button>

            {/* Current Time */}
            <span className="font-mono text-xs sm:text-sm font-medium text-[#2B1D13] tabular-nums min-w-[2.75rem] text-center shrink-0">
              {formattedCurrent}
            </span>

            {/* Seek Bar */}
            <div className="flex-1 min-w-0 flex items-center">
              <input
                type="range"
                min={0}
                max={safeDuration || 0}
                step={0.1}
                value={Math.min(currentTime, safeDuration || 0)}
                disabled={controlsDisabled}
                aria-label="Seek"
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

            {/* Total Duration */}
            <span className="font-mono text-xs sm:text-sm font-medium text-[#6B5645] tabular-nums min-w-[2.75rem] text-center shrink-0">
              {formattedTotal}
            </span>

            {/* Mute / Unmute Button */}
            <button
              type="button"
              onClick={toggleMute}
              disabled={controlsDisabled}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              aria-pressed={isMuted}
              className="w-11 h-11 rounded-full border border-[rgba(122,50,22,0.22)] bg-[#F4ECDD] text-[#2B1D13] hover:bg-[#EBE0CB] disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2"
            >
              {isMuted ? (
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
