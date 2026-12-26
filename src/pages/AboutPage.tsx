/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageShell } from '../components/common/PageShell';
import { PageTitle } from '../components/common/PageTitle';
import { soundManager } from '../services/soundService';

interface WhatWeDoItem {
  label: string;
  text: string;
}

const WHAT_WE_DO_ITEMS: readonly WhatWeDoItem[] = [
  {
    label: 'Research',
    text: 'studying brands, audiences, and creative cases',
  },
  {
    label: 'Articles',
    text: 'writing and publishing what we learn',
  },
  {
    label: 'Collaboration',
    text: 'working together on projects and ideas',
  },
  {
    label: 'And more',
    text: 'exploring other creative work as the course goes on',
  },
];

export const AboutPage: React.FC = () => {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'About | Imaginiv';

    return () => {
      document.title = previousTitle;
    };
  }, []);

  const handleOpenFooterContact = () => {
    soundManager.playClick();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const infoToggleBtn = document.querySelector<HTMLButtonElement>(
      'button[aria-controls="footer-contact-panel"]'
    );

    if (infoToggleBtn && infoToggleBtn.getAttribute('aria-expanded') !== 'true') {
      infoToggleBtn.click();
    }

    const scrollTarget =
      document.getElementById('footer-contact-panel') ||
      document.getElementById('footer');

    window.requestAnimationFrame(() => {
      scrollTarget?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'end',
      });

      window.setTimeout(() => {
        const firstContactLink = document.querySelector<HTMLAnchorElement>(
          '#footer-contact-panel a'
        );
        firstContactLink?.focus({ preventScroll: true });
      }, prefersReducedMotion ? 20 : 180);
    });
  };

  return (
    <PageShell
      topBar={<PageTitle title="About" />}
      parchmentClassName="!bg-[#F4ECDD] !shadow-none !rounded-[16px] p-6 sm:p-10 lg:p-14"
    >
      <div className="max-w-[960px] mx-auto space-y-10 sm:space-y-12 text-left">
        {/* Section 1: Intro & Quiet Coursework Notice */}
        <section aria-labelledby="about-page-title" className="motion-reveal">
          <h1
            id="about-page-title"
            className="font-display text-3xl sm:text-4xl lg:text-[2.625rem] font-semibold tracking-tight text-[#2B1D13] leading-[1.15]"
          >
            About Imaginiv
          </h1>

          <p className="mt-3 font-body text-lg sm:text-xl text-[#6B5645] leading-relaxed max-w-[65ch]">
            A creative agency built as a class project.
          </p>

          <div className="mt-6 bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-[10px] p-4 sm:p-5 max-w-[68ch] flex items-start gap-3">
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
            <p className="font-body text-sm sm:text-base text-[#2B1D13] leading-[1.6]">
              Notice: Imaginiv is a coursework project for the Creative Industry course, D4 Media Production Study Program, Faculty of Vocational Studies, Universitas Negeri Surabaya.
            </p>
          </div>
        </section>

        {/* Section 2: Who We Are */}
        <section
          aria-labelledby="about-who-we-are"
          className="motion-reveal border-t border-[rgba(74,50,34,0.18)] pt-8 sm:pt-10 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 items-baseline"
        >
          <div className="md:col-span-4">
            <h2
              id="about-who-we-are"
              className="font-display text-2xl sm:text-[1.75rem] font-semibold text-[#2B1D13] leading-[1.2]"
            >
              Who We Are
            </h2>
          </div>

          <div className="md:col-span-8">
            <p className="font-body text-base text-[#2B1D13] leading-[1.65] max-w-[65ch]">
              We are students of Universitas Negeri Surabaya. Imaginiv is where we practice how a creative agency works, from the first idea to the published result.
            </p>
          </div>
        </section>

        {/* Section 3: What We Do (Clean Ruled List) */}
        <section
          aria-labelledby="about-what-we-do"
          className="motion-reveal border-t border-[rgba(74,50,34,0.18)] pt-8 sm:pt-10"
        >
          <h2
            id="about-what-we-do"
            className="font-display text-2xl sm:text-[1.75rem] font-semibold text-[#2B1D13] leading-[1.2] mb-6"
          >
            What We Do
          </h2>

          <ul className="border-t border-b border-[rgba(74,50,34,0.18)] divide-y divide-[rgba(74,50,34,0.18)]">
            {WHAT_WE_DO_ITEMS.map((item) => (
              <li
                key={item.label}
                className="py-4 sm:py-5 grid grid-cols-1 md:grid-cols-12 gap-1.5 md:gap-8 items-baseline"
              >
                <span className="md:col-span-4 font-display text-lg font-semibold text-[#2B1D13]">
                  {item.label}
                </span>
                <span className="md:col-span-8 font-body text-base text-[#6B5645] leading-[1.6] max-w-[65ch]">
                  {item.text}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Section 4: Meet the Team */}
        <section
          aria-labelledby="about-meet-the-team"
          className="motion-reveal border-t border-[rgba(74,50,34,0.18)] pt-8 sm:pt-10 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 items-baseline"
        >
          <div className="md:col-span-4">
            <h2
              id="about-meet-the-team"
              className="font-display text-2xl sm:text-[1.75rem] font-semibold text-[#2B1D13] leading-[1.2]"
            >
              Meet the Team
            </h2>
          </div>

          <div className="md:col-span-8 space-y-5">
            <p className="font-body text-base text-[#2B1D13] leading-[1.65] max-w-[65ch]">
              Behind Imaginiv is a small team of students.
            </p>

            <div>
              <Link
                to="/theimaginers"
                onClick={() => soundManager.playClick()}
                className="group inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[6px] bg-[#FBF6EA] border border-[rgba(74,50,34,0.22)] hover:bg-[#EBE0CB] hover:border-[rgba(74,50,34,0.38)] font-body text-sm sm:text-base font-semibold text-[#A34A1A] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2"
              >
                <span>Meet The Imaginers</span>
                <ArrowRight
                  className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </section>

        {/* Section 5: Academic Disclaimer */}
        <section
          aria-labelledby="about-disclaimer"
          className="motion-reveal bg-[#EBE0CB] border border-[rgba(74,50,34,0.18)] rounded-[10px] p-5 sm:p-7"
        >
          <h2
            id="about-disclaimer"
            className="font-display text-xl sm:text-2xl font-semibold text-[#2B1D13] leading-[1.2] mb-3"
          >
            Disclaimer
          </h2>
          <p className="font-body text-sm sm:text-base text-[#2B1D13] leading-[1.65] max-w-[65ch]">
            Imaginiv is an academic project. It does not represent the official statement, position, or opinion of Universitas Negeri Surabaya or any of its faculties and study programs.
          </p>
        </section>

        {/* Section 6: Contact */}
        <section
          aria-labelledby="about-contact"
          className="motion-reveal border-t border-[rgba(74,50,34,0.18)] pt-8 sm:pt-10 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 items-baseline"
        >
          <div className="md:col-span-4">
            <h2
              id="about-contact"
              className="font-display text-2xl sm:text-[1.75rem] font-semibold text-[#2B1D13] leading-[1.2]"
            >
              Contact
            </h2>
          </div>

          <div className="md:col-span-8 space-y-5">
            <p className="font-body text-base text-[#2B1D13] leading-[1.65] max-w-[65ch]">
              Questions or collaboration ideas?
            </p>

            <div>
              <button
                type="button"
                onClick={handleOpenFooterContact}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-6 py-2.5 rounded-[6px] bg-[#4A3222] hover:bg-[#3B2618] active:translate-y-px text-[#F4ECDD] font-body text-sm sm:text-base font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2"
              >
                Get in touch
              </button>
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  );
};
