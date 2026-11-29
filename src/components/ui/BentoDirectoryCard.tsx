/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Clapperboard, 
  Images, 
  Lightbulb, 
  UsersRound, 
  Scale, 
  HeartHandshake, 
  Compass,
  BookOpen
} from 'lucide-react';
import { DirectoryItem } from '../../types';

export interface BentoCardData extends DirectoryItem {
  category: string;
  isFeatured?: boolean;
  accentColor: 'orange' | 'green' | 'blue' | 'primary';
  tags?: string[];
  villageRole?: string; // e.g. "Cinema Atelier", "Gallery Pavilion", etc.
}

export interface BentoDirectoryCardProps {
  item: BentoCardData;
  animationState?: 'hidden' | 'animating' | 'done';
  animationDelay?: number;
  onAnimationEnd?: () => void;
  innerRef?: (node: HTMLElement | null) => void;
}

export const BentoDirectoryCard: React.FC<BentoDirectoryCardProps> = ({ 
  item,
  animationState,
  animationDelay = 0,
  onAnimationEnd,
  innerRef,
}) => {
  const getIcon = (iconName: string) => {
    const iconClass = "w-6 h-6 text-[#4A3222] transition-transform duration-200 group-hover:scale-105";
    switch (iconName) {
      case 'project': return <Clapperboard className={iconClass} strokeWidth={2} />;
      case 'portfolio': return <Images className={iconClass} strokeWidth={2} />;
      case 'creative': return <Lightbulb className={iconClass} strokeWidth={2} />;
      case 'team': return <UsersRound className={iconClass} strokeWidth={2} />;
      case 'ethics': return <Scale className={iconClass} strokeWidth={2} />;
      case 'inclusivity': return <HeartHandshake className={iconClass} strokeWidth={2} />;
      case 'about': return <Compass className={iconClass} strokeWidth={2} />;
      case 'article': return <BookOpen className={iconClass} strokeWidth={2} />;
      default: return <Compass className={iconClass} strokeWidth={2} />;
    }
  };

  return (
    <Link
      id={`bento-card-${item.id}`}
      data-directory-id={item.id}
      ref={innerRef}
      to={item.route}
      onAnimationEnd={onAnimationEnd}
      style={
        animationState === 'animating' && animationDelay > 0
          ? { animationDelay: `${animationDelay}s` }
          : undefined
      }
      className={`
        group relative flex flex-col items-center justify-center p-6 text-center select-none cursor-pointer
        rounded-2xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] hover:border-[rgba(74,50,34,0.35)]
        hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(43,29,19,0.10)] transition-all duration-200 min-h-[140px]
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B1D13] focus-visible:ring-offset-2
        ${item.isFeatured ? 'md:col-span-2' : 'col-span-1'}
        ${animationState === 'hidden' ? 'directory-btn-hidden' : ''}
        ${animationState === 'animating' ? 'directory-btn-animate' : ''}
      `}
    >
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-[#EBE0CB] border border-[rgba(74,50,34,0.14)] flex items-center justify-center shrink-0 transition-colors group-hover:bg-[#E2D4BA]">
          {getIcon(item.iconName)}
        </div>

        <h3 className="font-display font-serif text-xl sm:text-2xl font-semibold text-[#2B1D13] group-hover:text-[#A34A1A] transition-colors leading-tight">
          {item.name}
        </h3>
      </div>
    </Link>
  );
};
