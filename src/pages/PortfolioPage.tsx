/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Header } from '../components/common/Header';
import { VideoPlayer } from '../components/portfolio/VideoPlayer';
import { SubtitleTrack } from '../utils/vttUtils';

/**
 * Portfolio video sources.
 *
 * video_1 (Coffee Storytelling) uses the permanent public Supabase Storage URL.
 * NOTE: The "portfolio" bucket in Supabase project yjrdbggomigcotijziqf must have
 * "Public bucket" enabled in Storage settings for /object/public/ to serve the MP4.
 *
 * video_2 (Cinematic Coffee Experience) is intentionally preserved verbatim because
 * its existing signed URL currently streams HTTP 206 Partial Content (expires 2031-12-18).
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

        {/* Entry 1: Coffee Storytelling (Portrait 9:16) — Order: title, description, format chip, video, read concept link */}
        <section
          id="cafe-storytelling"
          aria-labelledby="cafe-storytelling-title"
          className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 py-14 sm:py-20 border-b border-[rgba(122,50,22,0.18)] scroll-mt-20"
        >
          <div className="flex flex-col items-center text-center">
            <h2
              id="cafe-storytelling-title"
              className="motion-reveal font-display font-bold text-[clamp(2rem,3.6vw,2.75rem)] leading-[1.1] text-[#2B1D13] max-w-[26ch]"
            >
              Coffee Storytelling
            </h2>

            <p className="motion-reveal motion-delay-1 mt-4 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[54ch]">
              A barista interview presented through voice-over and supported by visuals of the cafe.
            </p>

            <div className="motion-reveal motion-delay-2 mt-4">
              <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#EBE0CB] border border-[rgba(122,50,22,0.18)] font-body text-sm font-medium text-[#7A3216]">
                Portrait 9:16
              </span>
            </div>

            <div className="motion-reveal-opacity motion-delay-2 mt-8 sm:mt-10 w-full flex justify-center">
              <VideoPlayer
                src={VIDEO_SOURCES.video_1.src}
                title="Coffee Storytelling"
                expectedRatio={VIDEO_SOURCES.video_1.expected_ratio}
                subtitleTracks={VIDEO_SOURCES.video_1.subtitleTracks}
              />
            </div>

            <div className="mt-6">
              <Link
                to="/project#concept-01"
                className="inline-flex items-center gap-2 min-h-[44px] font-body text-[1.0625rem] font-semibold text-[#7A3216] underline underline-offset-4 hover:text-[#2B1D13] transition-colors focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2 rounded"
              >
                <span>Read the concept</span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
          </div>
        </section>

        {/* Entry 2: Cinematic Coffee Experience (Landscape 16:9) — Order: video, title, description, format chip, read concept link */}
        <section
          id="cinematic-cafe-experience"
          aria-labelledby="cinematic-cafe-experience-title"
          className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 py-14 sm:py-20 scroll-mt-20"
        >
          <div className="flex flex-col items-center text-center">
            <div className="motion-reveal-opacity w-full flex justify-center">
              <VideoPlayer
                src={VIDEO_SOURCES.video_2.src}
                title="Cinematic Coffee Experience"
                expectedRatio={VIDEO_SOURCES.video_2.expected_ratio}
                subtitleTracks={VIDEO_SOURCES.video_2.subtitleTracks}
              />
            </div>

            <h2
              id="cinematic-cafe-experience-title"
              className="motion-reveal motion-delay-1 mt-8 sm:mt-10 font-display font-bold text-[clamp(2rem,3.6vw,2.75rem)] leading-[1.1] text-[#2B1D13] max-w-[26ch]"
            >
              Cinematic Coffee Experience
            </h2>

            <p className="motion-reveal motion-delay-2 mt-4 font-body text-[1.0625rem] leading-[1.6] text-[#2B1D13] max-w-[65ch]">
              A visual-driven video showcasing the cafe experience through cinematic footage, music, and ambient sound.
            </p>

            <div className="motion-reveal motion-delay-3 mt-4">
              <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#EBE0CB] border border-[rgba(46,95,54,0.22)] font-body text-sm font-medium text-[#2E5F36]">
                Landscape 16:9
              </span>
            </div>

            <div className="mt-6">
              <Link
                to="/project#concept-02"
                className="inline-flex items-center gap-2 min-h-[44px] font-body text-[1.0625rem] font-semibold text-[#2E5F36] underline underline-offset-4 hover:text-[#2B1D13] transition-colors focus-visible:outline-[3px] focus-visible:outline-[#2E5F36] focus-visible:outline-offset-2 rounded"
              >
                <span>Read the concept</span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
          </div>
        </section>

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
