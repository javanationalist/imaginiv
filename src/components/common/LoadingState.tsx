/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';

export interface LoadingStateProps {
  message?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading studio archive...',
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center select-none">
      <div className="w-11 h-11 rounded-full bg-[#FCF9F3] border border-[#DFD2BD] flex items-center justify-center mb-3.5">
        <Loader2 className="w-5 h-5 text-[#9A3B16] animate-spin" />
      </div>
      <p className="text-sm font-medium text-[#593E28]">{message}</p>
    </div>
  );
};
