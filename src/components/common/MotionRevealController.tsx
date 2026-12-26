/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const REVEAL_SELECTOR = '.motion-reveal, .motion-reveal-opacity, .motion-reveal-clip';

/**
 * Zero-DOM global controller for one-time viewport scroll reveals across all routes.
 *
 * Safety invariants:
 * - Adds `html.motion-ready` only once JS is active, so content stays 100% visible if JS fails.
 * - Immediately reveals all targets when `prefers-reduced-motion: reduce` is enabled.
 * - Uses a single shared IntersectionObserver (`once: true`) with clean teardown on route change.
 * - Also marks elements already in (or above) the viewport on mount and observes late-mounted
 *   async content (e.g., Supabase-loaded articles, banners, team cards) via MutationObserver.
 */
export const MotionRevealController: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const root = document.documentElement;
    root.classList.add('motion-ready');

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const revealElement = (el: Element) => {
      el.classList.add('is-revealed');
    };

    const revealAllImmediately = () => {
      document.querySelectorAll(REVEAL_SELECTOR).forEach(revealElement);
    };

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      revealAllImmediately();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight * 0.96) {
            revealElement(entry.target);
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.06,
        rootMargin: '0px 0px -24px 0px',
      }
    );

    const registerElements = (scope: ParentNode = document) => {
      const nodes = scope.querySelectorAll(REVEAL_SELECTOR);
      const vh = window.innerHeight || 900;

      nodes.forEach((el) => {
        if (el.classList.contains('is-revealed')) return;
        const rect = el.getBoundingClientRect();
        // Immediately animate elements already in or above the visible viewport
        if (rect.top < vh * 0.96 && rect.bottom > 0) {
          revealElement(el);
        } else {
          observer.observe(el);
        }
      });
    };

    // Initial sweep after PageTransition mounts current route
    const rafId = window.requestAnimationFrame(() => {
      registerElements(document);
    });

    // Catch asynchronously rendered content (e.g., Supabase articles & team cards)
    let mutationObserver: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.addedNodes.length === 0) continue;
          mutation.addedNodes.forEach((node) => {
            if (node instanceof Element) {
              if (node.matches(REVEAL_SELECTOR) && !node.classList.contains('is-revealed')) {
                const rect = node.getBoundingClientRect();
                if (rect.top < (window.innerHeight || 900) * 0.96) {
                  revealElement(node);
                } else {
                  observer.observe(node);
                }
              }
              registerElements(node);
            }
          });
        }
      });

      mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
      });
    }

    // Also sweep newly added reveals shortly after route transition settles
    const settleTimer = window.setTimeout(() => {
      registerElements(document);
    }, 420);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      observer.disconnect();
      mutationObserver?.disconnect();
    };
  }, [pathname]);

  return null;
};
