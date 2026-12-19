/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export interface VillageLandscapeSvgProps {
  variant?: 'hero' | 'closing';
  driftClouds?: boolean;
  className?: string;
}

/**
 * Reusable inline SVG village landscape for the Project hero and closing sections.
 * Uses flat colors with dark brown outlines for a hand-made pitch-deck look.
 */
export const VillageLandscapeSvg: React.FC<VillageLandscapeSvgProps> = ({
  variant = 'hero',
  driftClouds = false,
  className = '',
}) => {
  const isClosing = variant === 'closing';

  return (
    <div className={`w-full overflow-hidden leading-none select-none ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 1440 310"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMax slice"
        className="w-full h-[180px] sm:h-[230px] lg:h-[280px] block"
      >
        {/* Optional soft sun circle behind the hills for the closing sunset section */}
        {isClosing && (
          <circle cx="720" cy="188" r="96" fill="#F0CF86" opacity="0.9" />
        )}

        {/* Small cream clouds */}
        <g className={driftClouds ? 'village-cloud-drift' : undefined}>
          <path
            d="M116 74 C116 62, 130 56, 141 62 C148 48, 174 48, 182 62 C196 58, 210 66, 208 78 L116 78 Z"
            fill="#FBF6EA"
            stroke="#2B1D13"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M1170 64 C1170 50, 1188 44, 1200 52 C1210 38, 1238 39, 1246 54 C1260 50, 1274 58, 1272 70 L1170 70 Z"
            fill="#FBF6EA"
            stroke="#2B1D13"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M420 52 C420 43, 432 39, 440 44 C446 33, 466 34, 472 45 C482 42, 492 48, 490 56 L420 56 Z"
            fill="#FBF6EA"
            stroke="#2B1D13"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </g>

        {/* Far sage hill */}
        <path
          d="M0 198 C210 132, 430 172, 690 144 C950 116, 1190 158, 1440 128 L1440 310 L0 310 Z"
          fill="#C3CDAB"
          stroke="#2B1D13"
          strokeWidth="2.5"
        />

        {/* Mid forest-sage hill */}
        <path
          d="M0 232 C260 176, 510 218, 790 186 C1050 156, 1240 196, 1440 180 L1440 310 L0 310 Z"
          fill="#8FA860"
          stroke="#2B1D13"
          strokeWidth="2.5"
        />

        {/* Pine trees on left ridge */}
        <g>
          <rect x="115" y="182" width="8" height="22" fill="#4A3222" stroke="#2B1D13" strokeWidth="1.5" />
          <path d="M119 124 L95 162 L143 162 Z" fill="#2E5F36" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
          <path d="M119 144 L91 184 L147 184 Z" fill="#2E5F36" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />

          <rect x="172" y="190" width="7" height="18" fill="#4A3222" stroke="#2B1D13" strokeWidth="1.5" />
          <path d="M175.5 142 L156 172 L195 172 Z" fill="#4F6B2F" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
          <path d="M175.5 158 L153 190 L198 190 Z" fill="#4F6B2F" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
        </g>

        {/* Cottage 1 (Left — terracotta roof) */}
        <g transform="translate(260 144)">
          <rect x="58" y="4" width="12" height="24" rx="2" fill="#7A3216" stroke="#2B1D13" strokeWidth="2" />
          <rect x="12" y="36" width="68" height="46" rx="4" fill="#FBF6EA" stroke="#2B1D13" strokeWidth="2.2" />
          <path d="M2 40 L46 6 L90 40 Z" fill="#B85F3A" stroke="#2B1D13" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M36 82 L36 58 C36 52, 56 52, 56 58 L56 82 Z" fill="#4A3222" stroke="#2B1D13" strokeWidth="2" />
          <circle cx="26" cy="56" r="7" fill="#F0CF86" stroke="#2B1D13" strokeWidth="2" />
          <circle cx="66" cy="56" r="7" fill="#F0CF86" stroke="#2B1D13" strokeWidth="2" />
        </g>

        {/* Pine trees near center */}
        <g>
          <rect x="562" y="162" width="7" height="20" fill="#4A3222" stroke="#2B1D13" strokeWidth="1.5" />
          <path d="M565.5 110 L544 146 L587 146 Z" fill="#2E5F36" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
          <path d="M565.5 130 L540 166 L591 166 Z" fill="#2E5F36" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
        </g>

        {/* Cottage 2 (Center-right — teal roof) */}
        <g transform="translate(660 118)">
          <rect x="64" y="6" width="13" height="28" rx="2" fill="#9C6237" stroke="#2B1D13" strokeWidth="2" />
          <rect x="14" y="42" width="78" height="54" rx="4" fill="#FBF6EA" stroke="#2B1D13" strokeWidth="2.4" />
          <path d="M2 46 L53 8 L104 46 Z" fill="#4F808C" stroke="#2B1D13" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M41 96 L41 66 C41 58, 65 58, 65 66 L65 96 Z" fill="#4A3222" stroke="#2B1D13" strokeWidth="2" />
          <circle cx="29" cy="64" r="7.5" fill="#F0CF86" stroke="#2B1D13" strokeWidth="2" />
          <circle cx="77" cy="64" r="7.5" fill="#F0CF86" stroke="#2B1D13" strokeWidth="2" />
        </g>

        {/* Pine trees on right */}
        <g>
          <rect x="920" y="168" width="8" height="22" fill="#4A3222" stroke="#2B1D13" strokeWidth="1.5" />
          <path d="M924 114 L900 150 L948 150 Z" fill="#2E5F36" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
          <path d="M924 134 L896 172 L952 172 Z" fill="#2E5F36" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />

          <rect x="1248" y="168" width="8" height="22" fill="#4A3222" stroke="#2B1D13" strokeWidth="1.5" />
          <path d="M1252 112 L1228 150 L1276 150 Z" fill="#2E5F36" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
          <path d="M1252 134 L1224 172 L1280 172 Z" fill="#2E5F36" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />

          <rect x="1308" y="176" width="7" height="18" fill="#4A3222" stroke="#2B1D13" strokeWidth="1.5" />
          <path d="M1311.5 130 L1292 160 L1331 160 Z" fill="#4F6B2F" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
          <path d="M1311.5 146 L1289 178 L1334 178 Z" fill="#4F6B2F" stroke="#2B1D13" strokeWidth="2" strokeLinejoin="round" />
        </g>

        {/* Cottage 3 (Right — brown roof) */}
        <g transform="translate(1062 138)">
          <rect x="16" y="4" width="11" height="22" rx="2" fill="#4A3222" stroke="#2B1D13" strokeWidth="2" />
          <rect x="10" y="34" width="64" height="44" rx="4" fill="#FBF6EA" stroke="#2B1D13" strokeWidth="2.2" />
          <path d="M1 38 L42 8 L83 38 Z" fill="#9C6237" stroke="#2B1D13" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M32 78 L32 56 C32 50, 52 50, 52 56 L52 78 Z" fill="#4A3222" stroke="#2B1D13" strokeWidth="2" />
          <circle cx="22" cy="54" r="6.5" fill="#F0CF86" stroke="#2B1D13" strokeWidth="2" />
          <circle cx="62" cy="54" r="6.5" fill="#F0CF86" stroke="#2B1D13" strokeWidth="2" />
        </g>

        {/* Foreground forest hill */}
        <path
          d="M0 264 C240 220, 490 250, 740 232 C1020 212, 1240 248, 1440 228 L1440 310 L0 310 Z"
          fill="#2E5F36"
          stroke="#2B1D13"
          strokeWidth="2.5"
        />

        {/* Winding cream path leading up to the village */}
        <path
          d="M652 310 C676 276, 704 252, 704 232 C724 232, 728 232, 738 232 C740 256, 774 282, 816 310 Z"
          fill="#F4ECDD"
          stroke="#2B1D13"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
};

/**
 * Scalloped lime half-circles with dark outline on forest green, sitting on a soil-brown band.
 * Used as a clean section divider / bottom edge for light sections.
 */
export const GroundStripDivider: React.FC<{ className?: string }> = ({ className = '' }) => {
  const scallopCount = 24;
  return (
    <div className={`w-full overflow-hidden leading-none select-none ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 1440 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="w-full h-9 sm:h-11 block"
      >
        {/* Forest green strip */}
        <rect x="0" y="0" width="1440" height="24" fill="#2E5F36" />
        {/* Scalloped lime half-circles */}
        {Array.from({ length: scallopCount }).map((_, idx) => {
          const x = idx * 60;
          return (
            <path
              key={idx}
              d={`M${x} 24 A30 20 0 0 1 ${x + 60} 24 Z`}
              fill="#8FD14F"
              stroke="#2B1D13"
              strokeWidth="2"
            />
          );
        })}
        {/* Soil-brown base band */}
        <rect x="0" y="24" width="1440" height="20" fill="#9C6237" />
        <line x1="0" y1="24" x2="1440" y2="24" stroke="#2B1D13" strokeWidth="2.5" />
      </svg>
    </div>
  );
};

/**
 * Film-strip perforation row for the dark Concept 02 section.
 */
export const FilmStripDivider: React.FC<{ className?: string }> = ({ className = '' }) => {
  const holeCount = 24;
  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden bg-[#1D130D] border-t border-[#4A3222] py-3.5 px-2 select-none ${className}`}
    >
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2.5 sm:gap-4">
        {Array.from({ length: holeCount }).map((_, idx) => (
          <span
            key={idx}
            className="w-5 h-3.5 sm:w-7 sm:h-4 rounded-[4px] bg-[#C9BCA8]/85 shrink-0"
          />
        ))}
      </div>
    </div>
  );
};
