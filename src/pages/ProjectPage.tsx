/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Header } from '../components/common/Header';
import {
  FilmStripDivider,
  GroundStripDivider,
  VillageLandscapeSvg,
} from '../components/pitch/VillageMotifs';

/**
 * Retained stub signature for compatibility with existing codebase exports.
 */
export const useFetchProjects = () => {
  return { projects: [], loading: false };
};

const ABOUT_CARDS = [
  {
    badge: '1',
    bgClass: 'bg-[#7A3216]',
    title: 'Who We Are',
    text: 'Four Media Production students working as one studio, joining narrative craft, tactile visual production and forward-thinking media.',
  },
  {
    badge: '2',
    bgClass: 'bg-[#2E5F36]',
    title: 'What We Do',
    text: 'We develop creative concepts and produce visual content that helps brands communicate their identity and connect with their audiences.',
  },
  {
    badge: '3',
    bgClass: 'bg-[#3D6873]',
    title: 'Our Creative Approach',
    text: 'We combine research, storytelling, and visual exploration to create meaningful and engaging visual experiences.',
  },
] as const;

const SWO_COLUMNS = [
  {
    title: 'Strengths',
    tabClass: 'bg-[#2E5F36]',
    headingClass: 'text-[#2E5F36]',
    items: [
      'Has a distinctive identity connected to graffiti and cycling communities.',
      'Has established connections with its existing communities.',
    ],
  },
  {
    title: 'Weaknesses',
    tabClass: 'bg-[#7A3216]',
    headingClass: 'text-[#7A3216]',
    items: [
      'Its current audience reach is largely centered around its existing communities.',
    ],
  },
  {
    title: 'Opportunities',
    tabClass: 'bg-[#3D6873]',
    headingClass: 'text-[#2F5C66]',
    items: [
      'Introduce Gruvygroov to audiences beyond its existing communities.',
      'Use digital content to showcase the cafe’s identity, atmosphere, and overall experience.',
    ],
  },
] as const;

const CONCEPT_01_STEPS = [
  { name: 'Open', caption: 'The cafe wakes up' },
  { name: 'Meet', caption: 'Who is behind the bar' },
  { name: 'Feel', caption: 'Sounds and corners' },
  { name: 'Invite', caption: 'Why you come back' },
] as const;

const CONCEPT_02_STEPS = [
  { name: 'Arrive', caption: 'Entering the cafe' },
  { name: 'Order', caption: 'Ordering a drink' },
  { name: 'Brew', caption: 'Barista at work' },
  { name: 'Breathe', caption: 'Cafe ambience' },
  { name: 'Sip', caption: 'Enjoying drinks' },
  { name: 'Stay', caption: 'Studying or Working' },
] as const;

const DELIVERABLES = [
  {
    badge: '01',
    badgeClass: 'bg-[#7A3216]',
    title: 'Coffee Storytelling',
    formatLabel: 'Format:',
    format: 'Portrait 9:16',
    text: 'A barista interview presented through voice-over and supported by visuals of the cafe.',
  },
  {
    badge: '02',
    badgeClass: 'bg-[#2E5F36]',
    title: 'Cinematic Coffee Experience',
    formatLabel: 'Format:',
    format: 'Landscape 16:9',
    text: 'A visual-driven video showcasing the cafe experience through cinematic footage, music, and ambient sound.',
  },
] as const;

const PRODUCTION_STAGES = [
  {
    title: '1. Pre-production',
    headerClass: 'bg-[#3D6873]',
    items: [
      'Concept development.',
      'Content planning.',
      'Interview preparation.',
      'Shot planning.',
    ],
  },
  {
    title: '2. Production',
    headerClass: 'bg-[#2E5F36]',
    items: [
      'Barista interview recording.',
      'Cafe footage and visual recording.',
      'Cinematic and lifestyle footage.',
    ],
  },
  {
    title: '3. Post-production',
    headerClass: 'bg-[#7A3216]',
    items: [
      'Video editing.',
      'Audio arrangement.',
      'Color grading.',
      'Final video refinement.',
    ],
  },
] as const;

export const ProjectPage: React.FC = () => {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Project | IMAGINIV x Gruvygroov';

    const metaEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = metaEl?.getAttribute('content') ?? null;
    if (metaEl) {
      metaEl.setAttribute(
        'content',
        "IMAGINIV's pitch deck for Gruvygroov: two videos to introduce the cafe to a wider audience."
      );
    }

    return () => {
      document.title = previousTitle;
      if (metaEl && previousDescription !== null) {
        metaEl.setAttribute('content', previousDescription);
      }
    };
  }, []);

  return (
    <div className="flex-1 flex flex-col bg-[#F4ECDD] text-[#2B1D13] pt-14 sm:pt-16 overflow-x-clip">
      <Header />

      <main className="flex-1 w-full">
        {/* 1. HERO */}
        <section
          id="hero"
          aria-labelledby="project-hero-title"
          className="w-full pt-12 sm:pt-16 lg:pt-20 flex flex-col justify-between"
          style={{
            background: 'linear-gradient(to bottom, #C5DFDF 0%, #F4ECDD 68%)',
          }}
        >
          <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 text-center">
            <p className="font-display italic text-base sm:text-lg text-[#2B1D13]">
              Creative Agency Pitch Deck
            </p>

            <h1
              id="project-hero-title"
              className="mt-2 font-poster font-normal text-[#7A3216] leading-[0.95] text-[clamp(3.5rem,12vw,9rem)]"
            >
              IMAGINIV
            </h1>

            <p className="mt-4 sm:mt-5 font-display font-bold text-[clamp(1.25rem,2.4vw,2rem)] text-[#2B1D13] leading-[1.2] max-w-[32ch] mx-auto">
              “We Create Art and Give It the Respect It Deserves.”
            </p>

            <p className="mt-3 font-body text-[1.0625rem] sm:text-lg font-medium text-[#4A3222]">
              Project: Gruvygroov
            </p>
          </div>

          <div className="mt-8 sm:mt-10 w-full">
            <VillageLandscapeSvg variant="hero" driftClouds />
            <GroundStripDivider />
          </div>
        </section>

        {/* 2. ABOUT */}
        <section
          id="about"
          aria-labelledby="project-about-heading"
          className="w-full bg-[#F4ECDD] py-16 sm:py-20 lg:py-24 scroll-mt-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#7A3216]">
                About IMAGINIV
              </p>
              <h2
                id="project-about-heading"
                className="mt-3 font-display font-bold text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] text-[#2B1D13]"
              >
                A small studio where ideas are grown by hand
              </h2>
              <p className="mt-5 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[65ch]">
                IMAGINIV represents a creative identity built around imagination, innovation, and visual exploration. We aim to transform ideas into meaningful creative experiences through storytelling and media production.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-5">
              {ABOUT_CARDS.map((card) => (
                <div
                  key={card.badge}
                  className="bg-[#FBF6EA] border border-[rgba(122,50,22,0.18)] rounded-[24px] p-5 sm:p-6 flex items-start gap-4 sm:gap-5"
                >
                  <span
                    className={`w-12 h-14 sm:w-14 sm:h-16 shrink-0 flex items-center justify-center font-display font-bold text-xl sm:text-2xl text-[#FBF6EA] ${card.bgClass}`}
                    style={{ borderRadius: '999px 999px 8px 8px' }}
                    aria-hidden="true"
                  >
                    {card.badge}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-[1.5rem] leading-[1.2] text-[#2B1D13]">
                      {card.title}
                    </h3>
                    <p className="mt-2 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[60ch]">
                      {card.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <GroundStripDivider />

        {/* 3. BRAND (Gruvygroov + SWO + Identified problem) */}
        <section
          id="brand"
          aria-labelledby="project-brand-heading"
          className="w-full bg-[#F4ECDD] py-16 sm:py-20 lg:py-24 scroll-mt-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-10 sm:space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left: Selected brand + Brand background */}
              <div className="lg:col-span-4 space-y-6">
                <div>
                  <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#7A3216]">
                    Selected brand
                  </p>
                  {/* Drop-in slot for the real Gruvygroov logo file later */}
                  <div id="gruvygroov-logo" className="mt-3">
                    <span className="font-display font-extrabold text-4xl sm:text-5xl text-[#2B1D13] leading-[1.05] block">
                      Gruvygroov
                    </span>
                  </div>
                </div>

                <div className="pt-5 border-t border-[rgba(122,50,22,0.18)]">
                  <h3 className="font-display font-bold text-[1.25rem] text-[#2B1D13]">
                    Brand background
                  </h3>
                  <p className="mt-2 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[60ch]">
                    Gruvygroov is a cafe connected to graffiti and cycling communities. Its identity and atmosphere are closely associated with these creative and lifestyle communities.
                  </p>
                </div>
              </div>

              {/* Right: SWO Columns with tab tops */}
              <div className="lg:col-span-8 space-y-6">
                <h2
                  id="project-brand-heading"
                  className="font-display font-bold text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] text-[#2B1D13]"
                >
                  Strengths, Weaknesses and Opportunities
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
                  {SWO_COLUMNS.map((col) => (
                    <div
                      key={col.title}
                      className="bg-[#FBF6EA] border border-[rgba(122,50,22,0.18)] rounded-[14px] overflow-hidden flex flex-col"
                    >
                      <div className={`h-3 w-full ${col.tabClass}`} aria-hidden="true" />
                      <div className="p-5 flex-1">
                        <h3 className={`font-display font-bold text-[1.35rem] leading-[1.2] ${col.headingClass}`}>
                          {col.title}
                        </h3>
                        <ul className="mt-3 space-y-3 font-body text-[1rem] leading-[1.55] text-[#2B1D13]">
                          {col.items.map((item) => (
                            <li key={item} className="pt-2.5 border-t border-[rgba(122,50,22,0.14)] first:border-t-0 first:pt-0">
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Full-width dark Identified problem box */}
            <div className="w-full bg-[#4B3022] text-[#F4ECDD] rounded-[24px] p-6 sm:p-8 lg:p-10">
              <h3 className="font-display font-bold text-[1.5rem] sm:text-[1.75rem] text-[#F0CF86]">
                Identified problem
              </h3>
              <p className="mt-3 font-body text-[1.0625rem] sm:text-lg leading-[1.6] text-[#F4ECDD] max-w-[68ch]">
                Gruvygroov already has an established identity and audience within graffiti and cycling communities. However, there is an opportunity to expand its reach and introduce the cafe to a wider audience beyond these circles.
              </p>
            </div>
          </div>
        </section>

        {/* 4. SOLUTION (Sky band with clouds) */}
        <section
          id="solution"
          aria-labelledby="project-solution-heading"
          className="w-full bg-[#C5DFDF] py-16 sm:py-20 lg:py-24 relative overflow-hidden scroll-mt-20"
        >
          {/* Decorative clouds behind cards */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 240"
            fill="none"
            className="absolute top-6 left-0 w-full h-40 pointer-events-none select-none opacity-80"
          >
            <path
              d="M70 110 C70 90, 96 80, 114 90 C128 66, 168 66, 182 90 C206 84, 228 96, 224 114 L70 114 Z"
              fill="#FBF6EA"
            />
            <path
              d="M1110 88 C1110 66, 1138 54, 1158 66 C1172 42, 1218 42, 1232 68 C1256 62, 1280 76, 1276 96 L1110 96 Z"
              fill="#FBF6EA"
            />
          </svg>

          <div className="relative z-10 max-w-[1160px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            {/* Solid forest-green solution card */}
            <div className="lg:col-span-6 bg-[#2E5F36] text-[#F4ECDD] rounded-[24px] p-7 sm:p-9 lg:p-10 flex flex-col justify-center">
              <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#F0CF86]">
                Proposed solution
              </p>
              <h2
                id="project-solution-heading"
                className="mt-3 font-display font-bold text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] text-[#FBF6EA]"
              >
                Two videos for a wider audience
              </h2>
              <p className="mt-5 font-body text-[1.0625rem] sm:text-lg leading-[1.6] text-[#F4ECDD] max-w-[54ch]">
                We propose two complementary video content approaches to introduce Gruvygroov to a wider audience while highlighting its identity, atmosphere, and cafe experience.
              </p>
            </div>

            {/* Right: Objectives + Target audience stacked paper cards */}
            <div className="lg:col-span-6 flex flex-col gap-5">
              <div className="bg-[#FBF6EA] border border-[rgba(122,50,22,0.18)] rounded-[24px] p-6 sm:p-7 flex-1">
                <h3 className="font-display font-bold text-[1.5rem] text-[#7A3216]">
                  Project objectives
                </h3>
                <ul className="mt-4 space-y-2.5 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] list-disc pl-5">
                  <li>Expand Gruvygroov’s reach beyond its existing communities.</li>
                  <li>Showcase the cafe’s identity, atmosphere, and coffee experience.</li>
                  <li>Introduce Gruvygroov to potential new visitors through engaging visual content.</li>
                </ul>
              </div>

              <div className="bg-[#FBF6EA] border border-[rgba(122,50,22,0.18)] rounded-[24px] p-6 sm:p-7 flex-1">
                <h3 className="font-display font-bold text-[1.5rem] text-[#2F5C66]">
                  Target audience
                </h3>
                <ul className="mt-4 space-y-2 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] list-disc pl-5">
                  <li>Young adults and university students.</li>
                  <li>Coffee and cafe enthusiasts.</li>
                  <li>People looking for comfortable places to study or work.</li>
                  <li>Freelancers and remote workers.</li>
                  <li>Individuals interested in creative spaces and lifestyle experiences.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <GroundStripDivider />

        {/* 5. CONTENT DIRECTION */}
        <section
          id="content-direction"
          aria-labelledby="project-direction-heading"
          className="w-full bg-[#F4ECDD] py-16 sm:py-20 lg:py-24 scroll-mt-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-10">
            <div className="max-w-[65ch]">
              <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#7A3216]">
                Content direction
              </p>
              <h2
                id="project-direction-heading"
                className="mt-3 font-display font-bold text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] text-[#2B1D13]"
              >
                Two complementary ways to tell the story
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-6 lg:gap-5 items-stretch">
              {/* Left Card: Rust */}
              <div className="bg-[#FBF6EA] border border-[rgba(122,50,22,0.18)] rounded-[24px] overflow-hidden flex flex-col">
                <div className="bg-[#7A3216] text-[#FBF6EA] p-6 sm:p-7">
                  <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#F0CF86]">
                    Story-driven content
                  </p>
                  <h3 className="mt-2 font-display font-bold text-[1.5rem] sm:text-[1.75rem] leading-[1.15]">
                    The people behind the cafe
                  </h3>
                </div>
                <div className="p-6 sm:p-7 flex-1 flex flex-col gap-5">
                  <p className="font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[60ch]">
                    A narrative-based approach that introduces Gruvygroov through storytelling, focusing on the people, stories, and identity behind the cafe.
                  </p>
                  <div className="pt-4 border-t border-[rgba(122,50,22,0.16)]">
                    <h4 className="font-display font-bold text-base text-[#7A3216]">
                      Key elements
                    </h4>
                    <ul className="mt-2.5 space-y-2 font-body text-[1.0625rem] leading-[1.55] text-[#2B1D13] list-disc pl-5">
                      <li>Barista interview.</li>
                      <li>Voice-over narration.</li>
                      <li>Cafe identity and background.</li>
                      <li>Supporting visuals of the cafe and its activities.</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Circled Plus Sign */}
              <div className="flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="w-12 h-12 rounded-full bg-[#FBF6EA] border border-[rgba(122,50,22,0.28)] flex items-center justify-center text-[#2B1D13]"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </span>
              </div>

              {/* Right Card: Forest */}
              <div className="bg-[#FBF6EA] border border-[rgba(122,50,22,0.18)] rounded-[24px] overflow-hidden flex flex-col">
                <div className="bg-[#2E5F36] text-[#FBF6EA] p-6 sm:p-7">
                  <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#F0CF86]">
                    Visual-driven content
                  </p>
                  <h3 className="mt-2 font-display font-bold text-[1.5rem] sm:text-[1.75rem] leading-[1.15]">
                    The cafe experience
                  </h3>
                </div>
                <div className="p-6 sm:p-7 flex-1 flex flex-col gap-5">
                  <p className="font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[60ch]">
                    A visual-based approach that highlights the cafe experience through cinematic imagery, atmosphere, and sound.
                  </p>
                  <div className="pt-4 border-t border-[rgba(122,50,22,0.16)]">
                    <h4 className="font-display font-bold text-base text-[#2E5F36]">
                      Key elements
                    </h4>
                    <ul className="mt-2.5 space-y-2 font-body text-[1.0625rem] leading-[1.55] text-[#2B1D13] list-disc pl-5">
                      <li>Cafe ambience &amp; environmental details.</li>
                      <li>Coffee preparation.</li>
                      <li>Lifestyle moments.</li>
                      <li>Music and ambient sound.</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <GroundStripDivider />

        {/* 6. CONCEPT 01 (Light Paper Section + Horizontal Timeline) */}
        <section
          id="concept-01"
          aria-labelledby="project-concept-01-heading"
          className="w-full bg-[#F4ECDD] py-16 sm:py-20 lg:py-24 scroll-mt-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-10 sm:space-y-12">
            {/* Heading row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
              <div className="lg:col-span-6">
                <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#7A3216]">
                  Content concept 01
                </p>
                <h2
                  id="project-concept-01-heading"
                  className="mt-2.5 font-display font-bold text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] text-[#2B1D13]"
                >
                  Cafe Storytelling
                </h2>
              </div>
              <div className="lg:col-span-6">
                <p className="font-body text-[1.0625rem] sm:text-lg leading-[1.6] text-[#2B1D13] max-w-[60ch]">
                  A storytelling-driven video introducing the cafe through the people behind it, its atmosphere and its identity.
                </p>
              </div>
            </div>

            {/* Creative approach + Visual direction */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-[rgba(122,50,22,0.2)]">
              <div>
                <h3 className="font-display font-bold text-[1.5rem] text-[#7A3216]">
                  Creative approach
                </h3>
                <p className="mt-2.5 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[58ch]">
                  Short conversations with the team, paired with footage of them at work. Their words lead the edit.
                </p>
              </div>
              <div>
                <h3 className="font-display font-bold text-[1.5rem] text-[#2E5F36]">
                  Visual direction
                </h3>
                <p className="mt-2.5 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[58ch]">
                  Cafe exterior, location, interior, overall atmosphere. Barista activities and coffee preparation. Coffee, menu, and other cafe details.
                </p>
              </div>
            </div>

            {/* Horizontal Storyline Timeline (vertical on mobile) */}
            <div className="space-y-6 pt-4">
              <h3 className="font-display font-bold text-[1.5rem] text-[#2B1D13]">
                Storyline
              </h3>

              <div className="relative">
                {/* Desktop horizontal line */}
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute left-[12.5%] right-[12.5%] top-[11px] h-[3px] bg-[#9C6237]"
                />
                {/* Mobile vertical line */}
                <div
                  aria-hidden="true"
                  className="md:hidden absolute left-[10px] top-3 bottom-3 w-[3px] bg-[#9C6237]"
                />

                <ol className="grid grid-cols-1 md:grid-cols-4 gap-6 md:gap-4 relative">
                  {CONCEPT_01_STEPS.map((step) => (
                    <li
                      key={step.name}
                      className="flex md:flex-col items-start md:items-center md:text-center gap-4 md:gap-3"
                    >
                      <span
                        aria-hidden="true"
                        className="w-6 h-6 rounded-full bg-[#8FD14F] border-2 border-[#2B1D13] shrink-0 relative z-10"
                      />
                      <div>
                        <div className="font-display font-bold text-[1.35rem] leading-[1.2] text-[#2B1D13]">
                          {step.name}
                        </div>
                        <p className="mt-1 font-body text-[1rem] leading-[1.45] text-[#4A3222]">
                          {step.caption}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="pt-2">
              <Link
                to="/portfolio#cafe-storytelling"
                className="inline-flex items-center gap-2 min-h-[44px] font-body text-[1.0625rem] font-semibold text-[#7A3216] underline underline-offset-4 hover:text-[#2B1D13] transition-colors focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2 rounded"
              >
                <span>Watch the video</span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
          </div>
        </section>

        {/* 7. CONCEPT 02 (DARK Section + Vertical Timeline + Film Strip) */}
        <section
          id="concept-02"
          aria-labelledby="project-concept-02-heading"
          className="w-full bg-[#2B1D13] text-[#F4ECDD] pt-16 sm:pt-20 lg:pt-24 scroll-mt-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 pb-16 sm:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Left copy */}
            <div className="lg:col-span-6 space-y-8">
              <div>
                <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#F0CF86]">
                  Content concept 02
                </p>
                <h2
                  id="project-concept-02-heading"
                  className="mt-2.5 font-display font-bold text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] text-[#F0CF86]"
                >
                  Cinematic Cafe Experience
                </h2>
                <p className="mt-4 font-body text-[1.0625rem] sm:text-lg leading-[1.6] text-[#F4ECDD] max-w-[58ch]">
                  A lifestyle video that shows the cafe experience through images and sound, with no voice-over.
                </p>
              </div>

              <div className="space-y-6 pt-6 border-t border-[rgba(244,236,221,0.18)]">
                <div>
                  <h3 className="font-display font-bold text-[1.5rem] text-[#F0CF86]">
                    Creative approach
                  </h3>
                  <p className="mt-2 font-body text-[1.0625rem] leading-[1.6] text-[#F4ECDD] max-w-[56ch]">
                    Follow one visitor from the door to the last sip. Ambient sound and music carry the story.
                  </p>
                </div>

                <div>
                  <h3 className="font-display font-bold text-[1.5rem] text-[#F0CF86]">
                    Visual direction
                  </h3>
                  <p className="mt-2 font-body text-[1.0625rem] leading-[1.6] text-[#F4ECDD] max-w-[56ch]">
                    Shallow depth of field, slow push-ins, soft side light, warm earthy grade, unhurried cuts.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to="/portfolio#cinematic-cafe-experience"
                  className="inline-flex items-center gap-2 min-h-[44px] font-body text-[1.0625rem] font-semibold text-[#F0CF86] underline underline-offset-4 hover:text-[#FBF6EA] transition-colors focus-visible:outline-[3px] focus-visible:outline-[#F0CF86] focus-visible:outline-offset-2 rounded"
                >
                  <span>Watch the video</span>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </div>
            </div>

            {/* Right: 6-node vertical Storyline timeline */}
            <div className="lg:col-span-6 lg:pl-10 space-y-6">
              <h3 className="font-display font-bold text-[1.5rem] text-[#F0CF86]">
                Storyline
              </h3>

              <div className="relative">
                <div
                  aria-hidden="true"
                  className="absolute left-[10px] top-3 bottom-3 w-[3px] bg-[#C3CDAB]"
                />
                <ol className="space-y-6 relative">
                  {CONCEPT_02_STEPS.map((step) => (
                    <li key={step.name} className="flex items-start gap-5">
                      <span
                        aria-hidden="true"
                        className="w-6 h-6 rounded-full bg-[#8FD14F] border-2 border-[#2B1D13] shrink-0 mt-0.5 relative z-10"
                      />
                      <div>
                        <div className="font-display font-bold text-[1.35rem] leading-[1.2] text-[#FBF6EA]">
                          {step.name}
                        </div>
                        <p className="mt-1 font-body text-[1rem] leading-[1.45] text-[#E6DAC4]">
                          {step.caption}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>

          <FilmStripDivider />
        </section>

        {/* 8. DELIVERABLES */}
        <section
          id="deliverables"
          aria-labelledby="project-deliverables-heading"
          className="w-full bg-[#F4ECDD] py-16 sm:py-20 lg:py-24 scroll-mt-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-12 sm:space-y-14">
            <div className="max-w-[65ch]">
              <p className="font-body text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#7A3216]">
                Proposed deliverables
              </p>
              <h2
                id="project-deliverables-heading"
                className="mt-2.5 font-display font-bold text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] text-[#2B1D13]"
              >
                Two video deliverables
              </h2>
            </div>

            {/* Two outlined deliverable cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {DELIVERABLES.map((item) => (
                <div
                  key={item.badge}
                  className="bg-[#FBF6EA] border border-[rgba(122,50,22,0.28)] rounded-[24px] p-6 sm:p-8 flex items-start gap-5"
                >
                  <span
                    className={`w-14 h-16 sm:w-16 sm:h-[72px] shrink-0 flex items-center justify-center font-display font-bold text-2xl sm:text-[1.75rem] text-[#FBF6EA] ${item.badgeClass}`}
                    style={{ borderRadius: '999px 999px 8px 8px' }}
                    aria-hidden="true"
                  >
                    {item.badge}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-[1.5rem] leading-[1.2] text-[#2B1D13]">
                      {item.title}
                    </h3>
                    <p className="mt-2 font-body text-[1rem] font-semibold text-[#4A3222]">
                      {item.formatLabel} {item.format}
                    </p>
                    <p className="mt-2.5 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13]">
                      {item.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Production stages */}
            <div className="space-y-6">
              <h3 className="font-display font-bold text-[1.5rem] sm:text-[1.75rem] text-[#2B1D13]">
                Production stages
              </h3>

              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] gap-5 lg:gap-3 items-stretch">
                {PRODUCTION_STAGES.map((stage, idx) => (
                  <React.Fragment key={stage.title}>
                    <div className="bg-[#FBF6EA] border border-[rgba(122,50,22,0.18)] rounded-[14px] overflow-hidden flex flex-col">
                      <div className={`${stage.headerClass} text-[#FBF6EA] px-5 py-3.5`}>
                        <h4 className="font-display font-bold text-[1.25rem] leading-[1.2]">
                          {stage.title}
                        </h4>
                      </div>
                      <ul className="p-5 space-y-2.5 font-body text-[1.0625rem] leading-[1.55] text-[#2B1D13] list-disc pl-9 flex-1">
                        {stage.items.map((entry) => (
                          <li key={entry}>{entry}</li>
                        ))}
                      </ul>
                    </div>

                    {idx < PRODUCTION_STAGES.length - 1 && (
                      <div className="hidden lg:flex items-center justify-center text-[#7A3216]" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="4" y1="12" x2="20" y2="12" />
                          <polyline points="14 6 20 12 14 18" />
                        </svg>
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Sage band split in two: Distribution platforms | Duration */}
            <div className="bg-[#C3CDAB] border border-[rgba(43,29,19,0.2)] rounded-[24px] p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 md:divide-x md:divide-[rgba(43,29,19,0.2)]">
              <div>
                <h3 className="font-display font-bold text-[1.35rem] text-[#2B1D13]">
                  Distribution platforms
                </h3>
                <p className="mt-1.5 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13]">
                  Proposed: Instagram Reels and TikTok.
                </p>
              </div>
              <div className="md:pl-8 pt-5 md:pt-0 border-t md:border-t-0 border-[rgba(43,29,19,0.2)]">
                <h3 className="font-display font-bold text-[1.35rem] text-[#2B1D13]">
                  Duration
                </h3>
                <p className="mt-1.5 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13]">
                  ± a minute
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 9. CLOSING (Warm sunset band + Village landscape + Ground strip) */}
        <section
          id="closing"
          aria-labelledby="project-closing-heading"
          className="w-full pt-16 sm:pt-20 lg:pt-24 flex flex-col justify-between"
          style={{
            background: 'linear-gradient(to bottom, #F0CF86 0%, #F4ECDD 72%)',
          }}
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 text-center">
            <h2
              id="project-closing-heading"
              className="font-poster font-normal text-[#7A3216] leading-[0.98] text-[clamp(2.5rem,8vw,6.25rem)]"
            >
              IMAGINIV x GRUVYGROOV
            </h2>

            <p className="mt-5 font-display italic text-[clamp(1.25rem,2.5vw,2rem)] text-[#2B1D13] leading-[1.25] max-w-[36ch] mx-auto">
              “Every place has a story. We bring it into view.”
            </p>

            <p className="mt-3 font-body font-bold text-[1.0625rem] sm:text-lg text-[#2B1D13]">
              Thank you. Let’s grow this story together.
            </p>

            <div className="mt-7">
              <Link
                to="/portfolio"
                className="inline-flex items-center justify-center min-h-[44px] px-7 py-3 rounded-full bg-[#7A3216] hover:bg-[#5E250F] text-[#FBF6EA] font-body text-base font-semibold transition-colors focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2"
              >
                See the videos
              </Link>
            </div>
          </div>

          <div className="mt-10 w-full">
            <VillageLandscapeSvg variant="closing" />
            <GroundStripDivider />
          </div>
        </section>
      </main>
    </div>
  );
};
