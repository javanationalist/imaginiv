/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle } from 'lucide-react';

export interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({ message, onRetry }) => {
  return (
    <div className="bg-[#FCF9F3] p-6 sm:p-8 rounded-2xl border border-[#E5B8B0] text-center my-4">
      <div className="w-11 h-11 mx-auto rounded-full bg-[#FDECEC] border border-[#F2B8B5] flex items-center justify-center text-[#8C1D18] mb-3">
        <AlertCircle className="w-5 h-5" />
      </div>
      <p className="text-sm sm:text-base font-medium text-[#5C1A15] mb-4">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn-editorial-secondary px-4 py-2 text-xs"
        >
          Try Again
        </button>
      )}
    </div>
  );
};
