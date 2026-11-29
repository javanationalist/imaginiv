/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

/**
 * ArticleDetailSkeleton
 * Comprehensive responsive skeleton for the single article reading page.
 * Includes title, metadata, author, date, featured hero image, paragraphs,
 * section headings, and content blocks with smooth pulse/shimmer animation.
 */
export const ArticleDetailSkeleton: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto w-full animate-pulse" aria-busy="true" aria-label="Loading article manuscript">
      {/* Top Back Navigation Bar Skeleton */}
      <div className="flex items-center justify-between gap-2 sm:gap-4 pb-4 sm:pb-6 border-b border-[rgba(74,50,34,0.18)] mb-6 sm:mb-8 w-full">
        <div className="h-8 w-28 sm:w-32 bg-[#EBE0CB] rounded-lg" />
        <div className="h-8 w-20 sm:w-24 bg-[#EBE0CB] rounded-lg" />
      </div>

      {/* Main Manuscript */}
      <article className="space-y-8">
        {/* Title & Metadata Area */}
        <div className="space-y-4 mb-6">
          {/* Article Title */}
          <div className="space-y-2.5">
            <div className="h-8 sm:h-12 w-11/12 bg-[#EBE0CB] rounded-lg" />
            <div className="h-8 sm:h-12 w-3/5 bg-[#EBE0CB] rounded-lg" />
          </div>

          {/* Author & Date Metadata Bar */}
          <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-[rgba(74,50,34,0.12)]">
            {/* Author Avatar + Name */}
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#EBE0CB]" />
              <div className="h-4 w-28 bg-[#EBE0CB] rounded" />
            </div>

            <div className="w-1.5 h-1.5 rounded-full bg-[rgba(74,50,34,0.2)]" />

            {/* Date */}
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-[#EBE0CB]" />
              <div className="h-4 w-32 bg-[#EBE0CB] rounded" />
            </div>
          </div>
        </div>

        {/* Lead Excerpt Banner Skeleton */}
        <div className="p-4 sm:p-6 rounded-xl bg-[#FBF6EA] border-l-2 border-[#4A3222] border-t border-r border-b border-[rgba(74,50,34,0.14)] space-y-2.5">
          <div className="h-4 sm:h-5 w-full bg-[#EBE0CB] rounded" />
          <div className="h-4 sm:h-5 w-4/5 bg-[#EBE0CB] rounded" />
        </div>

        {/* Hero Featured Image Skeleton */}
        <div className="rounded-xl overflow-hidden border border-[rgba(74,50,34,0.18)] bg-[#EBE0CB] h-56 sm:h-80 md:h-[420px] w-full flex items-center justify-center relative">
          <div className="w-16 h-16 rounded-xl bg-[rgba(74,50,34,0.08)] flex items-center justify-center">
            <div className="w-8 h-8 rounded-lg bg-[rgba(74,50,34,0.12)]" />
          </div>
        </div>

        {/* Rendered Markdown Content Blocks */}
        <div className="p-4 sm:p-8 rounded-xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.14)] space-y-8">
          {/* Section 1 */}
          <div className="space-y-3">
            <div className="h-6 sm:h-7 w-64 bg-[#EBE0CB] rounded-lg mb-4" />
            <div className="space-y-2">
              <div className="h-4 w-full bg-[#EBE0CB] rounded" />
              <div className="h-4 w-full bg-[#EBE0CB] rounded" />
              <div className="h-4 w-11/12 bg-[#EBE0CB] rounded" />
              <div className="h-4 w-4/5 bg-[#EBE0CB] rounded" />
            </div>
          </div>

          {/* Callout Quote Box Skeleton */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#FBF6EA] border-l-2 border-[#4A3222] border-t border-r border-b border-[rgba(74,50,34,0.14)] space-y-2">
            <div className="h-4 w-11/12 bg-[#EBE0CB] rounded" />
            <div className="h-4 w-3/4 bg-[#EBE0CB] rounded" />
          </div>

          {/* Section 2 */}
          <div className="space-y-3">
            <div className="h-6 sm:h-7 w-52 bg-[#EBE0CB] rounded-lg mb-4" />
            <div className="space-y-2">
              <div className="h-4 w-full bg-[#EBE0CB] rounded" />
              <div className="h-4 w-11/12 bg-[#EBE0CB] rounded" />
              <div className="h-4 w-5/6 bg-[#EBE0CB] rounded" />
            </div>
          </div>

          {/* Section 3 Paragraphs */}
          <div className="space-y-2">
            <div className="h-4 w-full bg-[#EBE0CB] rounded" />
            <div className="h-4 w-full bg-[#EBE0CB] rounded" />
            <div className="h-4 w-2/3 bg-[#EBE0CB] rounded" />
          </div>
        </div>

        {/* Footer Return CTA Skeleton */}
        <div className="mt-12 pt-6 border-t border-[rgba(74,50,34,0.18)] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="h-4 w-44 bg-[#EBE0CB] rounded" />
          <div className="h-10 w-44 bg-[#4A3222]/40 rounded-lg" />
        </div>
      </article>
    </div>
  );
};

/**
 * ArticleListSkeleton
 * Responsive skeleton grid for the main articles directory page.
 */
export const ArticleListSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full"
      aria-busy="true"
      aria-label="Loading articles list"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="bg-[#FBF6EA] rounded-2xl border border-[rgba(74,50,34,0.18)] overflow-hidden flex flex-col h-full animate-pulse"
        >
          {/* Featured Image Placeholder */}
          <div className="h-44 w-full bg-[#EBE0CB] border-b border-[rgba(74,50,34,0.12)] relative" />

          {/* Card Content Skeleton */}
          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              {/* Date & Author Metadata */}
              <div className="flex items-center gap-2">
                <div className="h-4 w-24 bg-[#EBE0CB] rounded" />
                <div className="w-1.5 h-1.5 rounded-full bg-[rgba(74,50,34,0.2)]" />
                <div className="h-4 w-16 bg-[#EBE0CB] rounded" />
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <div className="h-5 w-4/5 bg-[#EBE0CB] rounded" />
                <div className="h-5 w-3/5 bg-[#EBE0CB] rounded" />
              </div>

              {/* Paragraph / Excerpt */}
              <div className="space-y-1.5 pt-1">
                <div className="h-3.5 w-full bg-[#EBE0CB] rounded" />
                <div className="h-3.5 w-11/12 bg-[#EBE0CB] rounded" />
                <div className="h-3.5 w-3/4 bg-[#EBE0CB] rounded" />
              </div>
            </div>

            {/* Card Action Footer */}
            <div className="pt-3 border-t border-[rgba(74,50,34,0.12)] flex items-center justify-between">
              <div className="h-4 w-20 bg-[#EBE0CB] rounded" />
              <div className="h-8 w-24 bg-[#EBE0CB] rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * ArticleAdminRowSkeleton
 * Responsive skeleton for the admin article manager list.
 */
export const ArticleAdminRowSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div className="space-y-3 w-full animate-pulse" aria-busy="true" aria-label="Loading articles archive">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="p-4 rounded-xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-12 h-12 rounded-lg bg-[#EBE0CB] shrink-0" />
            <div className="space-y-2 flex-1 min-w-0">
              <div className="h-4 w-2/5 bg-[#EBE0CB] rounded" />
              <div className="h-3 w-1/3 bg-[#EBE0CB] rounded" />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="h-6 w-16 bg-[#EBE0CB] rounded-full" />
            <div className="h-8 w-16 bg-[#EBE0CB] rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
};
