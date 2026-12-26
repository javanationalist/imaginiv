/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Menu, 
  X, 
  Compass, 
  Clapperboard, 
  Images, 
  Lightbulb, 
  Users, 
  Scale, 
  HeartHandshake, 
  BookOpen,
  ChevronRight
} from 'lucide-react';
import { authService } from '../../services/authService';
import { usePageVisibility } from '../../context/PageVisibilityContext';
import { BRAND_ASSETS } from '../../utils/brand';

export const Header: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const currentUser = authService.getCurrentUser();
  const { isPageVisible, loading } = usePageVisibility();

  // Close mobile menu automatically on route or hash changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Lock body scroll when mobile menu is open to prevent double scrollbars
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Close mobile menu when Escape key is pressed
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const allNavLinks = [
    { id: 'directory', name: 'Directory', route: '/', icon: Compass, alwaysVisible: true, subtitle: 'Village Map & Sectors' },
    { id: 'project', name: 'Project', route: '/project', icon: Clapperboard, subtitle: 'Active Film Pipeline' },
    { id: 'portfolio', name: 'Portfolio', route: '/portfolio', icon: Images, subtitle: 'Curated Works Gallery' },
    { id: 'being-creative', name: 'Being Creative', route: '/beingcreative', icon: Lightbulb, subtitle: '10 Studio Tenets' },
    { id: 'infra-team', name: 'The Imaginers', route: '/theimaginers', icon: Users, subtitle: 'Artisan Collective' },
    { id: 'ai-ethics', name: 'AI Ethics', route: '/aiethics', icon: Scale, subtitle: 'Human Authorship Charter' },
    { id: 'inclusivity', name: 'Inclusivity', route: '/inclusivity', icon: HeartHandshake, subtitle: 'Universal Access' },
    { id: 'article', name: 'Article', route: '/article', icon: BookOpen, subtitle: 'Editorial & Essays', isNew: true },
    { id: 'about', name: 'About', route: '/about', icon: Compass, subtitle: 'Origins & Philosophy' },
    { id: 'social-impact', name: 'Social Impact', route: '/social-impact', icon: HeartHandshake, alwaysVisible: true, subtitle: 'Proposed CSR Program' },
  ];

  const visibleNavLinks = allNavLinks.filter(link => link.alwaysVisible || isPageVisible(link.id));

  const handleNavClick = (route: string) => {
    setMobileMenuOpen(false);
    if (route === '/') {
      if (location.pathname === '/' && !location.hash) {
        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({
          top: 0,
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
      }
      return;
    }
    if (route.startsWith('/#')) {
      const hash = route.substring(2);
      if (location.pathname === '/') {
        const el = document.getElementById(hash);
        if (el) {
          const headerEl = document.getElementById('header');
          const headerHeight = headerEl ? headerEl.offsetHeight : 64;
          const targetY = Math.max(0, window.pageYOffset + el.getBoundingClientRect().top - headerHeight - 16);
          const prefersReduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({
            top: targetY,
            behavior: prefersReduced ? 'auto' : 'smooth',
          });
        }
      }
    }
  };

  return (
    <header
      id="header"
      className="fixed top-0 left-0 right-0 w-full z-50 bg-[#FBF6EA] border-b border-[rgba(74,50,34,0.18)] transition-all duration-200 shadow-[0_1px_4px_rgba(43,29,19,0.04)]"
    >
      <div className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 xl:gap-6 relative">
        {/* Zone 1: Wordmark on left */}
        <Link
          to="/"
          id="header-logo"
          className="flex items-center group select-none min-h-[44px] shrink-0 min-w-0 focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2 rounded"
          aria-label="Imaginiv Homepage"
        >
          <img
            src={BRAND_ASSETS.logoUrl}
            alt="Imaginiv"
            className="object-contain transition-opacity group-hover:opacity-90"
            style={{ width: '135px', height: '44px' }}
          />
        </Link>

        {/* Zone 2: Navigation Links (Clean human typography with subtle 2px accent underline, no orange pill) */}
        <nav className="hidden xl:flex items-center gap-4 2xl:gap-5" aria-label="Main Navigation">
          {loading ? (
            <div className="flex items-center gap-4 py-1 animate-pulse">
              <div className="h-4 w-16 bg-[#EBE0CB] rounded" />
              <div className="h-4 w-16 bg-[#EBE0CB] rounded" />
              <div className="h-4 w-20 bg-[#EBE0CB] rounded" />
              <div className="h-4 w-16 bg-[#EBE0CB] rounded" />
            </div>
          ) : (
            visibleNavLinks.map((link) => {
              const isHash = link.route.startsWith('/#');
              const isActive = isHash
                ? (location.pathname === '/' && location.hash === '#directory')
                : (location.pathname === link.route || (link.route === '/beingcreative' && location.pathname === '/10beingcreative'));
              
              return (
                <Link
                  key={link.name}
                  to={link.route}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleNavClick(link.route)}
                  className={`
                    motion-nav-link relative py-1 font-body text-sm font-medium tracking-normal whitespace-nowrap min-h-[44px] inline-flex items-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#2B1D13] focus-visible:outline-offset-2 rounded
                    ${isActive
                      ? 'text-[#2B1D13] font-semibold after:absolute after:bottom-1 after:left-0 after:right-0 after:h-[2px] after:bg-[#D9772F] after:rounded-full'
                      : 'text-[#6B5645] hover:text-[#2B1D13]'}
                  `}
                >
                  <span>{link.name}</span>
                </Link>
              );
            })
          )}
        </nav>

        {/* Zone 3: Mobile hamburger toggle button */}
        <div className="flex xl:hidden items-center shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            className="motion-press w-10 h-10 rounded-full flex items-center justify-center border border-[rgba(74,50,34,0.18)] bg-[#FBF6EA] text-[#2B1D13] hover:bg-[#F4ECDD] transition-colors focus-visible:outline-2 focus-visible:outline-[#2B1D13] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" strokeWidth={2} /> : <Menu className="w-5 h-5" strokeWidth={2} />}
          </button>
        </div>
      </div>

      {/* Slide-out Mobile Navigation Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            {/* 40% Scrim backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-[#2B1D13]/40 backdrop-blur-xs z-[60] xl:hidden"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />

            {/* Slide-Out Drawer Panel on warm paper */}
            <motion.aside
              id="mobile-navigation-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation Menu"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="fixed top-0 right-0 bottom-0 w-[310px] sm:w-[350px] max-w-[88vw] h-full z-[60] bg-[#FBF6EA] text-[#2B1D13] flex flex-col border-l border-[rgba(74,50,34,0.18)] shadow-[0_24px_60px_rgba(43,29,19,0.25)] overflow-hidden xl:hidden"
            >
              {/* Drawer Header */}
              <div className="p-4 sm:p-5 flex items-center justify-between border-b border-[rgba(74,50,34,0.18)] shrink-0 bg-[#FBF6EA]">
                <div className="flex items-center min-w-0">
                  <img
                    src={BRAND_ASSETS.logoUrl}
                    alt="Imaginiv"
                    className="h-7 w-auto object-contain"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="motion-press w-9 h-9 rounded-full flex items-center justify-center border border-[rgba(74,50,34,0.18)] bg-[#FBF6EA] text-[#2B1D13] hover:bg-[#F4ECDD] transition-colors focus-visible:outline-2 focus-visible:outline-[#2B1D13] cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>

              {/* Drawer Navigation Links */}
              <div className="flex-1 overflow-y-auto px-4 py-5 flex flex-col gap-1.5">
                {loading ? (
                  <div className="py-4 space-y-3 animate-pulse">
                    {[1, 2, 3, 4, 5].map((idx) => (
                      <div key={idx} className="h-12 bg-[#EBE0CB] rounded-md" />
                    ))}
                  </div>
                ) : (
                  visibleNavLinks.map((link) => {
                    const Icon = link.icon;
                    const isHash = link.route.startsWith('/#');
                    const isActive = isHash
                      ? (location.pathname === '/' && location.hash === '#directory')
                      : (location.pathname === link.route || (link.route === '/beingcreative' && location.pathname === '/10beingcreative'));
                    return (
                      <Link
                        key={link.name}
                        to={link.route}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => handleNavClick(link.route)}
                        className={`
                          flex items-center gap-3 px-3.5 py-3 rounded-md font-body text-sm font-medium transition-colors min-h-[48px] touch-target
                          ${isActive
                            ? 'bg-[#EBE0CB] text-[#2B1D13] font-semibold border-l-2 border-[#D9772F]'
                            : 'text-[#6B5645] hover:text-[#2B1D13] hover:bg-[#F4ECDD]'}
                        `}
                      >
                        <div className="w-5 h-5 flex items-center justify-center shrink-0 text-[#6B5645]">
                          <Icon className="w-4 h-4" strokeWidth={1.8} />
                        </div>

                        <span className="flex-1 truncate leading-snug">{link.name}</span>

                        <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${
                          isActive ? 'text-[#2B1D13]' : 'text-[#6B5645]/40'
                        }`} />
                      </Link>
                    );
                  })
                )}
              </div>

              {/* Drawer Footer */}
              <div className="p-4 bg-[#F4ECDD] border-t border-[rgba(74,50,34,0.18)] shrink-0 flex flex-col gap-2.5">
                <Link
                  to={currentUser ? "/admin" : "/login"}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full bg-[#4A3222] text-[#F4ECDD] hover:bg-[#3B2618] text-sm font-medium rounded-md py-2.5 flex items-center justify-center gap-2 min-h-[44px] transition-colors"
                >
                  <span>{currentUser ? "Dashboard" : "Login"}</span>
                </Link>

                <div className="text-[11px] font-medium text-[#6B5645] text-center tracking-wide font-body">
                  Imaginiv &bull; Creative Studio
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  );
};
