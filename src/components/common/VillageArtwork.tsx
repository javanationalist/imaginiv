/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

/**
 * Hand-Made Village Notebook Backdrop
 * Refined, cohesive layered hills anchored to the bottom using token colors:
 * hill_far (#C9D4A8), moss_light (#A9B88A), hill_near (#8FA860), and moss (#4F6B2F).
 * Never crops awkwardly; stays quietly in the background on warm paper (#F4ECDD).
 */
export const ForestBackdrop: React.FC<{ bgColor?: string }> = ({ bgColor = '#F4ECDD' }) => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none -z-20 overflow-hidden select-none"
      style={{ backgroundColor: bgColor }}
    >
      {/* Subtle paper grain texture overlay */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.035] pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <filter id="paper-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.17  0 0 0 0 0.11  0 0 0 0 0.07  0 0 0 1 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#paper-grain)" />
      </svg>

      {/* Layered Green Hills anchored to the bottom */}
      <div className="absolute bottom-0 left-0 right-0 w-full pointer-events-none">
        <svg
          className="w-full h-[280px] sm:h-[340px] lg:h-[400px] min-w-[1024px]"
          viewBox="0 0 1440 400"
          fill="none"
          preserveAspectRatio="none"
        >
          {/* Far Hill Ridge: #C9D4A8 */}
          <path
            d="M0 240 C 260 170, 500 220, 760 180 C 1020 140, 1240 210, 1440 170 L 1440 400 L 0 400 Z"
            fill="#C9D4A8"
            opacity="0.85"
          />

          {/* Mid Hill Ridge: #A9B88A */}
          <path
            d="M0 280 C 200 230, 480 270, 720 240 C 980 210, 1260 260, 1440 225 L 1440 400 L 0 400 Z"
            fill="#A9B88A"
            opacity="0.9"
          />

          {/* Near Hill Ridge: #8FA860 */}
          <path
            d="M0 325 C 240 280, 520 315, 840 285 C 1120 255, 1320 300, 1440 280 L 1440 400 L 0 400 Z"
            fill="#8FA860"
            opacity="0.95"
          />

          {/* Foreground Deep Valley: #4F6B2F */}
          <path
            d="M0 365 C 320 340, 680 360, 1020 345 C 1260 335, 1380 355, 1440 350 L 1440 400 L 0 400 Z"
            fill="#4F6B2F"
          />
        </svg>

        {/* Quiet Botanical Spot Accents (Subtle hand-drawn tree silhouettes along hills) */}
        <div className="absolute bottom-6 left-8 sm:left-16 flex items-end gap-2 opacity-60">
          <svg width="48" height="64" viewBox="0 0 48 64" fill="none">
            <path d="M24 8 C16 20 8 36 8 52 L40 52 C40 36 32 20 24 8 Z" fill="#3D5524" />
            <rect x="22" y="52" width="4" height="12" fill="#4A3222" />
          </svg>
          <svg width="36" height="48" viewBox="0 0 36 48" fill="none">
            <path d="M18 6 C12 16 6 28 6 40 L30 40 C30 28 24 16 18 6 Z" fill="#4F6B2F" />
            <rect x="16" y="40" width="4" height="8" fill="#4A3222" />
          </svg>
        </div>

        {/* Small mushroom cottage silhouette in the right valley */}
        <div className="hidden md:flex absolute bottom-8 right-20 sm:right-32 items-end opacity-75">
          <svg width="54" height="50" viewBox="0 0 54 50" fill="none">
            <path
              d="M6 26 C6 10 48 10 48 26 C44 28 38 27 27 26 C16 27 10 28 6 26 Z"
              fill="#D9772F"
            />
            <circle cx="18" cy="18" r="3" fill="#F4ECDD" opacity="0.85" />
            <circle cx="34" cy="19" r="2.5" fill="#F4ECDD" opacity="0.85" />
            <rect x="18" y="26" width="18" height="18" rx="2" fill="#FBF6EA" />
            <rect x="24" y="32" width="6" height="12" rx="1" fill="#4A3222" />
          </svg>
        </div>
      </div>
    </div>
  );
};

/**
 * Editorial Mushroom / Botanical Spot Motif
 * Used as an intentional spot graphic (e.g. for page headers or empty states).
 */
export const MushroomSpotIcon: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 28,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 14 C4 6 24 6 24 14 C21 15 17 14.5 14 14 C11 14.5 7 15 4 14 Z"
        fill="#D9772F"
        stroke="#4A3222"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="10" r="1.5" fill="#F4ECDD" />
      <circle cx="18" cy="10.5" r="1.5" fill="#F4ECDD" />
      <path
        d="M10 14.5 L11 22 C11 23 17 23 17 22 L18 14.5"
        fill="#FBF6EA"
        stroke="#4A3222"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/**
 * Hand-Made Village Atelier Vignette
 * Clean, flat vector illustration in token palette without neon gradients.
 */
export const VillageAtelierIllustration: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`relative flex items-center justify-center ${className}`} aria-hidden="true">
      <svg
        width="180"
        height="140"
        viewBox="0 0 180 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ground mound */}
        <ellipse cx="90" cy="126" rx="72" ry="10" fill="#C9D4A8" />
        <ellipse cx="90" cy="124" rx="60" ry="7" fill="#8FA860" />

        {/* Small wildflowers */}
        <circle cx="36" cy="123" r="2.5" fill="#D9772F" />
        <circle cx="144" cy="124" r="2.5" fill="#A9B88A" />

        {/* Chimney */}
        <rect x="118" y="32" width="16" height="32" rx="2" fill="#4A3222" />
        <rect x="115" y="28" width="22" height="6" rx="2" fill="#3B2618" />

        {/* Cottage Body (warm paper) */}
        <rect
          x="48"
          y="68"
          width="84"
          height="54"
          rx="6"
          fill="#FBF6EA"
          stroke="#4A3222"
          strokeWidth="1.5"
        />

        {/* Mushroom Cap Roof in accent orange #D9772F */}
        <path
          d="M26 72 C22 66 32 36 90 30 C148 36 158 66 154 72 C146 76 136 71 90 68 C44 71 34 76 26 72 Z"
          fill="#D9772F"
          stroke="#4A3222"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Soft paper cream polka dots */}
        <circle cx="58" cy="52" r="5" fill="#F4ECDD" opacity="0.9" />
        <circle cx="90" cy="45" r="6" fill="#F4ECDD" opacity="0.9" />
        <circle cx="122" cy="54" r="5" fill="#F4ECDD" opacity="0.9" />

        {/* Front Door */}
        <path
          d="M78 92 C78 84 102 84 102 92 L102 122 L78 122 Z"
          fill="#4A3222"
        />
        <circle cx="97" cy="106" r="2" fill="#F4ECDD" />

        {/* Windows */}
        <rect
          x="58"
          y="80"
          width="14"
          height="14"
          rx="2"
          fill="#FBF6EA"
          stroke="#4A3222"
          strokeWidth="1.5"
        />
        <line x1="65" y1="80" x2="65" y2="94" stroke="#4A3222" strokeWidth="1" />
        <line x1="58" y1="87" x2="72" y2="87" stroke="#4A3222" strokeWidth="1" />

        <rect
          x="108"
          y="80"
          width="14"
          height="14"
          rx="2"
          fill="#FBF6EA"
          stroke="#4A3222"
          strokeWidth="1.5"
        />
        <line x1="115" y1="80" x2="115" y2="94" stroke="#4A3222" strokeWidth="1" />
        <line x1="108" y1="87" x2="122" y2="87" stroke="#4A3222" strokeWidth="1" />
      </svg>
    </div>
  );
};

/**
 * Clean Peeking Mascots (Graceful, restrained illustration)
 */
export const PeekingMascots: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="16" fill="#FBF6EA" stroke="#4A3222" strokeWidth="1.5" />
        <circle cx="15" cy="18" r="2" fill="#2B1D13" />
        <circle cx="25" cy="18" r="2" fill="#2B1D13" />
        <path d="M16 24 C18 26 22 26 24 24" stroke="#2B1D13" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  );
};
