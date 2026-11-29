/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export interface PageTitleProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  categoryTag?: string;
  accentColor?: 'orange' | 'green' | 'blue' | 'primary';
  hidePlank?: boolean;
}

export const PageTitle: React.FC<PageTitleProps> = ({
  title,
  subtitle,
}) => {
  return (
    <div className="w-full space-y-4">
      {/* Plain text breadcrumb and back action on the same row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[rgba(74,50,34,0.12)]">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm font-body">
          <Link
            to="/"
            className="text-[#6B5645] hover:text-[#2B1D13] hover:underline underline-offset-2 transition-colors"
          >
            Creative Village
          </Link>
          <span aria-hidden="true" className="text-[#6B5645]/40 select-none">/</span>
          <span className="text-[#2B1D13] font-semibold">{title}</span>
        </nav>

        <Link
          to="/"
          className="btn-secondary !py-1.5 !px-3.5 !min-h-[36px] text-xs sm:text-sm inline-flex items-center gap-1.5 font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Village Map</span>
        </Link>
      </div>

      {/* Optional Editorial Subtitle Section if provided */}
      {subtitle && (
        <div className="py-2">
          <h1 className="font-display text-2xl sm:text-3xl text-[#2B1D13] tracking-tight">
            {title}
          </h1>
          <p className="mt-1 text-sm sm:text-base text-[#6B5645] font-body max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
};

PageTitle.displayName = 'PageTitle';
