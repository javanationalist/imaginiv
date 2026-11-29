/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, ExternalLink } from 'lucide-react';
import { ImaginersMember } from '../../types';
import { formatSocialHref } from './SocialIcon';
import { soundManager } from '../../services/soundService';

interface MemberDetailModalProps {
  member: ImaginersMember | null;
  onClose: () => void;
}

interface ProfileField {
  key: string;
  label: string;
  prefix: string;
  value: string;
  isLink?: boolean;
  href?: string;
}

export const MemberDetailModal: React.FC<MemberDetailModalProps> = ({
  member,
  onClose,
}) => {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);

  // Extract Instagram data cleanly
  const instagramData = useMemo(() => {
    if (!member) return { display: '-', url: '' };

    const igItem = member.social_media?.find(
      (s) => s.platform.toLowerCase() === 'instagram'
    );

    if (!igItem || !igItem.value_or_url.trim()) {
      return { display: '-', url: '' };
    }

    const raw = igItem.value_or_url.trim();
    let display = raw;
    let url = raw;

    if (raw.includes('instagram.com/')) {
      const parts = raw.split('instagram.com/');
      const userPart = parts[1]?.split(/[?/#]/)[0] || '';
      if (userPart) {
        display = `@${userPart}`;
      }
    } else if (!raw.startsWith('@') && !raw.startsWith('http')) {
      display = `@${raw}`;
    }

    url = formatSocialHref('Instagram', raw);

    return { display, url };
  }, [member]);

  // Define the 4 fields in exact required order: Nama, NIM, Role, Instagram
  const fields: ProfileField[] = useMemo(() => {
    if (!member) return [];

    return [
      {
        key: 'Nama',
        label: 'Nama',
        prefix: 'Nama: ',
        value: member.name || '-',
      },
      {
        key: 'NIM',
        label: 'NIM',
        prefix: 'NIM: ',
        value: member.nim?.trim() ? member.nim.trim() : '-',
      },
      {
        key: 'Role',
        label: 'Role',
        prefix: 'Role: ',
        value: member.role || '-',
      },
      {
        key: 'Instagram',
        label: 'Instagram',
        prefix: 'Instagram: ',
        value: instagramData.display,
        isLink: Boolean(instagramData.url && instagramData.display !== '-'),
        href: instagramData.url,
      },
    ];
  }, [member, instagramData]);

  // Typewriter animation state
  const [currentLineIndex, setCurrentLineIndex] = useState<number>(0);
  const [currentCharIndex, setCurrentCharIndex] = useState<number>(0);

  // Check user preference for reduced motion
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Reset animation whenever a new member is selected or opened
  useEffect(() => {
    if (!member) return;

    if (prefersReducedMotion) {
      setCurrentLineIndex(fields.length);
      setCurrentCharIndex(9999);
      return;
    }

    setCurrentLineIndex(0);
    setCurrentCharIndex(0);
  }, [member, fields.length, prefersReducedMotion]);

  // Typewriter effect ticker: 35ms per character
  useEffect(() => {
    if (!member || prefersReducedMotion) return;

    if (currentLineIndex >= fields.length) {
      return;
    }

    const activeField = fields[currentLineIndex];
    if (!activeField) return;

    const fullLineLength = activeField.prefix.length + activeField.value.length;

    const timer = setTimeout(() => {
      if (currentCharIndex < fullLineLength) {
        setCurrentCharIndex((prev) => prev + 1);
      } else {
        setCurrentLineIndex((prev) => prev + 1);
        setCurrentCharIndex(0);
      }
    }, 35);

    return () => {
      clearTimeout(timer);
    };
  }, [member, currentLineIndex, currentCharIndex, fields, prefersReducedMotion]);

  // Trap keyboard and Escape key
  useEffect(() => {
    if (!member) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundManager.playClick();
        onClose();
      }

      if (e.key === 'Tab' && modalContainerRef.current) {
        const focusable = modalContainerRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [member, onClose]);

  if (!member) return null;

  const photoUrl = member.photo_url || member.picture_url || '';

  const handleSkipTyping = () => {
    setCurrentLineIndex(fields.length);
    setCurrentCharIndex(9999);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#2B1D13]/40 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
      aria-hidden="false"
    >
      {/* Paper Surface Landscape Modal Container (large radius, hairline border, 24px/60px soft shadow) */}
      <div
        ref={modalContainerRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Profile: ${member.name}`}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[840px] max-h-[90vh] bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-2xl shadow-[0_24px_60px_rgba(43,29,19,0.25)] overflow-hidden flex flex-col md:flex-row items-stretch select-text animate-in fade-in zoom-in-95 duration-250 ease-out"
      >
        {/* Close (X) Button positioned at the top right of the modal */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={() => {
            soundManager.playClick();
            onClose();
          }}
          aria-label="Tutup modal profil"
          title="Tutup (Esc)"
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 w-9 h-9 rounded-full bg-[#FBF6EA] hover:bg-[#F4ECDD] text-[#2B1D13] border border-[rgba(74,50,34,0.18)] flex items-center justify-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#2B1D13]"
        >
          <X className="w-4 h-4" strokeWidth={2} />
        </button>

        {/* LEFT / TOP HALF: Member Photo (4:5 on mobile stack, full height on desktop landscape) */}
        <div className="w-full md:w-1/2 aspect-[4/5] md:aspect-auto md:h-full relative bg-[#EBE0CB] overflow-hidden shrink-0">
          {photoUrl ? (
            <>
              <img
                src={photoUrl}
                alt={member.name || member.role}
                className="w-full h-full object-cover object-center pointer-events-none"
                loading="eager"
              />
              <div className="absolute inset-0 bg-[#F4ECDD] mix-blend-multiply opacity-10 pointer-events-none" />
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#6B5645]/60 p-6 text-center">
              <span className="font-body text-sm">Foto Profil</span>
            </div>
          )}

          {/* Hairline subtle divider */}
          <div className="hidden md:block absolute inset-y-0 right-0 w-px bg-[rgba(74,50,34,0.14)] pointer-events-none" />
        </div>

        {/* RIGHT / BOTTOM HALF: Text Content (Fraunces & Hanken Grotesk typography) */}
        <div 
          onClick={handleSkipTyping}
          className="w-full md:w-1/2 flex flex-col justify-center p-6 sm:p-8 md:p-10 bg-[#FBF6EA] relative overflow-y-auto cursor-pointer"
          title="Klik teks untuk mempercepat pengetikan"
        >
          {/* Subtle Sector Header Marker */}
          <div className="flex items-center gap-1.5 text-xs font-body uppercase tracking-wider text-[#6B5645] mb-3 select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D9772F] shrink-0" />
            <span className="truncate">The Imaginers Guild</span>
          </div>

          {/* Profile Fields: Nama, NIM, Role, Instagram */}
          <div className="space-y-3 sm:space-y-4">
            {fields.map((field, fieldIndex) => {
              let renderedCharsCount = 0;
              let isCurrentlyTypingThisLine = false;

              if (fieldIndex < currentLineIndex) {
                renderedCharsCount = field.prefix.length + field.value.length;
              } else if (fieldIndex === currentLineIndex) {
                renderedCharsCount = currentCharIndex;
                isCurrentlyTypingThisLine = true;
              } else {
                renderedCharsCount = 0;
              }

              let visibleLabel = '';
              let visibleValue = '';

              if (renderedCharsCount <= field.prefix.length) {
                visibleLabel = field.prefix.slice(0, renderedCharsCount);
                visibleValue = '';
              } else {
                visibleLabel = field.prefix;
                visibleValue = field.value.slice(0, renderedCharsCount - field.prefix.length);
              }

              return (
                <div 
                  key={field.key} 
                  className="flex items-baseline flex-wrap leading-normal"
                >
                  {/* Label */}
                  {visibleLabel && (
                    <span className="font-display text-[#6B5645] font-semibold text-xs sm:text-sm mr-2 shrink-0">
                      {visibleLabel}
                    </span>
                  )}

                  {/* Value */}
                  {visibleValue && (
                    field.isLink && field.href ? (
                      <a
                        href={field.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundManager.playClick();
                        }}
                        className="font-body font-semibold text-[#A34A1A] hover:underline underline-offset-2 transition-colors inline-flex items-center gap-1 text-sm sm:text-base break-all"
                        title={`Buka Instagram ${visibleValue}`}
                      >
                        <span>{visibleValue}</span>
                        <ExternalLink className="w-3.5 h-3.5 inline-block shrink-0 opacity-80" />
                      </a>
                    ) : field.key === 'NIM' ? (
                      <span className="font-mono font-medium text-[#2B1D13] text-xs sm:text-sm break-words">
                        {visibleValue}
                      </span>
                    ) : field.key === 'Nama' ? (
                      <span className="font-display font-semibold text-[#2B1D13] text-base sm:text-lg lg:text-xl break-words">
                        {visibleValue}
                      </span>
                    ) : (
                      <span className="font-body font-medium text-[#2B1D13] text-sm sm:text-base break-words">
                        {visibleValue}
                      </span>
                    )
                  )}

                  {/* Typewriter Cursor */}
                  {isCurrentlyTypingThisLine && (
                    <span
                      className="inline-block w-1.5 h-4 bg-[#D9772F] ml-1 animate-pulse align-middle"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Keyboard shortcut hint */}
          <div className="hidden sm:block mt-6 pt-3 border-t border-[rgba(74,50,34,0.12)] text-[11px] font-body text-[#6B5645]/80 select-none">
            <span>Tekan <kbd className="px-1.5 py-0.5 rounded bg-[#EBE0CB] border border-[rgba(74,50,34,0.15)] font-mono text-[10px] text-[#2B1D13]">ESC</kbd> untuk menutup</span>
          </div>
        </div>
      </div>
    </div>
  );
};
