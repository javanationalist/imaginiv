/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';

export type SmartImageErrorVariant = 'full' | 'compact' | 'inline';

export interface SmartImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'onLoad' | 'onError'> {
  wrapperClassName?: string;
  skeletonClassName?: string;
  errorVariant?: SmartImageErrorVariant;
  allowRetry?: boolean;
  showErrorLabel?: boolean;
  suppressErrorGraphic?: boolean;
  onLoad?: (event: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  onError?: (event: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  onDecodeComplete?: () => void;
  onLoadError?: () => void;
}

/**
 * Subtle, friendly cloud-themed failed-to-load illustration matching Imaginiv's
 * warm cream & bark editorial identity. Strictly contained within its parent box.
 */
export const CloudImageError: React.FC<{
  alt?: string;
  variant?: SmartImageErrorVariant;
  allowRetry?: boolean;
  showLabel?: boolean;
  onRetry?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}> = ({
  alt,
  variant = 'full',
  allowRetry = false,
  showLabel = true,
  onRetry,
}) => {
  const isCompact = variant === 'compact';
  const label = alt?.trim() ? `Image unavailable: ${alt}` : 'Image could not be loaded';

  return (
    <div
      role="img"
      aria-label={label}
      className={`smart-image-error absolute inset-0 w-full h-full flex flex-col items-center justify-center bg-[#EFE6D5] text-[#6B5645] select-none overflow-hidden ${
        isCompact ? 'p-1.5 gap-1' : 'p-4 gap-2.5 text-center'
      }`}
    >
      <svg
        viewBox="0 0 120 76"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`smart-cloud-float shrink-0 ${
          isCompact ? 'w-7 h-5' : variant === 'inline' ? 'w-12 h-8' : 'w-16 h-11 sm:w-20 sm:h-13'
        }`}
      >
        {/* Soft horizon shadow */}
        <ellipse cx="60" cy="67" rx="34" ry="4" fill="#DDD0B8" className="smart-cloud-shadow" />
        {/* Main warm parchment cloud */}
        <path
          d="M32 54h55c10.5 0 19-7.8 19-17.5 0-9-7.3-16.4-16.6-17.4C86.7 9.6 77.7 3 67 3c-11.2 0-20.6 7.5-22.8 17.6A16.5 16.5 0 0 0 38 19.5c-8.6 0-15.7 6.3-16.5 14.3C14.8 35.6 10 41.3 10 48c0 3.3 2.7 6 6 6h16Z"
          fill="#FBF6EA"
          stroke="#B59F82"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Subtle inner highlight puff */}
        <path
          d="M49 23c1.6-6.2 7.5-10.8 14.5-10.8 6.4 0 11.8 3.8 14 9.1"
          stroke="#E5D7BF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Gentle terracotta dot accent (missing signal) */}
        <line x1="54" y1="36" x2="66" y2="48" stroke="#A34A1A" strokeWidth="2.2" strokeLinecap="round" opacity="0.72" />
        <line x1="66" y1="36" x2="54" y2="48" stroke="#A34A1A" strokeWidth="2.2" strokeLinecap="round" opacity="0.72" />
        {/* Subtle drifting raindrop dots */}
        <circle cx="42" cy="60" r="1.8" fill="#B59F82" className="smart-cloud-drop" />
        <circle cx="60" cy="62" r="1.8" fill="#B59F82" className="smart-cloud-drop smart-cloud-drop-delay" />
        <circle cx="78" cy="60" r="1.8" fill="#B59F82" className="smart-cloud-drop smart-cloud-drop-delay-2" />
      </svg>

      {!isCompact && showLabel && (
        <span className="font-body text-[11px] sm:text-xs font-medium text-[#6B5645] leading-snug max-w-[22ch]">
          Unable to load image
        </span>
      )}

      {!isCompact && allowRetry && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[rgba(74,50,34,0.22)] bg-[#FBF6EA] hover:bg-[#FFFFFF] text-[11px] font-body font-semibold text-[#4A3222] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2"
        >
          <RotateCcw className="w-3 h-3" strokeWidth={2} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
};

/**
 * Reusable image component providing:
 * 1. Immediate warm-cream CSS shimmer skeleton matching container dimensions.
 * 2. Hidden <img> until fully loaded AND decoded (`img.decode()`).
 * 3. Smooth opacity reveal once decoded (respects prefers-reduced-motion).
 * 4. Subtle animated cloud failed-to-load illustration (never broken browser icon).
 */
export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  skeletonClassName = '',
  errorVariant = 'full',
  allowRetry = false,
  showErrorLabel = true,
  suppressErrorGraphic = false,
  onLoad,
  onError,
  onDecodeComplete,
  onLoadError,
  style,
  loading = 'lazy',
  decoding = 'async',
  ...rest
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const mountedRef = useRef(true);
  const activeAttemptRef = useRef(0);

  const [retryCount, setRetryCount] = useState(0);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(() =>
    src ? 'loading' : 'error'
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const decodeElement = useCallback(
    async (img: HTMLImageElement, attemptId: number) => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          if (!mountedRef.current || activeAttemptRef.current !== attemptId) return;
          if (img.naturalWidth === 0) {
            setStatus('error');
            onLoadError?.();
            return;
          }
        }
      }

      if (!mountedRef.current || activeAttemptRef.current !== attemptId) return;
      if (img.naturalWidth > 0) {
        setStatus('loaded');
        onDecodeComplete?.();
      } else {
        setStatus('error');
        onLoadError?.();
      }
    },
    [onDecodeComplete, onLoadError]
  );

  // Handle src changes and already-cached complete images without unnecessary flashing
  useLayoutEffect(() => {
    activeAttemptRef.current += 1;
    const attemptId = activeAttemptRef.current;

    if (!src) {
      setStatus('error');
      return;
    }

    const img = imgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 0) {
        void decodeElement(img, attemptId);
      } else {
        setStatus('error');
      }
      return;
    }

    setStatus('loading');
  }, [src, retryCount, decodeElement]);

  const handleLoad = (event: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const attemptId = activeAttemptRef.current;
    onLoad?.(event);
    void decodeElement(event.currentTarget, attemptId);
  };

  const handleError = (event: React.SyntheticEvent<HTMLImageElement, Event>) => {
    onError?.(event);
    setStatus('error');
    onLoadError?.();
  };

  const handleRetry = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setStatus('loading');
    setRetryCount((prev) => prev + 1);
  };

  const isInlineFlow = errorVariant === 'inline';

  return (
    <div
      className={`smart-image-wrapper relative overflow-hidden ${
        isInlineFlow ? 'w-full min-h-[140px]' : 'w-full h-full'
      } ${wrapperClassName}`}
      aria-busy={status === 'loading' ? 'true' : undefined}
    >
      {/* Warm cream editorial skeleton while loading & decoding */}
      {status === 'loading' && (
        <div
          aria-hidden="true"
          className={`smart-image-skeleton absolute inset-0 w-full h-full ${skeletonClassName}`}
        />
      )}

      {/* Actual image element — kept hidden until loaded AND decoded */}
      {src && status !== 'error' && (
        <img
          key={`${src}-${retryCount}`}
          ref={imgRef}
          src={src}
          alt={alt}
          loading={loading}
          decoding={decoding}
          onLoad={handleLoad}
          onError={handleError}
          style={style}
          className={`${className} transition-opacity duration-300 ease-out ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
          {...rest}
        />
      )}

      {/* Subtle animated cloud failed-to-load illustration */}
      {status === 'error' && !suppressErrorGraphic && (
        <CloudImageError
          alt={alt}
          variant={errorVariant}
          allowRetry={allowRetry}
          showLabel={showErrorLabel}
          onRetry={handleRetry}
        />
      )}
    </div>
  );
};
