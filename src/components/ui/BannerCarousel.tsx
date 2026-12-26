/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Loader2,
  ArrowDown,
} from 'lucide-react';
import { BannerItem } from '../../types';
import { SmartImage } from '../common/SmartImage';
import { bannersService } from '../../services/bannersService';
import { VillageAtelierIllustration } from '../common/VillageArtwork';

export interface BannerCarouselProps {
  banners?: BannerItem[];
  autoPlayInterval?: number;
  showControls?: boolean;
  showCaption?: boolean;
  showOverlayCta?: boolean;
  onCtaClick?: () => void;
  className?: string;
  isMiniPreview?: boolean;
}

export const BannerCarousel: React.FC<BannerCarouselProps> = ({
  banners: propBanners,
  autoPlayInterval = 5000,
  showControls = true,
  showCaption = true,
  showOverlayCta = false,
  onCtaClick,
  className = '',
  isMiniPreview = false,
}) => {
  const [internalBanners, setInternalBanners] = useState<BannerItem[]>([]);
  const [loading, setLoading] = useState<boolean>(!propBanners);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [direction, setDirection] = useState<'left' | 'right'>('right');

  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  const activeBanners = propBanners ?? internalBanners;

  useEffect(() => {
    if (propBanners) {
      setInternalBanners(propBanners);
      setLoading(false);
      return;
    }

    let isMounted = true;
    const loadData = async () => {
      try {
        setLoading(true);
        const data = await bannersService.getActiveBanners();
        if (isMounted) {
          setInternalBanners(data);
        }
      } catch (err) {
        console.error('Failed to load active banners for carousel:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadData();

    const unsubscribe = bannersService.subscribeToBannersChanges((all) => {
      if (isMounted) {
        setInternalBanners(all.filter((b) => b.is_active));
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [propBanners]);

  useEffect(() => {
    if (activeBanners.length === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= activeBanners.length) {
      setCurrentIndex(0);
    }
  }, [activeBanners.length, currentIndex]);

  const handleNext = useCallback(() => {
    if (activeBanners.length <= 1) return;
    setDirection('right');
    setCurrentIndex((prev) => (prev + 1) % activeBanners.length);
  }, [activeBanners.length]);

  const handlePrev = useCallback(() => {
    if (activeBanners.length <= 1) return;
    setDirection('left');
    setCurrentIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
  }, [activeBanners.length]);

  const handleDotClick = (index: number) => {
    if (index === currentIndex) return;
    setDirection(index > currentIndex ? 'right' : 'left');
    setCurrentIndex(index);
  };

  useEffect(() => {
    if (!isPlaying || isHovered || activeBanners.length <= 1) return;

    const timer = setInterval(() => {
      handleNext();
    }, autoPlayInterval);

    return () => clearInterval(timer);
  }, [isPlaying, isHovered, activeBanners.length, autoPlayInterval, handleNext]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartXRef.current || !touchEndXRef.current) return;
    const distance = touchStartXRef.current - touchEndXRef.current;
    const minSwipeDistance = 45;

    if (distance > minSwipeDistance) {
      handleNext();
    } else if (distance < -minSwipeDistance) {
      handlePrev();
    }

    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      handleNext();
    } else if (e.key === ' ') {
      e.preventDefault();
      setIsPlaying((prev) => !prev);
    }
  };

  if (loading) {
    return (
      <div
        className={`w-full overflow-hidden rounded-2xl bg-[#FCF9F3] border border-[#DFD2BD] ${
          isMiniPreview ? 'h-48' : 'h-64 sm:h-80 md:h-[400px]'
        } flex flex-col items-center justify-center relative p-6 animate-pulse ${className}`}
      >
        <Loader2 className="w-6 h-6 text-[#9A3B16] animate-spin mb-3" />
        <div className="h-3.5 w-44 bg-[#E6DAC6] rounded mb-2" />
        <div className="h-3 w-28 bg-[#EFE6D6] rounded" />
        <span className="sr-only">Loading carousel banners...</span>
      </div>
    );
  }

  if (activeBanners.length === 0) {
    return (
      <div
        className={`w-full overflow-hidden rounded-2xl bg-[#FCF9F3] border border-[#DFD2BD] p-8 flex flex-col items-center justify-center text-center relative ${className}`}
      >
        <VillageAtelierIllustration />
        <div className="mt-4 max-w-sm">
          <div className="font-display text-lg text-[#1F130A]">Imaginiv Showcase</div>
          <p className="text-xs text-[#593E28] mt-1.5 leading-relaxed">
            Active showcase banners will appear here once published from the Studio CMS Portal.
          </p>
        </div>
      </div>
    );
  }

  const currentBanner = activeBanners[currentIndex];
  const altText = currentBanner.caption?.trim()
    ? `${currentBanner.caption} - Imaginiv`
    : 'Imaginiv banner showcase';

  const slideVariants = {
    enter: (dir: 'left' | 'right') => ({
      x: dir === 'right' ? 60 : -60,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
      transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const },
    },
    exit: (dir: 'left' | 'right') => ({
      x: dir === 'right' ? -60 : 60,
      opacity: 0,
      transition: { duration: 0.25 },
    }),
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Imaginiv Banner Showcase"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`relative w-full aspect-video rounded-2xl overflow-hidden select-none group border border-[#DFD2BD] bg-[#180E07] focus:outline-none focus:ring-2 focus:ring-[#9A3B16] ${className}`}
    >
      <div className="relative w-full h-full overflow-hidden">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={currentBanner.id || currentIndex}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="absolute inset-0 w-full h-full"
          >
            <SmartImage
              src={currentBanner.image_url}
              alt={altText}
              className="w-full h-full object-cover object-top md:object-contain md:object-center"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#140B05]/80 via-[#140B05]/25 to-black/15 pointer-events-none" />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Top Slide Counter */}
      <div className="absolute top-3.5 left-4 z-20 flex items-center gap-2">
        <div className="editorial-glass-pill text-[#F7F0E4] text-[11px] font-mono px-2.5 py-0.5 rounded-full">
          {currentIndex + 1} / {activeBanners.length}
        </div>
      </div>

      {/* Pause / Play Button */}
      {showControls && activeBanners.length > 1 && (
        <div className="absolute top-3.5 right-4 z-20">
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            aria-label={isPlaying ? 'Pause banner slideshow' : 'Play banner slideshow'}
            className="w-8 h-8 rounded-full editorial-glass-pill text-[#F7F0E4] hover:bg-black/80 flex items-center justify-center transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>
        </div>
      )}

      {/* Navigation Arrows */}
      {showControls && activeBanners.length > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous banner"
            className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full editorial-glass-pill text-[#F7F0E4] hover:bg-black/80 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer focus:opacity-100"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Next banner"
            className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full editorial-glass-pill text-[#F7F0E4] hover:bg-black/80 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer focus:opacity-100"
          >
            <ChevronRight className="w-5 h-5" strokeWidth={2} />
          </button>
        </>
      )}

      {/* Bottom Caption & Dots */}
      <div className="absolute bottom-0 inset-x-0 z-20 p-4 sm:p-6 flex flex-col items-center text-center">
        {showCaption && currentBanner.caption && (
          <div className="mb-3 max-w-xl editorial-glass-pill px-3.5 py-1.5 rounded-lg">
            <p className="text-xs sm:text-sm font-medium text-[#F7F0E4] line-clamp-2">
              {currentBanner.caption}
            </p>
          </div>
        )}

        {showOverlayCta && onCtaClick && (
          <div className="mb-3">
            <button
              type="button"
              onClick={onCtaClick}
              className="btn-editorial-primary text-xs sm:text-sm !py-2 !px-5 inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Explore</span>
              <ArrowDown className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        )}

        {activeBanners.length > 1 && (
          <div
            className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-full editorial-glass-pill"
            role="tablist"
            aria-label="Banner slides indicator"
          >
            {activeBanners.map((banner, index) => {
              const isActive = index === currentIndex;
              return (
                <button
                  key={banner.id || index}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Go to slide ${index + 1}`}
                  onClick={() => handleDotClick(index)}
                  className={`transition-all duration-300 rounded-full cursor-pointer ${
                    isActive
                      ? 'w-6 h-1.5 bg-[#F7F0E4]'
                      : 'w-1.5 h-1.5 bg-[#F7F0E4]/45 hover:bg-[#F7F0E4]/80'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
