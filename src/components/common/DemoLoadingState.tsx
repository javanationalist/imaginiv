/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';

export const DemoLoadingState: React.FC = () => {
  return (
    <div className="w-full space-y-6 select-none py-2">
      {/* Central Status Indicator */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] flex flex-col items-center justify-center text-center relative overflow-hidden">
        <div className="w-12 h-12 rounded-xl bg-[#EBE0CB] border border-[rgba(74,50,34,0.14)] flex items-center justify-center mb-3">
          <Loader2 className="w-6 h-6 text-[#A34A1A] animate-spin" strokeWidth={2.2} />
        </div>

        <h3 className="font-display font-serif text-lg sm:text-xl text-[#2B1D13] font-semibold tracking-normal mb-1">
          Curating Atelier Content...
        </h3>
        <p className="text-xs sm:text-sm text-[#6B5645] font-normal max-w-md">
          This sector is being prepared for upcoming publication by Imaginiv.
        </p>
      </div>

      {/* Skeleton Cards Loader Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {[1, 2, 3].map((index) => (
          <div
            key={index}
            className="p-5 sm:p-6 rounded-2xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] animate-pulse space-y-4 relative"
          >
            {/* Header skeleton */}
            <div className="flex items-center justify-between">
              <div className="h-5 w-24 bg-[#EBE0CB] rounded-md" />
              <div className="h-4 w-12 bg-[#EBE0CB] rounded" />
            </div>

            {/* Banner skeleton */}
            <div className="w-full h-36 sm:h-40 rounded-xl bg-[#EBE0CB] border border-[rgba(74,50,34,0.12)]" />

            {/* Text line skeletons */}
            <div className="space-y-2 pt-1">
              <div className="h-4 w-3/4 bg-[#EBE0CB] rounded" />
              <div className="h-3.5 w-full bg-[#EBE0CB] rounded" />
              <div className="h-3.5 w-5/6 bg-[#EBE0CB] rounded" />
            </div>

            {/* Footer skeleton */}
            <div className="pt-4 border-t border-[rgba(74,50,34,0.12)] flex items-center justify-between">
              <div className="h-4 w-20 bg-[#EBE0CB] rounded" />
              <div className="h-8 w-24 bg-[#EBE0CB] rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
