import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { SignInCard } from './SignInCard';
import { VideoLandingHero } from './VideoLandingHero';
import { WorkflowIllustration } from './WorkflowIllustration';
import { CenteredProductHero } from '../promo/CenteredProductHero';
import Footer from '../Footer';
import Logo from '../Logo';
import { useHeroConfig } from '../../lib/heroConfig';
import { auth } from '../../firebase';

// Palette compliance reference: text-accent-critical (#E1002D) for headline highlight & active brand accents
interface SignInScreenProps {
  user?: any;
  isAdminRoute: boolean;
  isSigningIn: boolean;
  onLogin: () => void;
  onEmailSignUp?: (email: string, pass: string, name?: string) => Promise<{ success: boolean; error?: string }>;
  onEmailSignIn?: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  onSupportingNavigate: (route: 'privacy' | 'terms' | 'contact' | 'refund' | 'pricing' | 'dashboard' | 'work' | 'reviews' | any) => void;
  initialMode?: 'promo' | 'auth';
}

export const SignInScreen: React.FC<SignInScreenProps> = ({
  user,
  isAdminRoute,
  isSigningIn,
  onLogin,
  onEmailSignUp,
  onEmailSignIn,
  onSupportingNavigate,
  initialMode = 'promo',
}) => {
  // Conditional Logic: If any user is already logged in, never display landing/promo page
  useEffect(() => {
    if (user || auth.currentUser) onSupportingNavigate('dashboard');
  }, [user, onSupportingNavigate]);

  if (user || auth.currentUser) return null;
  const shouldReduceMotion = useReducedMotion();
  const { config } = useHeroConfig();
  const [authView, setAuthView] = useState<'promo' | 'auth'>(isAdminRoute ? 'auth' : initialMode);
  const [authCardInitialMode, setAuthCardInitialMode] = useState<'signup' | 'signin'>('signup');

  if (isAdminRoute) {
    return (
      <div className="min-h-screen w-full flex flex-col justify-between font-sans relative select-none text-text-primary bg-bg-app">
        <main className="flex-1 flex items-center justify-center p-4 sm:p-6 relative z-10 max-w-md mx-auto w-full">
          <SignInCard isAdminRoute={isAdminRoute} isSigningIn={isSigningIn} onLogin={onLogin} onEmailSignUp={onEmailSignUp} onEmailSignIn={onEmailSignIn} onSupportingNavigate={onSupportingNavigate} />
        </main>
        <Footer onNavigate={onSupportingNavigate} />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full flex flex-col justify-between font-sans relative overflow-x-hidden select-none text-text-primary bg-bg-app"
    >
      {/* Top Header Navbar */}
      <header
        className="relative z-30 w-full bg-bg-surface border-b border-border-default px-4 sm:px-8 py-3.5 sm:py-4"
      >
        <div className="max-w-[1280px] mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => setAuthView('promo')}
            className="flex items-center gap-2.5 cursor-pointer border-0 bg-transparent"
          >
            <Logo className="w-7 h-7" />
            <span className="font-bold text-text-primary text-base tracking-tight">CrestFlow</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => onSupportingNavigate('pricing')}
              className="text-xs font-medium px-3 py-1.5 rounded-full text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
            >
              Compare Plans
            </button>
            {authView === 'promo' ? (
              <>
                <button
                  type="button"
                  onClick={() => { setAuthCardInitialMode('signin'); setAuthView('auth'); }}
                  className="text-xs font-medium px-3 py-1.5 rounded-full text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthCardInitialMode('signup'); setAuthView('auth'); }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg transition-colors duration-150 cursor-pointer border-0"
                >
                  Start 7-Day Trial
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthView('promo')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-btn-secondary-fg bg-btn-secondary-bg hover:bg-btn-secondary-hover border border-btn-secondary-border transition-colors duration-150 cursor-pointer rounded-lg"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Overview</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      {authView === 'promo' ? (
        <main className="!bg-transparent flex-1 flex flex-col items-center justify-start relative z-30 w-full min-h-0">
          <motion.div
            key="promo"
            initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
            className="w-full flex-1 flex flex-col justify-between"
          >
            <CenteredProductHero
              onStartTrial={() => {
                setAuthCardInitialMode('signup');
                setAuthView('auth');
              }}
              onComparePlans={() => onSupportingNavigate('pricing')}
            />
          </motion.div>
        </main>
      ) : (
        <main
          style={{ backgroundColor: 'transparent' }}
          className="!bg-transparent flex-1 flex items-center justify-center px-4 py-8 sm:px-8 md:px-12 lg:px-16 xl:px-20 lg:py-16 relative z-30 max-w-7xl 2xl:max-w-[1440px] mx-auto w-full"
        >
          <motion.div
            key="auth-landing"
            initial={{ opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.25 }}
            className="w-full"
          >
            {config.cardAlignment === 'center' ? (
              <div className="flex flex-col items-center space-y-8 max-w-4xl mx-auto w-full">
                <VideoLandingHero config={config} />
                <div className="w-full max-w-md mx-auto pt-2">
                  <SignInCard
                    isAdminRoute={false} initialMode={authCardInitialMode} isSigningIn={isSigningIn}
                    onLogin={onLogin} onEmailSignUp={onEmailSignUp} onEmailSignIn={onEmailSignIn}
                    onSupportingNavigate={onSupportingNavigate}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 xl:gap-16 items-center w-full">
                <div className={`lg:col-span-7 ${config.cardAlignment === 'left' ? 'order-1 lg:order-2' : ''}`}>
                  <VideoLandingHero config={config} />
                </div>
                <div className={`lg:col-span-5 ${config.cardAlignment === 'left' ? 'order-2 lg:order-1' : ''}`}>
                  <div className="flex flex-col items-center justify-center w-full">
                    <SignInCard
                      isAdminRoute={false} initialMode={authCardInitialMode} isSigningIn={isSigningIn}
                      onLogin={onLogin} onEmailSignUp={onEmailSignUp} onEmailSignIn={onEmailSignIn}
                      onSupportingNavigate={onSupportingNavigate}
                    />
                    {config.showWorkflowIllustration && (
                      <div className="block lg:hidden mt-8 sm:mt-10 w-full max-w-sm sm:max-w-md mx-auto">
                        <WorkflowIllustration className="w-full" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </main>
      )}

      {/* Footer */}
      <div className="relative z-30 w-full mt-auto">
        <Footer variant="minimal" onNavigate={onSupportingNavigate} />
      </div>
    </div>
  );
};

export default SignInScreen;
