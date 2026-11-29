/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ScrollText, Cookie, Mail, ArrowRight } from 'lucide-react';
import { PageShell } from '../components/common/PageShell';
import { PageTitle } from '../components/common/PageTitle';

export type LegalDocumentType = 'privacy' | 'terms' | 'cookies';

interface LegalSection {
  heading: string;
  body: string[];
}

interface LegalDocumentConfig {
  title: string;
  subtitle: string;
  categoryTag: string;
  lastUpdated: string;
  icon: React.ReactNode;
  accentColor: 'blue' | 'orange' | 'green' | 'primary';
  sections: LegalSection[];
}

const LEGAL_DOCUMENTS: Record<LegalDocumentType, LegalDocumentConfig> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How Imaginiv respects, protects, and handles visitor and collaborator information across our digital village.',
    categoryTag: 'Legal Charter',
    lastUpdated: 'November 2026',
    icon: <ShieldCheck className="w-8 h-8 text-[#2F8FE0]" strokeWidth={2.3} />,
    accentColor: 'blue',
    sections: [
      {
        heading: '1. Information We Collect',
        body: [
          'Imaginiv collects only the minimal information necessary to operate our public portfolio, editorial archive, and studio inquiries. Public visitors can browse all creative sectors and articles without creating an account.',
          'When you contact us directly via email or messaging channels, we receive only the contact details and inquiry text you voluntarily share with our studio team.',
        ],
      },
      {
        heading: '2. How We Use Information',
        body: [
          'Information provided during direct inquiries is used solely to respond to creative commissions, collaborations, or press requests. We never sell, rent, or trade visitor data with third-party data brokers.',
          'Local browser preferences—such as village sound toggle state—are stored strictly on your device to remember your accessibility and audio choices.',
        ],
      },
      {
        heading: '3. Data Protection & Your Rights',
        body: [
          'Authorized studio administrators access CMS records through authenticated sessions protected by role-based access controls. You may request access to, correction of, or deletion of any correspondence you have sent to Imaginiv at any time.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Guidelines governing the use of Imaginiv’s creative showcase, editorial publications, and studio materials.',
    categoryTag: 'Legal Charter',
    lastUpdated: 'November 2026',
    icon: <ScrollText className="w-8 h-8 text-[#A05C25]" strokeWidth={2.3} />,
    accentColor: 'orange',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        body: [
          'By accessing or browsing the Imaginiv website, you agree to comply with these Terms of Service and all applicable intellectual property and communications laws.',
        ],
      },
      {
        heading: '2. Intellectual Property & Creative Authorship',
        body: [
          'All original artwork, wooden village interface motifs, character mascots, films, photography, editorial essays, and brand systems published on this site remain the intellectual property of Imaginiv or their credited creators.',
          'You may share links to our public articles and portfolio showcases for editorial or non-commercial reference with clear attribution, but you may not reproduce, redistribute, or train automated models on our original assets without prior written consent.',
        ],
      },
      {
        heading: '3. External Links & Commissions',
        body: [
          'Our site includes links to verified social channels and partner platforms. Imaginiv is not responsible for the content or privacy practices of external websites. All client commissions are governed by separate written studio agreements.',
        ],
      },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    subtitle: 'Transparent overview of essential cookies and local browser storage used inside the Imaginiv village.',
    categoryTag: 'Legal Charter',
    lastUpdated: 'November 2026',
    icon: <Cookie className="w-8 h-8 text-[#52C01B]" strokeWidth={2.3} />,
    accentColor: 'green',
    sections: [
      {
        heading: '1. Essential Storage & Session Tokens',
        body: [
          'Imaginiv uses strictly necessary browser storage and session tokens to keep navigation responsive, remember your sound effects preference, and authenticate authorized studio administrators.',
        ],
      },
      {
        heading: '2. No Invasive Ad Tracking',
        body: [
          'We do not deploy third-party advertising trackers, cross-site behavioral profiling cookies, or hidden telemetry scripts across our public pages.',
        ],
      },
      {
        heading: '3. Managing Browser Preferences',
        body: [
          'You can clear or disable cookies and local storage at any time through your browser settings. Clearing local storage simply resets optional preferences such as your village audio toggle.',
        ],
      },
    ],
  },
};

export const LegalPage: React.FC<{ type: LegalDocumentType }> = ({ type }) => {
  const doc = LEGAL_DOCUMENTS[type];

  useEffect(() => {
    document.title = `${doc.title} - Imaginiv`;
  }, [doc.title]);

  return (
    <PageShell>
      <PageTitle
        title={doc.title}
        subtitle={doc.subtitle}
        icon={doc.icon}
        categoryTag={doc.categoryTag}
        accentColor={doc.accentColor}
      />

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b-2 border-[#D6BC90]">
          <p className="text-xs sm:text-sm font-bold text-[#6B492B]">
            Effective Date: <span className="text-[#381E0A] tabular-nums">{doc.lastUpdated}</span>
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-bold">
            <Link
              to="/privacy"
              className={`hover:underline underline-offset-4 ${
                type === 'privacy' ? 'text-[#166EBF] underline' : 'text-[#6B492B] hover:text-[#381E0A]'
              }`}
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className={`hover:underline underline-offset-4 ${
                type === 'terms' ? 'text-[#166EBF] underline' : 'text-[#6B492B] hover:text-[#381E0A]'
              }`}
            >
              Terms of Service
            </Link>
            <Link
              to="/cookies"
              className={`hover:underline underline-offset-4 ${
                type === 'cookies' ? 'text-[#166EBF] underline' : 'text-[#6B492B] hover:text-[#381E0A]'
              }`}
            >
              Cookie Policy
            </Link>
          </div>
        </div>

        <div className="space-y-5">
          {doc.sections.map((section) => (
            <section
              key={section.heading}
              className="game-parchment-inner p-5 sm:p-6 space-y-2.5"
            >
              <h2 className="font-display text-lg sm:text-xl text-[#381E0A]">
                {section.heading}
              </h2>
              {section.body.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="text-sm sm:text-base text-[#4F2D12] leading-relaxed font-medium"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="game-parchment-inner p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-base sm:text-lg text-[#381E0A]">
              Questions about this charter?
            </h3>
            <p className="text-xs sm:text-sm text-[#6B492B] font-semibold">
              Reach our studio team directly at imaginiv@tuta.io for clarifications or data requests.
            </p>
          </div>
          <a
            href="mailto:imaginiv@tuta.io"
            className="game-btn-blue text-xs sm:text-sm !py-2.5 !px-5 inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
          >
            <Mail className="w-4 h-4" />
            <span>Contact Studio</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </PageShell>
  );
};
