import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { useReducedMotion } from 'motion/react';
import { UserProfile } from '../../types';
import { AppRoute } from '../../lib/router';
import { useTheme } from '../../context/ThemeContext';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { StickyFooter } from '../../test-landing/StickyFooter';
import { MonochromeFloatingHeader } from '../auth/MonochromeFloatingHeader';
import { MonochromeComparePlans } from '../subscription/MonochromeComparePlans';
import ErrorBoundary from '../ErrorBoundary';
import { useFooterScrollDetent } from '../../hooks/useFooterScrollDetent';
import '../auth/auth-screen.css';

const AdminTab = lazyWithRetry(() => import('../AdminTab'));
const UserOnboardingModal: React.ComponentType<any> = lazyWithRetry(
  () => import('../onboarding/UserOnboardingModal'),
  (m) => ({ default: m.default || m.UserOnboardingModal }),
);

interface AccessPaywallGateProps {
  user: User;
  profile: UserProfile | null;
  reason?: string;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => Promise<void>;
}

/**
 * Monochrome post-auth payment & trial activation gate rendered before entering
 * the CRM dashboard when the account holds no active trial or paid entitlement.
 */
export const AccessPaywallGate: React.FC<AccessPaywallGateProps> = ({
  user,
  profile,
  reason,
  onNavigate,
  onLogout,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const reduced = useReducedMotion();
  const footerRef = useRef<HTMLElement>(null);
  const [footerHeight, setFooterHeight] = useState(400);

  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const sync = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) setFooterHeight(h);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const postPaymentRoute: AppRoute = reason === 'portfolio' ? 'portfolio' : 'dashboard';

  const handleGoHome = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      onNavigate('dashboard');
    },
    [onNavigate],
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
            ctaLabel="Sign Out"
            onCtaClick={() => void onLogout()}
          />

          <main className="mx-auto flex-1 w-full max-w-[94vw] px-4 sm:px-8 flex flex-col justify-center pt-6 pb-16 sm:py-16">
            <MonochromeComparePlans
              user={user}
              profile={profile}
              dark={isDark}
              showHeader={false}
              onNavigate={(r) => onNavigate(r === 'dashboard' ? postPaymentRoute : r)}
            />
          </main>
        </div>
      </div>
    </div>
  );
};

interface OnboardingGateViewProps {
  user: User; profile: UserProfile | null; fallback: React.ReactNode;
  onSaveProfile: (next: UserProfile) => Promise<void>; onLogout: () => Promise<void>;
  onComplete: (nextRoute?: AppRoute) => void; onNavigate: (route: AppRoute) => void;
}

export const OnboardingGateView: React.FC<OnboardingGateViewProps> = ({ user, profile, fallback, onSaveProfile, onLogout, onComplete, onNavigate }) => {
  const reduced = useReducedMotion();
  const { scrollContainerRef, contentRef, footerRevealed, handleScrollTop } = useFooterScrollDetent({
    reducedMotion: Boolean(reduced),
  });
  return (
    <div ref={scrollContainerRef} className="h-screen w-full bg-bg-app text-text-primary overflow-y-auto overflow-x-hidden relative">
      <div ref={contentRef} className="relative z-10 min-h-full flex flex-col bg-bg-app border-b border-border-default shadow-[0_24px_48px_-12px_rgba(17,17,17,0.18)]">
        <ErrorBoundary fallbackTitle="Workspace Setup">
          <Suspense fallback={fallback}>
            <UserOnboardingModal user={user} profile={profile} isOpen={true} onSaveProfile={onSaveProfile} onLogout={onLogout} onComplete={onComplete} />
          </Suspense>
        </ErrorBoundary>
      </div>
      {footerRevealed && <StickyFooter positioning="sticky" onScrollTop={handleScrollTop} onNavigate={(r) => onNavigate(r)} />}
    </div>
  );
};

export const AdminGateView: React.FC<{ user: User; fallback: React.ReactNode; onNavigate: (route: AppRoute) => void }> = ({ user, fallback, onNavigate }) => {
  const reduced = useReducedMotion();
  const { scrollContainerRef, contentRef, footerRevealed, handleScrollTop } = useFooterScrollDetent({
    reducedMotion: Boolean(reduced),
  });
  return (
    <div ref={scrollContainerRef} className="h-screen w-full bg-bg-app text-text-primary overflow-y-auto overflow-x-hidden relative">
      <div ref={contentRef} className="relative z-10 min-h-full flex flex-col bg-bg-app border-b border-border-default shadow-[0_24px_48px_-12px_rgba(17,17,17,0.18)]">
        <div className="flex-1"><Suspense fallback={fallback}><AdminTab user={user} onNavigateBack={() => onNavigate('dashboard')} /></Suspense></div>
      </div>
      {footerRevealed && <StickyFooter positioning="sticky" onScrollTop={handleScrollTop} onNavigate={(r) => onNavigate(r)} />}
    </div>
  );
};
