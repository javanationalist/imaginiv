/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Header } from '../common/Header';

export interface ArticleShellProps {
  children: React.ReactNode;
  className?: string;
}

export const ArticleShell: React.FC<ArticleShellProps> = ({
  children,
  className = '',
}) => {
  return (
    <div className="w-full flex-1 flex flex-col bg-[#FAF5EC] text-[#381E0A] relative">
      {/* 1. Global Unified Wood Navbar (Fixed at top of screen) */}
      <Header />

      {/* 2. Full-Screen Article Content Area */}
      <main className="flex-1 w-full mt-14 sm:mt-16 min-w-0 flex flex-col pb-10 sm:pb-12">
        <div className={`w-full flex-1 ${className}`}>
          {children}
        </div>
      </main>
    </div>
  );
};
