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
import '../auth/auth-screen.css';

const AdminTab = lazyWithRetry(() => import('../AdminTab'));
const OnboardingTrainStage: React.ComponentType<any> = lazyWithRetry(
  () => import('../onboarding/OnboardingTrainStage'),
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
  isTestPreview?: boolean; onRestartPreview?: () => void; onExitPreview?: () => void;
}

export const OnboardingGateView: React.FC<OnboardingGateViewProps> = ({
  user, profile, fallback, onSaveProfile, onLogout, onComplete, isTestPreview, onRestartPreview, onExitPreview,
}) => (
  <div data-scroll-root="true" className="h-screen w-full bg-bg-app text-text-primary overflow-y-auto overflow-x-hidden relative">
    <div className="relative min-h-full flex flex-col bg-bg-app">
      <ErrorBoundary fallbackTitle="Workspace Setup">
        <Suspense fallback={fallback}>
          <OnboardingTrainStage
            user={user}
            profile={profile}
            previewMode={Boolean(isTestPreview)}
            onSaveProfile={onSaveProfile}
            onLogout={onLogout}
            onComplete={onComplete}
          />
        </Suspense>
      </ErrorBoundary>
    </div>
    {isTestPreview && (
      <div className="fixed top-4 left-4 z-50 flex items-center gap-2 rounded-full bg-bg-surface border border-border-default px-2 py-1.5 shadow-lg">
        {onRestartPreview && (
          <button
            type="button"
            onClick={onRestartPreview}
            className="rounded-full px-3 py-1 text-xs font-semibold bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover cursor-pointer"
          >
            Restart Step 1
          </button>
        )}
        {onExitPreview && (
          <button
            type="button"
            onClick={onExitPreview}
            className="rounded-full px-3 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-pill-hover-bg cursor-pointer"
          >
            Back to Workspace
          </button>
        )}
      </div>
    )}
  </div>
);

export const AdminGateView: React.FC<{ user: User; fallback: React.ReactNode; onNavigate: (route: AppRoute) => void }> = ({ user, fallback, onNavigate }) => (
  <div data-scroll-root="true" className="h-screen w-full bg-bg-app text-text-primary overflow-y-auto overflow-x-hidden relative">
    <div className="relative min-h-full flex flex-col bg-bg-app">
      <div className="flex-1"><Suspense fallback={fallback}><AdminTab user={user} onNavigateBack={() => onNavigate('dashboard')} /></Suspense></div>
    </div>
  </div>
);
