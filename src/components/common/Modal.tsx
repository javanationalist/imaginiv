/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 editorial-modal-backdrop animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FCF9F3] border border-[#DFD2BD] rounded-2xl shadow-[0_24px_60px_rgba(20,11,5,0.32)] overflow-hidden animate-in zoom-in-95 duration-200 relative"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Editorial Dialog Header */}
        <div className="px-6 py-4 bg-[#FAF6EE] border-b border-[#DFD2BD] flex items-center justify-between gap-4">
          <h3 className="font-display text-lg sm:text-xl font-medium text-[#1F130A] line-clamp-1">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full border border-[#DFD2BD] bg-white hover:bg-[#F0E7D6] text-[#593E28] hover:text-[#1F130A] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        {/* Dialog Body */}
        <div className="p-5 sm:p-6 max-h-[75vh] overflow-y-auto text-[#1F130A]">
          {children}
        </div>
      </div>
    </div>
  );
};
