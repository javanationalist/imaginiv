/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';

interface ArticleReadingProgressBarProps {
  targetSelector?: string;
}

/**
 * ArticleReadingProgressBar
 * Restrained 2px editorial reading progress line pinned directly beneath the sticky header.
 */
export const ArticleReadingProgressBar: React.FC<ArticleReadingProgressBarProps> = ({
  targetSelector = '#article-manuscript',
}) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let ticking = false;

    const updateProgress = () => {
      const articleEl = document.querySelector(targetSelector) as HTMLElement | null;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const windowHeight = window.innerHeight;

      if (articleEl) {
        const rect = articleEl.getBoundingClientRect();
        const articleDocTop = scrollTop + rect.top;
        const articleHeight = rect.height;

        const startPoint = Math.max(0, articleDocTop - 80);
        const endPoint = Math.max(
          startPoint + 1,
          articleDocTop + articleHeight - windowHeight * 0.6
        );
        const scrollDistance = endPoint - startPoint;

        if (scrollTop < startPoint) {
          setProgress(0);
        } else if (scrollTop >= endPoint) {
          setProgress(100);
        } else {
          const current = scrollTop - startPoint;
          const pct = Math.min(100, Math.max(0, (current / scrollDistance) * 100));
          setProgress(Math.round(pct));
        }
      } else {
        const docHeight = document.documentElement.scrollHeight - windowHeight;
        if (docHeight > 0) {
          const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
          setProgress(Math.round(pct));
        }
      }

      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(updateProgress);
        ticking = true;
      }
    };

    updateProgress();
    const timer = setTimeout(updateProgress, 350);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [targetSelector]);

  return (
    <div
      role="progressbar"
      aria-label="Article reading progress"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      className="fixed top-14 sm:top-16 left-0 right-0 z-[45] w-full pointer-events-none select-none"
    >
      <div className="relative w-full h-[2px] bg-[#DFD2BD]/60">
        <div
          className="h-full bg-[#9A3B16] transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};
