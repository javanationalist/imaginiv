/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Info,
  Mail,
  MessageCircle,
  Instagram,
  Linkedin,
  ShieldCheck,
  ScrollText,
  Cookie,
  Scale,
} from 'lucide-react';
import { soundManager } from '../../services/soundService';
import { BRAND_ASSETS } from '../../utils/brand';
import { usePageVisibility } from '../../context/PageVisibilityContext';

interface ContactItem {
  label: string;
  value: string;
  action: string;
  icon: React.ComponentType<{ className?: string }>;
  isExternal?: boolean;
}

interface SocialLinkItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  isExternal?: boolean;
}

interface LegalLinkItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  visibilityId?: string;
}

const CONTACT_ITEMS: ContactItem[] = [
  {
    label: 'Email',
    value: 'imaginiv@tuta.io',
    action: 'mailto:imaginiv@tuta.io',
    icon: Mail,
    isExternal: false,
  },
  {
    label: 'WhatsApp',
    value: '+62 851 9629 3078',
    action: 'https://wa.me/6285196293078',
    icon: MessageCircle,
    isExternal: true,
  },
  {
    label: 'Instagram',
    value: '@imaginiv.id',
    action: 'https://instagram.com/imaginiv.id',
    icon: Instagram,
    isExternal: true,
  },
];

const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    label: 'Instagram',
    href: 'https://instagram.com/imaginiv.id',
    icon: Instagram,
    isExternal: true,
  },
  {
    label: 'WhatsApp',
    href: 'https://wa.me/6285196293078',
    icon: MessageCircle,
    isExternal: true,
  },
  {
    label: 'LinkedIn',
    href: 'https://linkedin.com',
    icon: Linkedin,
    isExternal: true,
  },
  {
    label: 'Email Imaginiv',
    href: 'mailto:imaginiv@tuta.io',
    icon: Mail,
    isExternal: false,
  },
];

const LEGAL_LINKS: LegalLinkItem[] = [
  {
    label: 'Privacy Policy',
    to: '/privacy',
    icon: ShieldCheck,
  },
  {
    label: 'Terms of Service',
    to: '/terms',
    icon: ScrollText,
  },
  {
    label: 'Cookie Policy',
    to: '/cookies',
    icon: Cookie,
  },
  {
    label: 'AI Ethics',
    to: '/aiethics',
    icon: Scale,
    visibilityId: 'ai-ethics',
  },
];

export const GameFooter: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const { isPageVisible } = usePageVisibility();

  const toggleInfo = () => {
    soundManager.playClick();
    setIsExpanded((prev) => !prev);
  };

  const visibleLegalLinks = LEGAL_LINKS.filter(
    (item) => !item.visibilityId || isPageVisible(item.visibilityId)
  );

  const currentYear = new Date().getFullYear();

  return (
    <footer
      id="footer"
      className="w-full mt-auto relative z-20 select-none"
      aria-label="Site Footer"
    >
      {/* Cartoon Grass Tufts along Top Wooden Lip */}
      <div
        className="w-full h-4 overflow-hidden flex items-end -mb-0.5 pointer-events-none"
        aria-hidden="true"
      >
        <div className="w-full flex justify-between">
          {Array.from({ length: 32 }).map((_, i) => (
            <div
              key={i}
              className="w-6 h-3.5 bg-[#8FD14F] rounded-t-full border-t-2 border-l-2 border-[#2B1B12]"
            />
          ))}
        </div>
      </div>

      {/* Main Carved Wooden Board */}
      <div className="bg-gradient-to-b from-[#9C6538] via-[#7E4A20] to-[#522C10] border-t-[4px] border-[#2B1B12] pt-9 pb-8 px-4 sm:px-6 lg:px-8 text-white relative shadow-[inset_0_4px_0_rgba(255,230,180,0.28),inset_0_-4px_0_rgba(25,10,2,0.45)]">
        {/* Decorative Brass Corner Rivets */}
        <span className="hidden sm:inline-block game-nail absolute top-3.5 left-4 pointer-events-none" aria-hidden="true" />
        <span className="hidden sm:inline-block game-nail absolute bottom-3.5 left-4 pointer-events-none" aria-hidden="true" />
        <span className="hidden sm:inline-block game-nail absolute bottom-3.5 right-4 pointer-events-none" aria-hidden="true" />

        {/* Contact Info Toggle Button in Top Right Corner */}
        <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-6 z-20">
          <button
            type="button"
            onClick={toggleInfo}
            aria-expanded={isExpanded}
            aria-controls="footer-contact-panel"
            aria-label={isExpanded ? 'Collapse contact information' : 'Expand contact information'}
            title={isExpanded ? 'Hide Contact Info' : 'Show Contact Info'}
            className={`
              w-10 h-10 rounded-full flex items-center justify-center
              border-2 transition-all duration-200 cursor-pointer
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD54F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#7E4A20]
              ${
                isExpanded
                  ? 'bg-[#FFD54F] border-[#5D2B03] text-[#3E1B02] shadow-[0_3px_0_#3E1B02]'
                  : 'bg-[#522C10]/85 border-[#FAF0D4]/35 text-[#FAF0D4] hover:text-white hover:bg-[#522C10] hover:border-[#FAF0D4]/75 shadow-[0_3px_0_#240F02]'
              }
            `}
          >
            <Info className="w-4.5 h-4.5" strokeWidth={2.4} />
          </button>
        </div>

        <div className="max-w-[1200px] mx-auto flex flex-col items-center justify-center text-center">
          {/* Expandable Direct Contact Information Panel */}
          <div
            id="footer-contact-panel"
            className={`w-full max-w-2xl overflow-hidden transition-[max-height,opacity,margin] duration-300 ease-in-out ${
              isExpanded
                ? 'max-h-96 opacity-100 mb-7 pt-1'
                : 'max-h-0 opacity-0 mb-0 pt-0 pointer-events-none'
            }`}
            aria-hidden={!isExpanded}
          >
            <div className="rounded-2xl bg-[#3D1E08]/90 border-2 border-[#452106] p-4 sm:p-5 text-left shadow-[0_4px_0_#240F02,inset_0_1px_0_rgba(255,230,180,0.18)]">
              <div className="flex items-center justify-between pb-2.5 mb-3.5 border-b border-[#FAF0D4]/15">
                <h3 className="font-display text-sm sm:text-base text-[#FAF0D4] tracking-wide">
                  Direct Contact
                </h3>
                <span className="text-xs font-sans text-[#FAF0D4]/70 font-semibold">
                  Studio Inquiries
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {CONTACT_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.label}
                      href={item.action}
                      target={item.isExternal ? '_blank' : undefined}
                      rel={item.isExternal ? 'noopener noreferrer' : undefined}
                      onClick={() => soundManager.playClick()}
                      className="group flex flex-col p-3 rounded-xl bg-[#2E1404]/75 border border-[#FAF0D4]/15 hover:border-[#FFD54F]/60 hover:bg-[#2E1404] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD54F]"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-sans font-semibold text-[#FAF0D4]/75 mb-1">
                        <Icon className="w-3.5 h-3.5 text-[#FFD54F] shrink-0" />
                        <span>{item.label}</span>
                      </div>
                      <span className="text-xs sm:text-sm font-sans font-bold text-[#FAF0D4] group-hover:text-[#FFD54F] transition-colors duration-200 truncate">
                        {item.value}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Centered Brand Logo */}
          <Link
            to="/"
            onClick={() => soundManager.playClick()}
            className="inline-flex items-center justify-center min-h-[44px] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD54F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#7E4A20] rounded-xl"
            aria-label="Imaginiv Home"
          >
            <img
              src={BRAND_ASSETS.logoUrl}
              alt="Imaginiv"
              referrerPolicy="no-referrer"
              className="object-contain max-w-full w-auto h-20 sm:h-24 md:h-28 drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
            />
          </Link>

          {/* Social Media Icons Row (Wooden Circle Buttons) */}
          <div
            className="mt-5 flex flex-wrap items-center justify-center gap-3"
            role="group"
            aria-label="Social Media Links"
          >
            {SOCIAL_LINKS.map((social) => {
              const Icon = social.icon;
              return (
                <a
                  key={social.label}
                  href={social.href}
                  target={social.isExternal ? '_blank' : undefined}
                  rel={social.isExternal ? 'noopener noreferrer' : undefined}
                  onClick={() => soundManager.playClick()}
                  aria-label={social.label}
                  title={social.label}
                  className="game-wood-circle-btn !w-11 !h-11 text-[#FAF0D4] hover:text-[#FFD54F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD54F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#6E3B14]"
                >
                  <Icon className="w-5 h-5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]" strokeWidth={2.2} />
                </a>
              );
            })}
          </div>

          {/* Legal Links Navigation */}
          <nav
            aria-label="Legal Navigation"
            className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:gap-x-5"
          >
            {visibleLegalLinks.map((item, idx) => {
              const Icon = item.icon;
              return (
                <React.Fragment key={item.to}>
                  {idx > 0 && (
                    <span
                      className="hidden sm:inline text-[#FAF0D4]/35 select-none"
                      aria-hidden="true"
                    >
                      &middot;
                    </span>
                  )}
                  <Link
                    to={item.to}
                    onClick={() => soundManager.playClick()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-sans font-bold text-[#FAF0D4]/90 hover:text-[#FFD54F] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD54F]"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#FFD54F]/90 shrink-0" strokeWidth={2.2} />
                    <span>{item.label}</span>
                  </Link>
                </React.Fragment>
              );
            })}
          </nav>

          {/* Carved Timber Groove & Site Copyright */}
          <div className="w-full max-w-2xl mt-5 pt-4 border-t-2 border-[#3E1B02]/65 shadow-[inset_0_1px_0_rgba(255,230,180,0.16)] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm font-sans text-[#FAF0D4]/85">
            <p className="tabular-nums tracking-wide text-center sm:text-left">
              &copy; {currentYear} Imaginiv. All rights reserved.
            </p>
            <p className="text-xs text-[#FAF0D4]/70 tracking-wide text-center sm:text-right">
              Handcrafted Creative Village &amp; Media Atelier
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
