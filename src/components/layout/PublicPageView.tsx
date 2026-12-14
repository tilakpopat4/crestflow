import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { useReducedMotion } from 'motion/react';
import { AppRoute } from '../../lib/router';
import { useTheme } from '../../context/ThemeContext';
import { StickyFooter } from '../../test-landing/StickyFooter';
import { MonochromeFloatingHeader } from '../auth/MonochromeFloatingHeader';
import '../../test-landing/landing-styles.css';
import PrivacyPolicyPage from '../PrivacyPolicyPage';
import TermsOfServicePage from '../TermsOfServicePage';
import RefundPolicyPage from '../RefundPolicyPage';
import CookiePolicyPage from '../CookiePolicyPage';
import ContactPage from '../ContactPage';
import '../auth/auth-screen.css';

interface PublicPageViewProps {
  currentRoute: AppRoute;
  user: User | null;
  onNavigate: (route: AppRoute | string) => void;
}

/**
 * Monochrome public supporting layout (Privacy, Terms, Refund, Cookies, Contact)
 * matching CrestFlow Landing & Auth typography, light/dark toggle, and StickyFooter curtain reveal.
 */
export default function PublicPageView({
  currentRoute,
  user,
  onNavigate,
}: PublicPageViewProps) {
  const { isDark, toggleTheme } = useTheme();
  const reduced = useReducedMotion();
  const footerRef = useRef<HTMLElement>(null);
  const [footerHeight, setFooterHeight] = useState(400);

  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const sync = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) setFooterHeight((prev) => (prev === h ? prev : h));
    };
    sync();
    const ro = new ResizeObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        sync();
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [currentRoute]);

  const handleGoHome = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      onNavigate(user ? 'dashboard' : '/');
    },
    [onNavigate, user],
  );

  return (
    <div
      className={`cf-auth-screen-root ${
        isDark ? 'cf-theme-dark' : ''
      } relative min-h-screen w-full overflow-x-clip transition-colors duration-200`}
    >
      <StickyFooter
        ref={footerRef}
        onScrollTop={handleGoHome}
        onNavigate={(route) => onNavigate(route)}
      />

      <div
        className="pointer-events-none relative z-10 w-full"
        style={{ paddingBottom: `${footerHeight}px` }}
      >
        <div
          style={
            isDark
              ? {
                  backgroundColor: '#09090B',
                  backgroundImage:
                    'radial-gradient(56% 42% at 72% 18%, rgba(255, 255, 255, 0.055) 0%, rgba(255, 255, 255, 0.015) 48%, transparent 74%), radial-gradient(40% 38% at 22% 52%, rgba(255, 255, 255, 0.03) 0%, transparent 70%)',
                }
              : undefined
          }
          className={`pointer-events-auto relative min-h-screen w-full flex flex-col transition-colors duration-300 ${
            isDark
              ? 'border-b border-[#1E1E24] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.45)]'
              : 'bg-[#FFFFFF] border-b border-[#E4E4E7] shadow-[0_24px_48px_-12px_rgba(17,17,17,0.18)]'
          }`}
        >
          <MonochromeFloatingHeader
            isDark={isDark}
            onToggleTheme={toggleTheme}
            onGoHome={handleGoHome}
            reduced={reduced}
            ctaLabel={user ? 'Open Workspace' : 'Sign In'}
            onCtaClick={() => onNavigate(user ? 'dashboard' : '/login')}
          />

          <main className="mx-auto flex-1 w-full max-w-[1040px] px-4 sm:px-8 pt-2 pb-16 sm:pb-24">
            {currentRoute === 'privacy' && (
              <PrivacyPolicyPage onNavigate={(r) => onNavigate(r)} dark={isDark} />
            )}
            {currentRoute === 'terms' && (
              <TermsOfServicePage onNavigate={(r) => onNavigate(r)} dark={isDark} />
            )}
            {currentRoute === 'refund' && (
              <RefundPolicyPage onNavigate={(r) => onNavigate(r)} dark={isDark} />
            )}
            {currentRoute === 'cookies' && (
              <CookiePolicyPage onNavigate={(r) => onNavigate(r)} dark={isDark} />
            )}
            {currentRoute === 'contact' && <ContactPage dark={isDark} />}
          </main>
        </div>
      </div>
    </div>
  );
}
