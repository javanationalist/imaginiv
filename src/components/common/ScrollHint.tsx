/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

const DISMISS_STORAGE_KEY = 'imaginiv_scroll_hint_dismissed';

function isDismissedInSession(): boolean {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    }
  } catch {
    // Ignore storage access errors in private/restricted browsers
  }
  return false;
}

function markDismissedInSession(): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    }
  } catch {
    // Ignore storage access errors in private/restricted browsers
  }
}

function isElementInViewport(el: HTMLElement | null): boolean {
  if (!el || typeof window === 'undefined') return false;
  const rect = el.getBoundingClientRect();
  return rect.top < window.innerHeight && rect.bottom > 0;
}

function isMobileMenuOpen(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.getElementById('mobile-navigation-drawer')) return true;
  const toggleBtn = document.querySelector('#header button[aria-expanded]');
  return toggleBtn?.getAttribute('aria-expanded') === 'true';
}

function measureVisibleHeaderBottom(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 64;
  const headerEl = document.getElementById('header');
  if (!headerEl) {
    return window.innerWidth >= 640 ? 64 : 56;
  }
  const rect = headerEl.getBoundingClientRect();
  if (rect.height <= 0) {
    return window.innerWidth >= 640 ? 64 : 56;
  }
  return Math.max(0, Math.min(rect.height, rect.bottom));
}

export interface ScrollHintProps {
  onExploreDirectory?: () => void;
}

export const ScrollHint: React.FC<ScrollHintProps> = ({ onExploreDirectory }) => {
  const [isMounted, setIsMounted] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const hiddenByStateRef = useRef(false);
  const isMountedRef = useRef(false);
  const isExitingRef = useRef(false);
  const delayElapsedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  isMountedRef.current = isMounted;

  const syncHeaderHeightVar = () => {
    if (typeof document === 'undefined') return;
    const headerBottom = Math.round(measureVisibleHeaderBottom());
    document.documentElement.style.setProperty('--header-height', `${headerBottom}px`);
  };

  const syncCollisionOffset = () => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    const headerBottom = measureVisibleHeaderBottom();
    const baseTop = headerBottom + 12;
    const hintRect = container.getBoundingClientRect();
    const hintHeight = hintRect.height || 56;
    const hintWidth = hintRect.width || Math.min(window.innerWidth * 0.92, 420);
    const hintLeft = (window.innerWidth - hintWidth) / 2;
    const hintRight = hintLeft + hintWidth;

    let extraOffset = 0;

    const candidates = document.querySelectorAll<HTMLElement>(
      '[aria-label="Breadcrumb"], [data-map-control], [data-status-badge], #explore-directory-btn'
    );

    candidates.forEach((el) => {
      if (el.closest('#header') || el.closest('#scroll-hint-container')) return;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return;
      }
      if (style.position !== 'fixed' && style.position !== 'sticky') {
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const overlapsHorizontally = rect.left < hintRight && rect.right > hintLeft;
      const overlapsVertically = rect.bottom > baseTop - 4 && rect.top < baseTop + hintHeight;

      if (overlapsHorizontally && overlapsVertically) {
        const needed = Math.ceil(rect.bottom + 12 - baseTop);
        if (needed > extraOffset) {
          extraOffset = needed;
        }
      }
    });

    container.style.setProperty('--scroll-hint-collision-offset', `${extraOffset}px`);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    syncHeaderHeightVar();

    let cancelled = false;
    let showTimer: number | null = null;

    const clearTimers = () => {
      if (showTimer !== null) {
        window.clearTimeout(showTimer);
        showTimer = null;
      }
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };

    const startExit = (immediate = false) => {
      if (showTimer !== null) {
        window.clearTimeout(showTimer);
        showTimer = null;
      }
      if (!isMountedRef.current) return;

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (immediate || prefersReduced) {
        if (exitTimerRef.current !== null) {
          window.clearTimeout(exitTimerRef.current);
          exitTimerRef.current = null;
        }
        isExitingRef.current = false;
        setIsExiting(false);
        setIsMounted(false);
        return;
      }

      if (isExitingRef.current) return;
      isExitingRef.current = true;
      setIsExiting(true);

      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        isExitingRef.current = false;
        if (!cancelled) {
          setIsMounted(false);
          setIsExiting(false);
        }
      }, 150);
    };

    const tryMountIfEligible = () => {
      if (
        cancelled ||
        hiddenByStateRef.current ||
        isDismissedInSession() ||
        isMobileMenuOpen() ||
        !delayElapsedRef.current
      ) {
        return;
      }
      const directoryEl = document.getElementById('directory');
      if (window.scrollY > 120 || isElementInViewport(directoryEl)) {
        hiddenByStateRef.current = true;
        return;
      }
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      isExitingRef.current = false;
      setIsExiting(false);
      setIsMounted(true);
    };

    const hidePermanentlyForVisit = () => {
      hiddenByStateRef.current = true;
      startExit(false);
    };

    const headerEl = document.getElementById('header');
    let headerResizeObserver: ResizeObserver | null = null;
    if (headerEl && typeof ResizeObserver !== 'undefined') {
      headerResizeObserver = new ResizeObserver(() => {
        syncHeaderHeightVar();
        syncCollisionOffset();
      });
      headerResizeObserver.observe(headerEl);
    }

    let menuMutationObserver: MutationObserver | null = null;
    if (headerEl && typeof MutationObserver !== 'undefined') {
      menuMutationObserver = new MutationObserver(() => {
        if (isMobileMenuOpen()) {
          startExit(true);
        } else {
          tryMountIfEligible();
        }
      });
      menuMutationObserver.observe(headerEl, {
        attributes: true,
        attributeFilter: ['aria-expanded'],
        childList: true,
        subtree: true,
      });
    }

    const handleResize = () => {
      syncHeaderHeightVar();
      syncCollisionOffset();
    };
    window.addEventListener('resize', handleResize, { passive: true });

    if (isDismissedInSession()) {
      hiddenByStateRef.current = true;
      return () => {
        cancelled = true;
        clearTimers();
        headerResizeObserver?.disconnect();
        menuMutationObserver?.disconnect();
        window.removeEventListener('resize', handleResize);
      };
    }

    const directoryEl = document.getElementById('directory');

    if (window.scrollY > 120 || isElementInViewport(directoryEl)) {
      hiddenByStateRef.current = true;
      return () => {
        cancelled = true;
        clearTimers();
        headerResizeObserver?.disconnect();
        menuMutationObserver?.disconnect();
        window.removeEventListener('resize', handleResize);
      };
    }

    const handleScroll = () => {
      syncHeaderHeightVar();
      if (window.scrollY > 120) {
        hidePermanentlyForVisit();
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    let directoryObserver: IntersectionObserver | null = null;
    if (directoryEl && typeof IntersectionObserver !== 'undefined') {
      directoryObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              hidePermanentlyForVisit();
              break;
            }
          }
        },
        { threshold: 0.01 }
      );
      directoryObserver.observe(directoryEl);
    }

    showTimer = window.setTimeout(() => {
      showTimer = null;
      delayElapsedRef.current = true;
      tryMountIfEligible();
    }, 600);

    return () => {
      cancelled = true;
      clearTimers();
      headerResizeObserver?.disconnect();
      menuMutationObserver?.disconnect();
      directoryObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useLayoutEffect(() => {
    if (!isMounted) return;
    syncHeaderHeightVar();
    syncCollisionOffset();
  }, [isMounted]);

  const triggerDismissalExit = () => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      isExitingRef.current = false;
      setIsExiting(false);
      setIsMounted(false);
      return;
    }

    if (isExitingRef.current) return;
    isExitingRef.current = true;
    setIsExiting(true);

    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      isExitingRef.current = false;
      setIsMounted(false);
      setIsExiting(false);
    }, 150);
  };

  const handleDismiss = () => {
    markDismissedInSession();
    hiddenByStateRef.current = true;
    triggerDismissalExit();
  };

  const handleExploreClick = () => {
    hiddenByStateRef.current = true;
    triggerDismissalExit();

    if (onExploreDirectory) {
      onExploreDirectory();
      return;
    }

    const directoryEl = document.getElementById('directory');
    if (directoryEl) {
      const headerHeight = measureVisibleHeaderBottom();
      const targetY = Math.max(
        0,
        window.pageYOffset + directoryEl.getBoundingClientRect().top - headerHeight - 16
      );
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: targetY,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      handleDismiss();
    }
  };

  if (!isMounted) {
    return null;
  }

  return (
    <div
      id="scroll-hint-container"
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-hidden={isExiting ? true : undefined}
      onKeyDown={handleKeyDown}
      className={`scroll-hint-position ${isExiting ? 'pointer-events-none' : ''}`}
    >
      <div
        className={`${
          isExiting ? 'scroll-hint-exit' : 'scroll-hint-enter'
        } bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-[10px] shadow-[0_6px_18px_rgba(43,29,19,0.10)] flex items-center gap-1 pl-3.5 pr-1 py-1`}
      >
        <button
          type="button"
          tabIndex={isExiting ? -1 : undefined}
          onClick={handleExploreClick}
          className="min-h-[44px] min-w-0 flex-1 inline-flex items-center gap-2.5 py-2 pr-1 text-left font-body font-medium text-[15px] sm:text-base text-[#2B1D13] leading-snug rounded-[6px] cursor-pointer hover:text-[#A34A1A] transition-colors focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2"
        >
          <svg
            className="scroll-hint-arrow w-4 h-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 5v14" />
            <path d="m19 12-7 7-7-7" />
          </svg>
          <span className="whitespace-normal break-words">
            Scroll down to explore the Directory.
          </span>
        </button>

        <button
          type="button"
          tabIndex={isExiting ? -1 : undefined}
          onClick={handleDismiss}
          aria-label="Dismiss hint"
          className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-[6px] text-[#6B5645] hover:text-[#2B1D13] hover:bg-[#EBE0CB]/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
};
