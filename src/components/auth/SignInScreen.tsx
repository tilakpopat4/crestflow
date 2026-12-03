import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import crestflowLogoBlackUrl from '../../test-landing/crestflow-logo-black.png';
import { HoverBorderGradient } from '../../test-landing/HoverBorderGradient';
import { StickyFooter, type FooterPublicRoute } from '../../test-landing/StickyFooter';
import { auth } from '../../firebase';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import type { TestLandingPageProps } from '../../test-landing/TestLandingPage';
import { OrganisedHeroLead } from './OrganisedHeroLead';
import { SignInCard } from './SignInCard';
import './auth-screen.css';

const TestLandingPage = lazyWithRetry<React.ComponentType<TestLandingPageProps>>(
  () => import('../../test-landing/TestLandingPage'),
  (m) => ({ default: m.TestLandingPage }),
);

const DARK_PILL_BEAM = [
  'radial-gradient(32% 64% at 50% 0%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 100%)',
  'radial-gradient(28% 54% at 0% 50%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 100%)',
  'radial-gradient(32% 64% at 50% 100%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 100%)',
  'radial-gradient(28% 54% at 100% 50%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 100%)',
];

const DarkFloatingLogoPill: React.FC<{
  onClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  reduced: boolean | null;
}> = ({ onClick, reduced }) => {
  const [hovered, setHovered] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (hovered || reduced) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % DARK_PILL_BEAM.length), 1100);
    return () => window.clearInterval(id);
  }, [hovered, reduced]);

  return (
    <a
      href="/"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label="Back to CrestFlow overview"
      className="pointer-events-auto relative inline-flex h-[68px] w-[98px] sm:h-[76px] sm:w-[114px] items-center justify-center rounded-full p-[1px] bg-white/[0.08] transition-all duration-300 hover:shadow-[0_0_28px_-4px_rgba(255,255,255,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF]"
    >
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        animate={{
          background: hovered
            ? 'radial-gradient(95% 180% at 50% 50%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.18) 60%, transparent 100%)'
            : DARK_PILL_BEAM[step],
        }}
        transition={reduced ? { duration: 0 } : { duration: 0.75, ease: 'linear' }}
      />
      <span className="relative z-10 flex h-full w-full items-center justify-center rounded-full bg-[#131318] px-5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <img
          src={crestflowLogoBlackUrl}
          alt="CrestFlow logo"
          width={155}
          height={99}
          loading="eager"
          decoding="async"
          className="h-9 sm:h-[42px] w-auto brightness-0 invert object-contain select-none"
        />
      </span>
    </a>
  );
};

export interface SignInScreenProps {
  user?: unknown;
  isAdminRoute: boolean;
  isSigningIn: boolean;
  onLogin: () => void;
  onEmailSignUp?: (email: string, pass: string, name?: string) => Promise<{ success: boolean; error?: string }>;
  onEmailSignIn?: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  onSupportingNavigate: (route: FooterPublicRoute | string) => void;
  initialMode?: 'promo' | 'auth';
  initialAuthTab?: 'signin' | 'signup';
}

/**
 * Unauthenticated entry orchestrator: renders TestLandingPage at root/promo
 * and the monochrome botanical SignIn/SignUp experience at /login and /signup.
 */
export const SignInScreen: React.FC<SignInScreenProps> = ({
  user,
  isAdminRoute,
  isSigningIn,
  onLogin,
  onEmailSignUp,
  onEmailSignIn,
  onSupportingNavigate,
  initialMode = 'promo',
  initialAuthTab = 'signin',
}) => {
  const reduced = useReducedMotion();
  const footerRef = useRef<HTMLElement>(null);
  const [footerHeight, setFooterHeight] = useState(400);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('theme') === 'dark';
  });

  useEffect(() => {
    if (user || auth.currentUser) onSupportingNavigate('dashboard');
  }, [user, onSupportingNavigate]);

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
  }, [initialMode, isAdminRoute]);

  const handleGoOverview = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      onSupportingNavigate('/');
    },
    [onSupportingNavigate],
  );

  if (user || auth.currentUser) return null;

  if (!isAdminRoute && initialMode === 'promo') {
    return (
      <Suspense fallback={<div className="min-h-screen w-full bg-[#FFFFFF]" />}>
        <TestLandingPage
          onSignIn={() => onSupportingNavigate('/login')}
          onStartTrial={(planId) =>
            onSupportingNavigate(planId ? `/signup?plan=${encodeURIComponent(planId)}` : '/signup')
          }
          onNavigate={onSupportingNavigate}
        />
      </Suspense>
    );
  }

  return (
    <div
      className={`cf-auth-screen-root ${
        isDark ? 'cf-theme-dark' : ''
      } relative min-h-screen w-full overflow-x-clip select-none transition-colors duration-200`}
    >
      <StickyFooter
        ref={footerRef}
        onScrollTop={handleGoOverview}
        onNavigate={(route) => onSupportingNavigate(route)}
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
                    'radial-gradient(56% 58% at 74% 48%, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0.015) 48%, transparent 74%), radial-gradient(40% 42% at 24% 48%, rgba(255, 255, 255, 0.035) 0%, transparent 70%)',
                }
              : undefined
          }
          className={`pointer-events-auto relative min-h-screen w-full flex flex-col transition-colors duration-300 ${
            isDark
              ? 'shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)]'
              : 'bg-[#FFFFFF] shadow-[0_24px_48px_-12px_rgba(17,17,17,0.18)]'
          }`}
        >
          <header className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[112px]">
            <div className="flex h-full w-full items-center justify-between px-4 sm:px-6">
              {isDark ? (
                <DarkFloatingLogoPill onClick={handleGoOverview} reduced={reduced} />
              ) : (
                <HoverBorderGradient
                  as="a"
                  href="/"
                  onClick={handleGoOverview}
                  aria-label="Back to CrestFlow overview"
                  containerClassName="pointer-events-auto rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                  className="flex h-[68px] w-[98px] sm:h-[76px] sm:w-[114px] items-center justify-center bg-[#FFFFFF] px-5 py-3"
                >
                  <img
                    src={crestflowLogoBlackUrl}
                    alt="CrestFlow logo"
                    width={155}
                    height={99}
                    loading="eager"
                    decoding="async"
                    className="h-9 sm:h-[42px] w-auto object-contain select-none"
                  />
                </HoverBorderGradient>
              )}

              <button
                type="button"
                aria-label={isDark ? 'Switch preview to light mode' : 'Switch preview to dark mode'}
                onClick={() => setIsDark((prev) => !prev)}
                className={`pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full border-0 px-3.5 text-xs font-medium transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  isDark
                    ? 'bg-[#141419] text-[#FFFFFF] cf-dark-shadow-control hover:bg-[#1E1E27] focus-visible:outline-[#FFFFFF]'
                    : 'bg-[#FFFFFF] text-[#52525B] cf-light-shadow-control hover:bg-[#F3F4F6] hover:text-[#111111] focus-visible:outline-[#111111]'
                }`}
              >
                {isDark ? (
                  <Sun className="size-3.5" aria-hidden="true" />
                ) : (
                  <Moon className="size-3.5" aria-hidden="true" />
                )}
                <span>{isDark ? 'Light' : 'Dark'}</span>
              </button>
            </div>
          </header>

          <main className="mx-auto flex flex-1 w-full max-w-[1440px] items-center justify-center px-5 pt-28 pb-12 sm:px-10 lg:px-14 lg:py-16">
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className={`grid w-full grid-cols-1 items-center gap-10 ${
                isAdminRoute ? 'max-w-md mx-auto' : 'lg:grid-cols-12 lg:gap-12'
              }`}
            >
              {!isAdminRoute && (
                <div className="lg:col-span-7 flex justify-center lg:justify-start">
                  <OrganisedHeroLead dark={isDark} />
                </div>
              )}

              <div className={isAdminRoute ? 'w-full' : 'lg:col-span-5'}>
                <SignInCard
                  key={`${isAdminRoute ? 'admin' : initialAuthTab}`}
                  isAdminRoute={isAdminRoute}
                  isSigningIn={isSigningIn}
                  onLogin={onLogin}
                  onEmailSignUp={onEmailSignUp}
                  onEmailSignIn={onEmailSignIn}
                  onSupportingNavigate={(r) => onSupportingNavigate(r)}
                  initialMode={initialAuthTab}
                  dark={isDark}
                />
              </div>
            </motion.div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default SignInScreen;
