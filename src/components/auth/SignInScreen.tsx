import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';
import { StickyFooter, type FooterPublicRoute } from '../../test-landing/StickyFooter';
import { auth } from '../../firebase';
import { readChosenPlan, saveChosenPlan } from '../../lib/chosenPlan';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { getRoutePath, type AppRoute } from '../../lib/router';
import { SITE_URL } from '../../lib/siteConfig';
import { isDedicatedAdminHostname } from '../../shared/adminHost';
import type { TestLandingPageProps } from '../../test-landing/TestLandingPage';
import { MonochromeFloatingHeader } from './MonochromeFloatingHeader';
import { OrganisedHeroLead } from './OrganisedHeroLead';
import { SignInCard } from './SignInCard';
import './auth-screen.css';

const TestLandingPage = lazyWithRetry<React.ComponentType<TestLandingPageProps>>(
  () => import('../../test-landing/TestLandingPage'),
  (m) => ({ default: m.TestLandingPage }),
);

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
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    const queryPlan = readChosenPlan();
    if (queryPlan) saveChosenPlan(queryPlan);
  }, []);

  useEffect(() => {
    if (!isAdminRoute && (user || auth.currentUser)) {
      onSupportingNavigate('dashboard');
    }
  }, [isAdminRoute, user, onSupportingNavigate]);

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

  const handleSupportingNavigate = useCallback(
    (route: FooterPublicRoute | string) => {
      if (
        isAdminRoute &&
        typeof window !== 'undefined' &&
        isDedicatedAdminHostname(window.location.hostname)
      ) {
        const targetPath =
          route === '/' ? '/' : route.startsWith('/') ? route : getRoutePath(route as AppRoute);
        window.location.assign(`${SITE_URL}${targetPath}`);
        return;
      }
      onSupportingNavigate(route);
    },
    [isAdminRoute, onSupportingNavigate],
  );

  const handleGoOverview = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      handleSupportingNavigate('/');
    },
    [handleSupportingNavigate],
  );

  if (user || auth.currentUser) return null;

  if (!isAdminRoute && initialMode === 'promo') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen w-full bg-[#FFFFFF] flex items-center justify-center">
            <div className="w-7 h-7 rounded-full border-2 border-[#E4E4E7] border-t-[#111111] animate-spin" aria-label="Loading CrestFlow" />
          </div>
        }
      >
        <TestLandingPage
          onSignIn={() => onSupportingNavigate('/login')}
          onStartTrial={(planId) => {
            saveChosenPlan(planId);
            onSupportingNavigate(planId ? `/signup?plan=${encodeURIComponent(planId)}` : '/signup');
          }}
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
        onNavigate={(route) => handleSupportingNavigate(route)}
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
              ? 'border-b border-[#1E1E24] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.45)]'
              : 'bg-[#FFFFFF] border-b border-[#E4E4E7] shadow-[0_24px_48px_-12px_rgba(17,17,17,0.18)]'
          }`}
        >
          <MonochromeFloatingHeader
            isDark={isDark}
            onToggleTheme={toggleTheme}
            onGoHome={handleGoOverview}
            reduced={reduced}
            positioning="overlay"
          />

          <main className="mx-auto flex flex-1 w-full max-w-[76.25rem] items-center justify-center px-5 pt-28 pb-12 sm:px-10 lg:px-14 lg:py-16">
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
                  onSupportingNavigate={(r) => handleSupportingNavigate(r)}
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
