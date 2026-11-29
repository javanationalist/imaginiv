/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export interface EmptyContentPlaceholderProps {
  pageName: string;
  description?: string;
}

export const EmptyContentPlaceholder: React.FC<EmptyContentPlaceholderProps> = ({
  pageName,
  description = 'This studio section is currently in curatorial preparation. Database schemas and publishing workflows are primed for upcoming releases.',
}) => {
  return (
    <div className="bg-[#FCF9F3] border border-[#DFD2BD] p-8 sm:p-14 rounded-2xl text-center flex flex-col items-center justify-center my-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A3B16] mb-3">
        In Curatorial Preparation
      </p>

      <h3 className="font-display text-2xl sm:text-3xl font-medium text-[#1F130A] mb-3">
        {pageName}
      </h3>

      <p className="max-w-md text-sm sm:text-base text-[#593E28] leading-relaxed">
        {description}
      </p>
    </div>
  );
};
