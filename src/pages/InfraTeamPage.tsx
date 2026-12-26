/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Users, ArrowRight } from 'lucide-react';
import { PageShell } from '../components/common/PageShell';
import { PageTitle } from '../components/common/PageTitle';
import { ImaginersPageData, ImaginersMember } from '../types';
import { SmartImage } from '../components/common/SmartImage';
import { imaginersService } from '../services/imaginersService';
import { SocialIcon, formatSocialHref } from '../components/imaginers/SocialIcon';
import { MemberDetailModal } from '../components/imaginers/MemberDetailModal';
import { soundManager } from '../services/soundService';

// Cleans decorative emoji without altering words or sentence meaning
function sanitizeEmoji(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const InfraTeamPage: React.FC = () => {
  const [pageData, setPageData] = useState<ImaginersPageData>({
    title: '',
    description: '',
  });
  const [members, setMembers] = useState<ImaginersMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected member for Landscape Detail Modal
  const [selectedMember, setSelectedMember] = useState<ImaginersMember | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const handleOpenMemberModal = (member: ImaginersMember) => {
    soundManager.playClick();
    setSelectedMember(member);
  };

  const handleCloseMemberModal = () => {
    const memberId = selectedMember?.id;
    setSelectedMember(null);
    if (memberId && cardRefs.current[memberId]) {
      cardRefs.current[memberId]?.focus();
    }
  };

  // Dynamic Document Title
  useEffect(() => {
    if (pageData.title && pageData.title.trim()) {
      document.title = `${pageData.title.trim()} – Imaginiv`;
    } else {
      document.title = 'The Imaginers – Imaginiv';
    }
  }, [pageData.title]);

  // Fetch page info and members from Supabase
  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      setLoading(true);
      try {
        const [pageRes, membersRes] = await Promise.all([
          imaginersService.getPageData(),
          imaginersService.getMembers(),
        ]);

        if (isMounted) {
          setPageData(pageRes);
          setMembers(membersRes);
        }
      } catch (err) {
        console.error('Failed to load The Imaginers public data:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  const displayTitle = pageData.title && pageData.title.trim().length > 0 ? sanitizeEmoji(pageData.title) : 'The Imaginers';
  const rawDescription = pageData.description ? sanitizeEmoji(pageData.description) : '';
  const hasDescription = Boolean(rawDescription.length > 0);

  return (
    <PageShell
      topBar={
        <PageTitle
          title={displayTitle}
          hidePlank
        />
      }
    >
      {/* 1. Left-aligned Editorial Page Information Section */}
      <div className="text-left max-w-3xl mb-8 sm:mb-10 space-y-2 motion-reveal">
        <h1 className="font-display text-3xl sm:text-4xl text-[#2B1D13] tracking-tight leading-tight">
          {displayTitle}
        </h1>

        {hasDescription && (
          <p className="text-sm sm:text-base text-[#6B5645] font-body leading-relaxed max-w-2xl">
            {rawDescription}
          </p>
        )}
      </div>

      {/* 2. Main Content: Members Showcase (Responsive 4 columns desktop, 2 tablet, 1 mobile) */}
      <div className="w-full mb-8">
        {loading ? (
          /* Skeletons: 4 columns responsive */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-[10px] p-4 flex flex-col animate-pulse"
              >
                <div className="w-full aspect-[4/5] rounded-[8px] bg-[#EBE0CB] mb-3" />
                <div className="w-3/4 h-5 rounded bg-[#DFC79F] mb-1.5" />
                <div className="w-1/2 h-3.5 rounded bg-[#EBE0CB] mb-2" />
                <div className="w-4/5 h-4 rounded bg-[#EBE0CB]/70 mb-4" />
                <div className="pt-3 border-t border-[rgba(74,50,34,0.1)] flex justify-between items-center">
                  <div className="w-8 h-8 rounded-full bg-[#EBE0CB]" />
                  <div className="w-16 h-4 rounded bg-[#DFC79F]" />
                </div>
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          /* Empty State - Clean paper surface with quiet typography */
          <div className="bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] rounded-[10px] p-8 sm:p-12 text-center max-w-lg mx-auto">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#EBE0CB] flex items-center justify-center text-[#6B5645] mb-4">
              <Users className="w-6 h-6" />
            </div>

            <h3 className="font-display text-xl text-[#2B1D13] mb-2">
              The Imaginers Guild
            </h3>
            <p className="text-xs sm:text-sm text-[#6B5645] font-body leading-relaxed">
              Belum ada profil anggota yang dipublikasikan. Profil anggota yang ditambahkan melalui panel admin akan muncul di sini sesuai urutan yang dikonfigurasi.
            </p>
          </div>
        ) : (
          /* Members Grid: 4 columns desktop, 2 tablet, 1 mobile */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
            {members.map((member, index) => {
              const photoUrl = member.photo_url || member.picture_url || '';

              return (
                <div
                  key={member.id}
                  ref={(el) => { cardRefs.current[member.id] = el; }}
                  role="button"
                  tabIndex={0}
                  aria-haspopup="dialog"
                  aria-label={`Lihat profil detail ${member.name || member.role}`}
                  onClick={() => handleOpenMemberModal(member)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenMemberModal(member);
                    }
                  }}
                  style={{ animationDelay: `${index * 0.05}s` }}
                  className="motion-card-enter group bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] hover:border-[rgba(74,50,34,0.36)] rounded-[10px] p-4 flex flex-col justify-between transition-all duration-200 hover:-translate-y-[2px] hover:shadow-[0_6px_18px_rgba(43,29,19,0.10)] cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2"
                >
                  <div>
                    {/* Photo with consistent 4:5 aspect ratio and subtle warm tone overlay */}
                    <div className="relative w-full aspect-[4/5] rounded-[8px] overflow-hidden bg-[#EBE0CB] mb-3.5">
                      {photoUrl ? (
                        <>
                          <SmartImage
                            src={photoUrl}
                            alt={member.name || member.role}
                            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
                            loading="lazy"
                            allowRetry
                          />
                          {/* Warm tone multiply filter (8-10% multiply overlay of #F4ECDD for photographic cohesion) */}
                          <div className="absolute inset-0 bg-[#F4ECDD] mix-blend-multiply opacity-10 pointer-events-none" />
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#6B5645]/60">
                          <Users className="w-10 h-10" />
                        </div>
                      )}
                    </div>

                    {/* Member Details */}
                    <div className="space-y-1 text-left">
                      {/* Name in Fraunces (wrapping allowed) */}
                      {member.name && (
                        <h2 className="font-display text-lg text-[#2B1D13] leading-snug font-semibold group-hover:text-[#A34A1A] transition-colors">
                          {member.name}
                        </h2>
                      )}

                      {/* Role in body font, ink_muted */}
                      <p className="font-body text-xs sm:text-sm text-[#6B5645] leading-normal font-normal">
                        {member.role}
                      </p>

                      {/* NIM in IBM Plex Mono */}
                      {member.nim && (
                        <p className="font-mono text-xs text-[#6B5645]/85 tracking-normal pt-0.5">
                          {member.nim}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div className="pt-3.5 mt-3 border-t border-[rgba(74,50,34,0.12)] flex items-center justify-between gap-2">
                    {/* Social Media Line Icon (40-44px touch area) */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {member.social_media && member.social_media.length > 0 ? (
                        member.social_media.map((s, idx) => {
                          const href = formatSocialHref(s.platform, s.value_or_url);
                          const isEmail = s.platform === 'Email';

                          return (
                            <a
                              key={idx}
                              href={href}
                              target={isEmail ? undefined : '_blank'}
                              rel={isEmail ? undefined : 'noopener noreferrer'}
                              onClick={(e) => {
                                e.stopPropagation();
                                soundManager.playClick();
                              }}
                              aria-label={`${member.name || member.role} on ${s.platform}`}
                              title={s.platform}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B5645] hover:text-[#2B1D13] hover:bg-[#EBE0CB] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B1D13]"
                            >
                              <SocialIcon platform={s.platform} size={15} />
                            </a>
                          );
                        })
                      ) : (
                        <div className="w-4 h-4" />
                      )}
                    </div>

                    {/* 'Lihat Profil' text link with arrow in accent_text (#A34A1A) */}
                    <div className="inline-flex items-center gap-1 text-xs font-body font-semibold text-[#A34A1A] group-hover:underline transition-all">
                      <span>Lihat Profil</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Landscape Member Profile Detail Modal */}
      <MemberDetailModal
        member={selectedMember}
        onClose={handleCloseMemberModal}
      />
    </PageShell>
  );
};

export const TheImaginersPage = InfraTeamPage;
