/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';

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

export interface ScrollHintProps {
  onExploreDirectory?: () => void;
}

export const ScrollHint: React.FC<ScrollHintProps> = ({ onExploreDirectory }) => {
  const [isVisible, setIsVisible] = useState(false);
  const hiddenByStateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isDismissedInSession()) {
      hiddenByStateRef.current = true;
      return;
    }

    const directoryEl = document.getElementById('directory');

    if (window.scrollY > 120 || isElementInViewport(directoryEl)) {
      hiddenByStateRef.current = true;
      return;
    }

    let cancelled = false;
    let showTimer: number | null = null;

    const hideHint = () => {
      if (showTimer !== null) {
        window.clearTimeout(showTimer);
        showTimer = null;
      }
      hiddenByStateRef.current = true;
      setIsVisible(false);
    };

    const handleScroll = () => {
      if (window.scrollY > 120) {
        hideHint();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (directoryEl && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              hideHint();
              break;
            }
          }
        },
        { threshold: 0.01 }
      );
      observer.observe(directoryEl);
    }

    showTimer = window.setTimeout(() => {
      if (cancelled || hiddenByStateRef.current) return;
      const latestDirectoryEl = document.getElementById('directory');
      if (window.scrollY > 120 || isElementInViewport(latestDirectoryEl)) {
        hideHint();
        return;
      }
      setIsVisible(true);
    }, 600);

    return () => {
      cancelled = true;
      if (showTimer !== null) {
        window.clearTimeout(showTimer);
      }
      window.removeEventListener('scroll', handleScroll);
      observer?.disconnect();
    };
  }, []);

  const handleDismiss = () => {
    markDismissedInSession();
    hiddenByStateRef.current = true;
    setIsVisible(false);
  };

  const handleExploreClick = () => {
    hiddenByStateRef.current = true;
    setIsVisible(false);

    if (onExploreDirectory) {
      onExploreDirectory();
      return;
    }

    const directoryEl = document.getElementById('directory');
    if (directoryEl) {
      const headerEl = document.getElementById('header');
      const headerHeight = headerEl ? headerEl.offsetHeight : 64;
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

  if (!isVisible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      onKeyDown={handleKeyDown}
      className="fixed left-1/2 -translate-x-1/2 bottom-[calc(24px+env(safe-area-inset-bottom,0px))] z-40 w-max max-w-[min(92vw,420px)]"
    >
      <div className="scroll-hint-enter bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-[10px] shadow-[0_6px_18px_rgba(43,29,19,0.10)] flex items-center gap-1 pl-3.5 pr-1 py-1">
        <button
          type="button"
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
