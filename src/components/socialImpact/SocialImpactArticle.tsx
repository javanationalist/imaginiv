/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SOCIAL_IMPACT_CONTENT,
  LOCKED_PROPOSED_LABEL,
  normalizeSocialImpactContent,
} from '../../data/socialImpactDefault';
import { SocialImpactContent } from '../../types';

export interface SocialImpactArticleProps {
  content: SocialImpactContent;
  previewMode?: boolean;
}

interface SectionMeta {
  id: string;
  number: string;
  heading: string;
}

const InfoCircleIcon: React.FC = () => (
  <svg
    className="w-5 h-5 text-[#6B5645] shrink-0 mt-0.5"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <line x1="12" y1="11" x2="12" y2="16" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
);

const LinkIcon: React.FC = () => (
  <svg
    className="w-4 h-4 shrink-0"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);

const usePrefersReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
};

/**
 * Editorial "field guide" presentation of the Social Impact CSR proposal.
 * Shared between the public /social-impact route and the admin Preview tab.
 * All editable strings render as escaped JSX plain text.
 */
export const SocialImpactArticle: React.FC<SocialImpactArticleProps> = ({
  content,
  previewMode = false,
}) => {
  const safeContent = useMemo(() => normalizeSocialImpactContent(content), [content]);
  const noticeText =
    safeContent.header.notice.trim() || DEFAULT_SOCIAL_IMPACT_CONTENT.header.notice;
  const reducedMotion = usePrefersReducedMotion();

  const sections: SectionMeta[] = useMemo(
    () => [
      { id: 'commitment', number: '01', heading: safeContent.commitment.heading },
      { id: 'program', number: '02', heading: safeContent.program.heading },
      { id: 'objectives', number: '03', heading: safeContent.objectives.heading },
      { id: 'activities', number: '04', heading: safeContent.activities.heading },
      { id: 'impact', number: '05', heading: safeContent.impact.heading },
      { id: 'sdgs', number: '06', heading: safeContent.sdgs.heading },
      { id: 'sustainability', number: '07', heading: safeContent.sustainability.heading },
    ],
    [safeContent]
  );

  // Interaction 1: Section index with scrollspy
  const [activeSectionId, setActiveSectionId] = useState<string>('commitment');
  const mobileBarRef = useRef<HTMLDivElement | null>(null);
  const mobileChipRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  useEffect(() => {
    if (previewMode || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return;
    }

    const sectionEls = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);

    if (sectionEls.length === 0) return;

    const visibleRatios = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visibleRatios.set(entry.target.id, entry.intersectionRatio);
          } else {
            visibleRatios.delete(entry.target.id);
          }
        }

        if (visibleRatios.size > 0) {
          for (const sec of sections) {
            if (visibleRatios.has(sec.id)) {
              setActiveSectionId(sec.id);
              break;
            }
          }
        }
      },
      {
        rootMargin: '-20% 0px -55% 0px',
        threshold: [0, 0.15, 0.4, 0.75],
      }
    );

    sectionEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections, previewMode]);

  useEffect(() => {
    if (previewMode) return;
    const chip = mobileChipRefs.current[activeSectionId];
    const bar = mobileBarRef.current;
    if (!chip || !bar || bar.offsetParent === null) return;

    chip.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [activeSectionId, previewMode, reducedMotion]);

  // Interaction 2: Activities timeline progress (static completed state if reducedMotion or no JS)
  const timelineListRef = useRef<HTMLOListElement | null>(null);
  const stageNodeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const stageCount = safeContent.activities.stages.length;
  const [activeStageIdx, setActiveStageIdx] = useState<number>(Math.max(0, stageCount - 1));
  const [timelineProgress, setTimelineProgress] = useState<number>(1);
  const [lineMetrics, setLineMetrics] = useState<{ top: number; height: number }>({
    top: 16,
    height: 0,
  });

  useEffect(() => {
    const updateLineMetrics = () => {
      const listEl = timelineListRef.current;
      const firstNode = stageNodeRefs.current[0];
      const lastNode = stageNodeRefs.current[stageCount - 1];
      if (!listEl || !firstNode || !lastNode) return;

      const listRect = listEl.getBoundingClientRect();
      const firstRect = firstNode.getBoundingClientRect();
      const lastRect = lastNode.getBoundingClientRect();

      const topOffset = firstRect.top - listRect.top + firstRect.height / 2;
      const span = Math.max(0, lastRect.top - firstRect.top);
      setLineMetrics({ top: topOffset, height: span });
    };

    updateLineMetrics();

    if (previewMode || reducedMotion || typeof window === 'undefined') {
      setActiveStageIdx(Math.max(0, stageCount - 1));
      setTimelineProgress(1);
      window.addEventListener('resize', updateLineMetrics);
      return () => window.removeEventListener('resize', updateLineMetrics);
    }

    let rafId = 0;

    const computeTimelineState = () => {
      rafId = 0;
      updateLineMetrics();

      const nodes = stageNodeRefs.current.slice(0, stageCount);
      if (nodes.length === 0) return;

      const viewportMid = window.innerHeight * 0.5;
      let nearestIdx = 0;
      let minDist = Number.POSITIVE_INFINITY;

      nodes.forEach((node, idx) => {
        if (!node) return;
        const rect = node.getBoundingClientRect();
        const nodeMid = rect.top + rect.height / 2;
        const dist = Math.abs(nodeMid - viewportMid);
        if (dist < minDist) {
          minDist = dist;
          nearestIdx = idx;
        }
      });

      const firstNode = nodes[0];
      const lastNode = nodes[nodes.length - 1];
      if (firstNode && lastNode) {
        const firstMid = firstNode.getBoundingClientRect().top + firstNode.getBoundingClientRect().height / 2;
        const lastMid = lastNode.getBoundingClientRect().top + lastNode.getBoundingClientRect().height / 2;

        if (firstMid > viewportMid + 140) {
          setActiveStageIdx(-1);
          setTimelineProgress(0);
          return;
        }

        if (lastMid <= viewportMid) {
          setActiveStageIdx(nodes.length - 1);
          setTimelineProgress(1);
          return;
        }

        setActiveStageIdx(nearestIdx);
        const targetNode = nodes[nearestIdx];
        if (targetNode && lastMid > firstMid) {
          const targetMid =
            targetNode.getBoundingClientRect().top + targetNode.getBoundingClientRect().height / 2;
          const ratio = Math.max(0, Math.min(1, (targetMid - firstMid) / (lastMid - firstMid)));
          setTimelineProgress(ratio);
        }
      }
    };

    const scheduleCompute = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(computeTimelineState);
    };

    scheduleCompute();
    window.addEventListener('scroll', scheduleCompute, { passive: true });
    window.addEventListener('resize', scheduleCompute);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleCompute);
      window.removeEventListener('resize', scheduleCompute);
    };
  }, [stageCount, previewMode, reducedMotion]);

  // Interaction 3: Copy link to section
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopySectionLink = useCallback((sectionId: string) => {
    if (typeof window === 'undefined') return;
    const cleanId = sectionId.replace(/[^a-zA-Z0-9-]/g, '');
    const targetUrl = `${window.location.origin}${window.location.pathname}#${cleanId}`;

    const markCopied = () => {
      setCopiedId(cleanId);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard
        .writeText(targetUrl)
        .then(markCopied)
        .catch(() => {
          window.history.replaceState(null, '', `#${cleanId}`);
          markCopied();
        });
    } else {
      window.history.replaceState(null, '', `#${cleanId}`);
      markCopied();
    }
  }, []);

  // Interaction 4: One-time reveal on scroll (visible by default; JS hides only elements below fold)
  const [hiddenRevealIds, setHiddenRevealIds] = useState<Set<string>>(() => new Set());
  const articleRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (
      previewMode ||
      reducedMotion ||
      typeof window === 'undefined' ||
      !('IntersectionObserver' in window)
    ) {
      setHiddenRevealIds(new Set());
      return;
    }

    const rootEl = articleRef.current;
    if (!rootEl) return;

    const targets = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-reveal-id]'));
    const initialHidden = new Set<string>();

    targets.forEach((el) => {
      const id = el.dataset.revealId;
      if (!id) return;
      const rect = el.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.92) {
        initialHidden.add(id);
      }
    });

    if (initialHidden.size === 0) return;
    setHiddenRevealIds(initialHidden);

    const observer = new IntersectionObserver(
      (entries) => {
        const revealedBatch: string[] = [];
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.revealId;
            if (id) {
              revealedBatch.push(id);
            }
            observer.unobserve(entry.target);
          }
        });

        if (revealedBatch.length > 0) {
          setHiddenRevealIds((prev) => {
            const next = new Set(prev);
            revealedBatch.forEach((id) => next.delete(id));
            return next;
          });
        }
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -4% 0px',
      }
    );

    targets.forEach((el) => {
      const id = el.dataset.revealId;
      if (id && initialHidden.has(id)) {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, [previewMode, reducedMotion]);

  const getRevealClasses = (revealId: string, delayMs = 0) => {
    if (reducedMotion || previewMode) return '';
    const isHidden = hiddenRevealIds.has(revealId);
    return `transition-[opacity,transform] duration-[250ms] ease-out ${
      delayMs === 60
        ? 'delay-[60ms]'
        : delayMs === 120
        ? 'delay-[120ms]'
        : ''
    } ${isHidden ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'}`;
  };

  // Interaction 1 helper: smooth jump link respecting reduced motion
  const handleSectionLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string
  ) => {
    if (previewMode) return;
    e.preventDefault();
    setActiveSectionId(sectionId);
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
      window.history.replaceState(null, '', `#${sectionId}`);
    }
  };

  // Interaction 6: Back to top
  const handleBackToTop = () => {
    if (typeof window === 'undefined') return;
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const renderSectionHeading = (section: SectionMeta, compact = false) => {
    const isCopied = copiedId === section.id;
    return (
      <div
        data-reveal-id={`heading-${section.id}`}
        className={`group/heading ${getRevealClasses(`heading-${section.id}`)}`}
      >
        <div className="font-mono text-[0.875rem] font-medium text-[#6B5645] tabular-nums mb-1.5">
          {section.number}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <h2
            id={`${section.id}-heading`}
            className={`font-display font-semibold text-[#2B1D13] leading-[1.15] ${
              compact
                ? 'text-[1.75rem] sm:text-[2rem]'
                : 'text-[clamp(1.75rem,2.5vw+1rem,2.5rem)]'
            }`}
          >
            {section.heading}
          </h2>
          {!previewMode && (
            <button
              type="button"
              onClick={() => handleCopySectionLink(section.id)}
              aria-label={`Copy link to section: ${section.heading}`}
              title="Copy link to section"
              className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-[6px] font-body text-[0.875rem] font-medium text-[#6B5645] hover:text-[#2B1D13] hover:bg-[#EBE0CB] transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2 ${
                isCopied
                  ? 'opacity-100 text-[#A34A1A] bg-[#EBE0CB]'
                  : 'opacity-65 lg:opacity-0 lg:group-hover/heading:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-65'
              }`}
            >
              <LinkIcon />
              {isCopied && <span className="text-[#A34A1A]">Copied</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <article
      ref={articleRef}
      className="max-w-[1120px] mx-auto text-left text-[#2B1D13]"
      aria-label={safeContent.header.title}
    >
      {/* Screen-reader live region for section link copy confirmation */}
      <div className="sr-only" aria-live="polite">
        {copiedId ? 'Copied' : ''}
      </div>

      {/* HERO SECTION: Title, illustration, quiet Proposed notice, and At a glance strip */}
      <section aria-labelledby="social-impact-title" className="pb-10 lg:pb-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-8">
          <div className="min-w-0 max-w-[65ch]">
            {previewMode ? (
              <div
                id="social-impact-title"
                className="font-display text-[clamp(2.5rem,5vw+1rem,4.25rem)] font-semibold tracking-tight text-[#2B1D13] leading-[1.05]"
              >
                {safeContent.header.title}
              </div>
            ) : (
              <h1
                id="social-impact-title"
                className="font-display text-[clamp(2.5rem,5vw+1rem,4.25rem)] font-semibold tracking-tight text-[#2B1D13] leading-[1.05]"
              >
                {safeContent.header.title}
              </h1>
            )}

            <p className="mt-2.5 sm:mt-3 font-body text-[clamp(1.125rem,1vw+0.9rem,1.3125rem)] text-[#6B5645] leading-[1.55] max-w-[54ch]">
              {safeContent.header.subtitle}
            </p>
          </div>
        </div>

        {/* Quiet Proposed CSR Program Notice Box */}
        <div className="mt-4 sm:mt-5 bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-[10px] p-3.5 sm:p-5 flex items-start gap-3">
          <InfoCircleIcon />
          <div className="space-y-2 min-w-0">
            <div>
              <span className="inline-flex items-center px-3 py-0.5 rounded-full bg-[#EBE0CB] border border-[rgba(74,50,34,0.18)] font-body text-[0.875rem] font-medium text-[#2B1D13]">
                {LOCKED_PROPOSED_LABEL}
              </span>
            </div>
            <p className="font-body text-[0.875rem] sm:text-[1rem] text-[#2B1D13] leading-[1.55] max-w-[65ch] whitespace-pre-line">
              {noticeText}
            </p>
          </div>
        </div>

        {/* At a glance strip (Single bark-filled focal anchor) */}
        <div
          aria-labelledby="at-a-glance-heading"
          className="mt-4 sm:mt-5 bg-[#4A3222] text-[#F4ECDD] rounded-[10px] p-4 sm:px-6 sm:py-5"
        >
          <div
            id="at-a-glance-heading"
            className="font-body text-[0.875rem] font-medium text-[#E2D3BA] mb-2.5 sm:mb-3"
          >
            {safeContent.glance.label}
          </div>

          <dl className="grid grid-cols-2 lg:grid-cols-5 gap-x-4 gap-y-2.5 lg:gap-0 lg:divide-x lg:divide-[rgba(251,246,234,0.2)]">
            {safeContent.glance.items.map((item, idx) => (
              <div
                key={item.id}
                className={`pt-2 lg:pt-0 border-t border-[rgba(251,246,234,0.18)] lg:border-t-0 ${
                  idx < 2 ? 'border-t-0 pt-0' : ''
                } ${idx === 0 ? 'lg:pr-4' : idx === safeContent.glance.items.length - 1 ? 'lg:pl-4' : 'lg:px-4'} ${
                  safeContent.glance.items.length % 2 === 1 &&
                  idx === safeContent.glance.items.length - 1
                    ? 'col-span-2 lg:col-span-1'
                    : ''
                }`}
              >
                <dt className="font-body text-[0.875rem] font-medium text-[#E2D3BA] leading-[1.35]">
                  {item.label}
                </dt>
                <dd className="mt-0.5 font-display text-[1rem] sm:text-[1.125rem] font-semibold text-[#FBF6EA] leading-[1.25]">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* BELOW HERO: Mobile sticky section index (< 1024px) */}
      {!previewMode && (
        <div
          ref={mobileBarRef}
          className="lg:hidden sticky top-[var(--header-height,56px)] z-30 -mx-5 sm:-mx-8 px-5 sm:px-8 bg-[#F4ECDD] border-y border-[rgba(74,50,34,0.18)]"
        >
          <nav
            aria-label="On this page"
            className="flex items-center gap-5 overflow-x-auto snap-x snap-mandatory py-1"
          >
            {sections.map((section) => {
              const isActive = activeSectionId === section.id;
              return (
                <a
                  key={section.id}
                  ref={(el) => {
                    mobileChipRefs.current[section.id] = el;
                  }}
                  href={`#${section.id}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={(e) => handleSectionLinkClick(e, section.id)}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 snap-start border-b-2 text-[0.875rem] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2 ${
                    isActive
                      ? 'border-[#A34A1A] text-[#2B1D13] font-semibold'
                      : 'border-transparent text-[#6B5645] hover:text-[#2B1D13]'
                  }`}
                >
                  <span className="font-mono text-[0.875rem] tabular-nums">{section.number}</span>
                  <span>{section.heading}</span>
                </a>
              );
            })}
          </nav>
        </div>
      )}

      {/* MAIN FIELD-GUIDE GRID: 220px sticky left rail + flexible reading column (56px gap on >= 1024px) */}
      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-[56px] lg:items-start">
        {/* Desktop Sticky Left Rail */}
        <aside className="hidden lg:block sticky top-[calc(var(--header-height,64px)+24px)] pt-4">
          <nav aria-label="On this page">
            <div className="font-body text-[0.875rem] font-medium text-[#6B5645] mb-3">
              On this page
            </div>
            <ul className="space-y-0.5">
              {sections.map((section) => {
                const isActive = activeSectionId === section.id;
                return (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={(e) => handleSectionLinkClick(e, section.id)}
                      className={`min-h-[44px] py-2 pl-3.5 border-l-2 flex items-baseline gap-2.5 text-[0.875rem] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2 ${
                        isActive
                          ? 'border-[#A34A1A] text-[#2B1D13] font-semibold'
                          : 'border-[rgba(74,50,34,0.18)] text-[#6B5645] hover:text-[#2B1D13] hover:border-[rgba(74,50,34,0.4)]'
                      }`}
                    >
                      <span className="font-mono text-[0.875rem] tabular-nums shrink-0">
                        {section.number}
                      </span>
                      <span className="leading-[1.35]">{section.heading}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {/* Right Reading Column */}
        <div className="min-w-0">
          {/* SECTION 01: Commitment */}
          <section
            id="commitment"
            aria-labelledby="commitment-heading"
            className="border-t border-[rgba(74,50,34,0.18)] py-12 sm:py-14 lg:py-[72px] scroll-mt-[calc(var(--header-height,56px)+68px)] lg:scroll-mt-[calc(var(--header-height,64px)+20px)]"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-start">
              <div className="md:col-span-5 lg:sticky lg:top-[calc(var(--header-height,64px)+24px)]">
                {renderSectionHeading(sections[0], true)}
              </div>

              <div className="md:col-span-7">
                <p className="font-body text-[clamp(1.125rem,1vw+0.9rem,1.3125rem)] text-[#2B1D13] leading-[1.55] max-w-[62ch] whitespace-pre-line">
                  {safeContent.commitment.body}
                </p>
              </div>
            </div>
          </section>

          {/* SECTION 02: Our CSR Program */}
          <section
            id="program"
            aria-labelledby="program-heading"
            className="border-t border-[rgba(74,50,34,0.18)] py-12 sm:py-14 lg:py-[80px] space-y-6 scroll-mt-[calc(var(--header-height,56px)+68px)] lg:scroll-mt-[calc(var(--header-height,64px)+20px)]"
          >
            {renderSectionHeading(sections[1])}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <h3 className="font-display text-[clamp(1.5rem,2vw+0.75rem,2.125rem)] font-semibold text-[#2B1D13] leading-[1.2]">
                {safeContent.program.name}
              </h3>
              <span className="inline-flex items-center px-3 py-0.5 rounded-full bg-[#EBE0CB] border border-[rgba(74,50,34,0.18)] font-body text-[0.875rem] font-medium text-[#2B1D13]">
                Proposed
              </span>
            </div>

            <div className="space-y-2">
              <h4 className="font-body text-[0.875rem] font-medium text-[#6B5645]">
                {safeContent.program.background_label}
              </h4>
              <p className="font-body text-[clamp(1.125rem,1vw+0.9rem,1.3125rem)] text-[#2B1D13] leading-[1.55] max-w-[65ch] whitespace-pre-line">
                {safeContent.program.background}
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <h4 className="font-body text-[0.875rem] font-medium text-[#6B5645]">
                {safeContent.program.problems_label}
              </h4>
              <ol className="border-t border-b border-[rgba(74,50,34,0.18)] divide-y divide-[rgba(74,50,34,0.18)]">
                {safeContent.program.problems.map((problem, idx) => (
                  <li
                    key={problem.id}
                    tabIndex={0}
                    className="py-4 sm:py-5 px-3 -mx-3 rounded-[6px] flex items-baseline gap-4 sm:gap-6 hover:bg-[#EBE0CB] focus-visible:bg-[#EBE0CB] focus-within:bg-[#EBE0CB] transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-[#2B1D13]"
                  >
                    <span className="font-mono text-xl sm:text-2xl font-medium text-[#6B5645] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-display text-[1.125rem] sm:text-[1.25rem] font-medium text-[#2B1D13] leading-[1.4] max-w-[58ch]">
                      {problem.text}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* SECTION 03: Objectives & Beneficiaries */}
          <section
            id="objectives"
            aria-labelledby="objectives-heading"
            className="border-t border-[rgba(74,50,34,0.18)] py-12 sm:py-14 lg:py-[80px] space-y-6 scroll-mt-[calc(var(--header-height,56px)+68px)] lg:scroll-mt-[calc(var(--header-height,64px)+20px)]"
          >
            {renderSectionHeading(sections[2])}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-start pt-1">
              {/* Left column: Numbered Objectives list */}
              <div className="md:col-span-7 space-y-4">
                <h3 className="font-body text-[0.875rem] font-medium text-[#6B5645]">
                  {safeContent.objectives.objectives_label}
                </h3>
                <ol className="space-y-5">
                  {safeContent.objectives.objectives.map((objective, idx) => (
                    <li
                      key={objective.id}
                      className="flex items-baseline gap-4 border-t border-[rgba(74,50,34,0.18)] pt-4"
                    >
                      <span className="font-mono text-[0.875rem] font-medium text-[#6B5645] tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-body text-[1rem] sm:text-[1.0625rem] text-[#2B1D13] leading-[1.6] max-w-[58ch]">
                        {objective.text}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Right column: Single paper_raised definition list surface */}
              <div className="md:col-span-5 bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-[10px] p-5 sm:p-6">
                <dl className="divide-y divide-[rgba(74,50,34,0.18)]">
                  <div className="pb-4">
                    <dt className="font-body text-[0.875rem] font-medium text-[#6B5645]">
                      {safeContent.objectives.beneficiaries_label}
                    </dt>
                    <dd className="mt-1.5 font-body text-[1rem] sm:text-[1.0625rem] text-[#2B1D13] leading-[1.6] whitespace-pre-line">
                      {safeContent.objectives.beneficiaries}
                    </dd>
                  </div>

                  <div className="pt-4">
                    <dt className="font-body text-[0.875rem] font-medium text-[#6B5645]">
                      {safeContent.objectives.planned_size_label}
                    </dt>
                    <dd className="mt-1.5 font-body text-[1rem] sm:text-[1.0625rem] text-[#2B1D13] leading-[1.6] whitespace-pre-line">
                      {safeContent.objectives.planned_size}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>

          {/* SECTION 04: Program Activities (Vertical Timeline as semantic <ol>) */}
          <section
            id="activities"
            aria-labelledby="activities-heading"
            className="border-t border-[rgba(74,50,34,0.18)] py-12 sm:py-14 lg:py-[80px] space-y-6 scroll-mt-[calc(var(--header-height,56px)+68px)] lg:scroll-mt-[calc(var(--header-height,64px)+20px)]"
          >
            {renderSectionHeading(sections[3])}

            <p className="font-body text-[clamp(1.125rem,1vw+0.9rem,1.3125rem)] text-[#2B1D13] leading-[1.55] max-w-[65ch] whitespace-pre-line">
              {safeContent.activities.format}
            </p>

            <div className="relative pt-2">
              <ol ref={timelineListRef} className="relative space-y-6">
                {/* Base vertical connector track */}
                {lineMetrics.height > 0 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-[15px] w-[2px] bg-[rgba(74,50,34,0.18)] pointer-events-none"
                    style={{
                      top: `${lineMetrics.top}px`,
                      height: `${lineMetrics.height}px`,
                    }}
                  >
                    <div
                      className={`w-full h-full bg-[#A34A1A] origin-top ${
                        reducedMotion ? '' : 'transition-transform duration-150 ease-out'
                      }`}
                      style={{
                        transform: `scaleY(${timelineProgress})`,
                      }}
                    />
                  </div>
                )}

                {safeContent.activities.stages.map((item, idx) => {
                  const isFilled = reducedMotion || previewMode || idx <= activeStageIdx;
                  return (
                    <li
                      key={item.id}
                      className="relative flex items-start gap-4 sm:gap-5"
                    >
                      <div
                        ref={(el) => {
                          stageNodeRefs.current[idx] = el;
                        }}
                        aria-hidden="true"
                        className={`relative z-10 w-8 h-8 rounded-full border flex items-center justify-center shrink-0 font-mono text-[0.875rem] font-medium tabular-nums transition-colors duration-200 ${
                          isFilled
                            ? 'bg-[#A34A1A] border-[#A34A1A] text-[#FBF6EA]'
                            : 'bg-[#F4ECDD] border-[rgba(74,50,34,0.3)] text-[#6B5645]'
                        }`}
                      >
                        {idx + 1}
                      </div>

                      <div className="pt-0.5 pb-1 min-w-0">
                        <h3 className="font-display text-[1.125rem] sm:text-[1.25rem] font-semibold text-[#2B1D13] leading-[1.3]">
                          {item.stage}
                        </h3>
                        <p className="mt-1 font-body text-[1rem] sm:text-[1.0625rem] text-[#6B5645] leading-[1.6] max-w-[62ch]">
                          {item.plan}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <p className="border-t border-[rgba(74,50,34,0.18)] pt-4 font-body text-[0.875rem] sm:text-[1rem] text-[#6B5645] leading-[1.6] max-w-[65ch] whitespace-pre-line">
              {safeContent.activities.facilitator_note}
            </p>
          </section>

          {/* SECTION 05: Expected Social Impact (Horizontal progression flow) */}
          <section
            id="impact"
            aria-labelledby="impact-heading"
            className="border-t border-[rgba(74,50,34,0.18)] py-12 sm:py-14 lg:py-[80px] space-y-8 scroll-mt-[calc(var(--header-height,56px)+68px)] lg:scroll-mt-[calc(var(--header-height,64px)+20px)]"
          >
            {renderSectionHeading(sections[4])}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 items-start">
              {safeContent.impact.items.map((item, idx) => {
                const staggerDelay = idx === 1 ? 60 : idx === 2 ? 120 : 0;
                const isLast = idx === safeContent.impact.items.length - 1;
                return (
                  <div
                    key={item.id}
                    data-reveal-id={`impact-col-${idx}`}
                    className={`relative border-t-2 border-[#4A3222] pt-4 ${getRevealClasses(
                      `impact-col-${idx}`,
                      staggerDelay
                    )}`}
                  >
                    {/* Progression connector between columns */}
                    {!isLast && (
                      <>
                        {/* Desktop horizontal arrow */}
                        <span
                          aria-hidden="true"
                          className="hidden md:flex items-center absolute -top-[9px] -right-6 text-[#4A3222]"
                        >
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path
                              d="M2 8h11M9.5 4.5L13 8l-3.5 3.5"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </>
                    )}

                    <h3 className="font-display text-[1.125rem] sm:text-[1.25rem] font-semibold text-[#2B1D13] leading-[1.25]">
                      {item.label}
                    </h3>
                    <p className="mt-2 font-body text-[1rem] text-[#6B5645] leading-[1.6] max-w-[65ch]">
                      {item.text}
                    </p>

                    {/* Mobile vertical progression connector */}
                    {!isLast && (
                      <div
                        aria-hidden="true"
                        className="md:hidden mt-5 flex flex-col items-start pl-2 text-[#6B5645]"
                      >
                        <svg width="14" height="22" viewBox="0 0 14 22" fill="none">
                          <path
                            d="M7 1v18M3.5 15.5L7 19l3.5-3.5"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION 06: SDGs Alignment */}
          <section
            id="sdgs"
            aria-labelledby="sdgs-heading"
            className="border-t border-[rgba(74,50,34,0.18)] py-12 sm:py-14 lg:py-[80px] space-y-6 scroll-mt-[calc(var(--header-height,56px)+68px)] lg:scroll-mt-[calc(var(--header-height,64px)+20px)]"
          >
            {renderSectionHeading(sections[5])}

            <div className="flex flex-col md:flex-row md:items-start gap-5 md:gap-8">
              <div className="shrink-0">
                <span className="inline-flex items-center px-4 py-2 rounded-full bg-[#EBE0CB] border border-[rgba(74,50,34,0.18)] font-display text-[1rem] sm:text-[1.125rem] font-semibold text-[#2B1D13]">
                  {safeContent.sdgs.badge}
                </span>
              </div>

              <p className="font-body text-[1rem] sm:text-[1.0625rem] text-[#2B1D13] leading-[1.6] max-w-[62ch] whitespace-pre-line">
                {safeContent.sdgs.explanation}
              </p>
            </div>
          </section>

          {/* SECTION 07: Program Sustainability */}
          <section
            id="sustainability"
            aria-labelledby="sustainability-heading"
            className="border-t border-[rgba(74,50,34,0.18)] py-12 sm:py-14 lg:py-[80px] space-y-7 scroll-mt-[calc(var(--header-height,56px)+68px)] lg:scroll-mt-[calc(var(--header-height,64px)+20px)]"
          >
            {renderSectionHeading(sections[6])}

            <ol className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              {safeContent.sustainability.items.map((item, idx) => (
                <li
                  key={item.id}
                  className="border-t border-[rgba(74,50,34,0.18)] pt-4 flex items-baseline gap-3.5"
                >
                  <span className="font-mono text-[0.875rem] font-medium text-[#6B5645] tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="font-body text-[1rem] sm:text-[1.0625rem] text-[#2B1D13] leading-[1.6] max-w-[60ch]">
                    {item.text}
                  </span>
                </li>
              ))}
            </ol>

            <div className="bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-[10px] p-4 sm:p-5 max-w-[68ch] flex items-start gap-3">
              <InfoCircleIcon />
              <p className="font-body text-[0.875rem] sm:text-[1rem] text-[#2B1D13] leading-[1.6] whitespace-pre-line">
                {safeContent.sustainability.partnership_note}
              </p>
            </div>
          </section>

          {/* Page End: Back to top text button aligned right */}
          {!previewMode && (
            <div className="border-t border-[rgba(74,50,34,0.18)] pt-6 flex justify-end">
              <button
                type="button"
                onClick={handleBackToTop}
                className="min-h-[44px] inline-flex items-center px-2 font-body text-[0.875rem] sm:text-[1rem] font-medium text-[#A34A1A] hover:underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2 rounded-[6px]"
              >
                Back to top
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
