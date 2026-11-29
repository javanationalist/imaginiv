/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { Moon } from 'lucide-react';
import { PageShell } from '../components/common/PageShell';

export interface PageUnavailablePageProps {
  pageTitle?: string;
}

export const PageUnavailablePage: React.FC<PageUnavailablePageProps> = ({
  pageTitle = 'Village Sector Resting'
}) => {
  return (
    <PageShell>
      <div className="max-w-xl mx-auto py-8 sm:py-14 text-center">
        {/* Animated Village Resting Emblem */}
        <div className="relative inline-block mb-6">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#EBE0CB] border border-[rgba(74,50,34,0.18)] flex items-center justify-center text-[#A34A1A] mx-auto shadow-xs">
            <Moon className="w-8 h-8 sm:w-10 sm:h-10" />
          </div>
        </div>

        {/* Title */}
        <div className="text-xs font-semibold uppercase tracking-wider text-[#A34A1A] mb-3">
          Notice · Village Gate
        </div>

        <h1 className="font-display font-serif text-2xl sm:text-4xl text-[#2B1D13] mb-3">
          {pageTitle} is Currently Resting
        </h1>

        <p className="text-sm sm:text-base text-[#6B5645] font-normal leading-relaxed mb-8 max-w-md mx-auto">
          This creative sector has been temporarily paused for maintenance and curation by studio administrators. All other active sectors remain open and welcoming.
        </p>

        {/* Action Button */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/#directory"
            className="px-6 py-3 rounded-xl bg-[#4A3222] text-[#F4ECDD] text-sm sm:text-base font-semibold hover:bg-[#381E0A] transition-colors flex items-center justify-center cursor-pointer w-full sm:w-auto"
          >
            <span>Return to Village Directory</span>
          </Link>
          <Link
            to="/"
            className="px-6 py-3 rounded-xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] hover:bg-[#F4ECDD] text-[#2B1D13] text-sm sm:text-base font-semibold transition-colors flex items-center justify-center cursor-pointer w-full sm:w-auto"
          >
            <span>Village Homepage</span>
          </Link>
        </div>
      </div>
    </PageShell>
  );
};
