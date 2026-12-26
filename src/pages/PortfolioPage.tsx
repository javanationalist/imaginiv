/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Header } from '../components/common/Header';
import { VideoPlayer } from '../components/portfolio/VideoPlayer';
import { SubtitleTrack } from '../utils/vttUtils';
import { PortfolioProjectRecord } from '../types';
import {
  buildSubtitleTracksForProject,
  DEFAULT_PORTFOLIO_PROJECTS,
  portfolioService,
  resolveEffectiveVideoUrl,
} from '../services/portfolioService';

/**
 * Portfolio video sources (retained export for backwards compatibility).
 */
export const VIDEO_SOURCES = {
  /**
   * Coffee Storytelling (Portrait 9:16).
   * Verified object path: portfolio/video/output 002.mp4 (URL-encoded as output%20002.mp4).
   */
  video_1: {
    label: 'output 002',
    expected_ratio: '9 / 16',
    src: 'https://yjrdbggomigcotijziqf.supabase.co/storage/v1/object/public/portfolio/video/output%20002.mp4',
    subtitleTracks: [] as readonly SubtitleTrack[],
  },
  /**
   * Cinematic Coffee Experience (Landscape 16:9).
   * Verified via ffprobe: output 001.mp4 is 1920x1080 (landscape, 54.53s).
   * Preserved verbatim so this working video continues playing uninterrupted.
   */
  video_2: {
    label: 'output 001',
    expected_ratio: '16 / 9',
    src: 'https://yjrdbggomigcotijziqf.supabase.co/storage/v1/object/sign/portfolio/video/output%20001.mp4?token=eyJraWQiOiJlM2NhZGZhYy1lYzRmLTQ5NjQtOGIzOC1kZDQ1ZDU2YWQ2ODIiLCJhbGciOiJIUzUxMiJ9.eyJ1cmwiOiJwb3J0Zm9saW8vdmlkZW8vb3V0cHV0IDAwMS5tcDQiLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3Njg3NzQyLCJleHAiOjE5NTUzNjc3NDJ9.zByWzLcOR_sx_sQON2ztyCNnrZtbL1noqGGdR6r7NOiO5UDRDJEf1w5WaNlgR3NyoCYUdRZmcY_PJRjG0neAYA',
    subtitleTracks: [] as readonly SubtitleTrack[],
  },
} as const;

/**
 * Retained stub signature for compatibility with existing codebase exports.
 */
export const useFetchPortfolio = () => {
  return { portfolioItems: [], loading: false };
};

export const PortfolioPage: React.FC = () => {
  const [projects, setProjects] = useState<PortfolioProjectRecord[]>(() => [
    ...DEFAULT_PORTFOLIO_PROJECTS,
  ]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Portfolio | IMAGINIV';

    const metaEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = metaEl?.getAttribute('content') ?? null;
    if (metaEl) {
      metaEl.setAttribute(
        'content',
        'Two videos IMAGINIV made for Gruvygroov: Coffee Storytelling and Cinematic Coffee Experience.'
      );
    }

    return () => {
      document.title = previousTitle;
      if (metaEl && previousDescription !== null) {
        metaEl.setAttribute('content', previousDescription);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    portfolioService.getPublishedProjects().then((res) => {
      if (active && res.items.length > 0) {
        setProjects(res.items);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex-1 flex flex-col bg-[#F4ECDD] text-[#2B1D13] pt-14 sm:pt-16 overflow-x-clip">
      <Header />

      <main className="flex-1 w-full">
        {/* Header block */}
        <section
          aria-labelledby="portfolio-heading"
          className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-10 sm:pb-12 border-b border-[rgba(122,50,22,0.18)]"
        >
          <h1
            id="portfolio-heading"
            className="motion-reveal font-display font-bold text-[clamp(2.5rem,5vw,4rem)] leading-[1.06] text-[#2B1D13]"
          >
            Portfolio
          </h1>
        </section>

        {projects.map((project, index) => {
          const isLast = index === projects.length - 1;
          const isVideoFirst = project.layout_variant === 'video-first';
          const videoSrc = resolveEffectiveVideoUrl(project);
          const subtitleTracks = buildSubtitleTracksForProject(project);
          const isAccentGreen = isVideoFirst;
          const titleId = `${project.url_hash}-title`;

          const titleBlock = (
            <h2
              id={titleId}
              className={`motion-reveal ${isVideoFirst ? 'motion-delay-1 mt-8 sm:mt-10' : ''} font-display font-bold text-[clamp(2rem,3.6vw,2.75rem)] leading-[1.1] text-[#2B1D13] max-w-[26ch]`}
            >
              {project.project_name}
            </h2>
          );

          const descriptionBlock = (
            <p
              className={`motion-reveal ${isVideoFirst ? 'motion-delay-2' : 'motion-delay-1'} mt-4 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] ${isVideoFirst ? 'max-w-[65ch]' : 'max-w-[54ch]'}`}
            >
              {project.description}
            </p>
          );

          const aspectChip = project.aspect_label ? (
            <div className={`motion-reveal ${isVideoFirst ? 'motion-delay-3' : 'motion-delay-2'} mt-4`}>
              <span
                className={`inline-flex items-center px-3.5 py-1 rounded-full bg-[#EBE0CB] font-body text-sm font-medium ${
                  isAccentGreen
                    ? 'border border-[rgba(46,95,54,0.22)] text-[#2E5F36]'
                    : 'border border-[rgba(122,50,22,0.18)] text-[#7A3216]'
                }`}
              >
                {project.aspect_label}
              </span>
            </div>
          ) : null;

          const playerBlock = (
            <div
              className={`motion-reveal-opacity ${isVideoFirst ? '' : 'motion-delay-2 mt-8 sm:mt-10'} w-full flex justify-center`}
            >
              <VideoPlayer
                src={videoSrc}
                title={project.project_name}
                expectedRatio={project.expected_ratio}
                subtitleTracks={subtitleTracks}
                projectHash={project.url_hash}
                posterUrl={project.poster_url || undefined}
              />
            </div>
          );

          const conceptBlock = project.concept_link ? (
            <div className="mt-6">
              <Link
                to={project.concept_link}
                className={`inline-flex items-center gap-2 min-h-[44px] font-body text-[1.0625rem] font-semibold underline underline-offset-4 hover:text-[#2B1D13] transition-colors focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2 rounded ${
                  isAccentGreen ? 'text-[#2E5F36]' : 'text-[#7A3216]'
                }`}
              >
                <span>Read the concept</span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3 8h10M9 4l4 4-4 4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
            </div>
          ) : null;

          return (
            <section
              key={project.id}
              id={project.url_hash}
              aria-labelledby={titleId}
              className={`w-full max-w-[1160px] mx-auto px-5 sm:px-8 py-14 sm:py-20 ${
                !isLast ? 'border-b border-[rgba(122,50,22,0.18)]' : ''
              } scroll-mt-20`}
            >
              <div className="flex flex-col items-center text-center">
                {isVideoFirst ? (
                  <>
                    {playerBlock}
                    {titleBlock}
                    {descriptionBlock}
                    {aspectChip}
                    {conceptBlock}
                  </>
                ) : (
                  <>
                    {titleBlock}
                    {descriptionBlock}
                    {aspectChip}
                    {playerBlock}
                    {conceptBlock}
                  </>
                )}
              </div>
            </section>
          );
        })}

        {/* Footer note */}
        <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 pb-12 pt-4">
          <p className="font-body text-sm sm:text-base font-medium text-[#6B5645]">
            Made by IMAGINIV.
          </p>
        </div>
      </main>
    </div>
  );
};

