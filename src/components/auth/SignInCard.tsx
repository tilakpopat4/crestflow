import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Loader2 } from 'lucide-react';
import Logo, { BrandWordmark } from '../Logo';
import { TRIAL_PROMISE_COPY } from '../../shared/pricing';
import {
  FernlyMagneticButton,
  FernlyMatteCard,
  FernlySegmentedToggle,
} from '@/components/ui/fernly-matte';
import { AUTH_CARD_THEME, AUTH_MODE_OPTIONS } from './authCardTheme';
import { OfficialGoogleIcon, PasswordInputField, SignInCardFooter } from './SignInCardParts';

export interface SignInCardProps {
  isAdminRoute: boolean;
  isSigningIn: boolean;
  onLogin: () => void;
  onEmailSignUp?: (email: string, pass: string, name?: string) => Promise<{ success: boolean; error?: string }>;
  onEmailSignIn?: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  onSupportingNavigate: (route: 'privacy' | 'terms' | 'contact' | string) => void;
  initialMode?: 'signin' | 'signup';
  dark?: boolean;
}

/**
 * Monochrome borderless Auth card in CrestFlow light & reverse dark palettes
 * with Fernly shadow elevation, official Google G emblem, and real auth wiring.
 */
export const SignInCard: React.FC<SignInCardProps> = ({
  isAdminRoute,
  isSigningIn,
  onLogin,
  onEmailSignUp,
  onEmailSignIn,
  onSupportingNavigate,
  initialMode = 'signin',
  dark = false,
}) => {
  const t = dark ? AUTH_CARD_THEME.dark : AUTH_CARD_THEME.light;
  const reduced = useReducedMotion();
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>(
    isAdminRoute ? 'signin' : initialMode,
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<'name' | 'email' | 'password' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const switchMode = (next: 'signin' | 'signup') => {
    setAuthMode(next);
    setFormError(null);
    setErrorField(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setErrorField(null);

    if (authMode === 'signup' && !name.trim()) {
      setErrorField('name');
      setFormError('Please enter your name.');
      return;
    }
    if (!email.trim()) {
      setErrorField('email');
      setFormError('Please enter your email address.');
      return;
    }
    if (!password) {
      setErrorField('password');
      setFormError('Please enter your password.');
      return;
    }
    if (password.length < 6) {
      setErrorField('password');
      setFormError('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (authMode === 'signup' && onEmailSignUp) {
        const res = await onEmailSignUp(email, password, name);
        if (!res.success) setFormError(res.error || 'Failed to create account.');
      } else if (onEmailSignIn) {
        const res = await onEmailSignIn(email, password);
        if (!res.success) setFormError(res.error || 'Failed to sign in.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication error.';
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[26.875rem] mx-auto">
      <FernlyMatteCard tone={t.cardTone} className="p-6 sm:p-8 text-left">
        <div className="flex items-center justify-between gap-2.5 mb-6">
          <div className="logo flex items-center gap-2 shrink-0 select-none">
            <Logo className="h-[1.3125rem] sm:h-[1.5625rem] w-auto" />
            <BrandWordmark className="h-[1.3125rem] sm:h-[1.5625rem]" />
          </div>

          {!isAdminRoute && (
            <FernlySegmentedToggle
              ariaLabel="Authentication mode"
              layoutId="cf-auth-card-mode"
              options={AUTH_MODE_OPTIONS}
              value={authMode}
              onChange={switchMode}
              dark={dark}
            />
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={isAdminRoute ? 'admin' : authMode}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mb-5"
          >
            <h1 className={`text-[1.5rem] font-semibold tracking-[-0.025em] ${t.title}`}>
              {isAdminRoute
                ? 'Admin Portal'
                : authMode === 'signup'
                ? 'Create Your Workspace'
                : 'Welcome Back'}
            </h1>
            <p className={`mt-1.5 text-xs leading-relaxed ${t.muted}`}>
              {isAdminRoute
                ? 'Sign in with your authorized admin Google account.'
                : authMode === 'signup'
                ? TRIAL_PROMISE_COPY
                : 'Sign in to access your clients, work items, and invoices.'}
            </p>
          </motion.div>
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              role="alert"
              initial={reduced ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -4 }}
              className={`mb-4 flex items-start gap-2 rounded-[0.625rem] p-3 ${t.alert}`}
            >
              <AlertCircle className={`size-4 shrink-0 mt-0.5 ${t.alertIcon}`} aria-hidden="true" />
              <span className="text-xs font-medium leading-snug">{formError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <FernlyMagneticButton
          type="button"
          variant="secondary"
          dark={dark}
          onClick={onLogin}
          disabled={isSigningIn || isSubmitting}
          className="w-full"
        >
          {isSigningIn ? (
            <Loader2 className={`size-4 animate-spin ${t.title}`} aria-hidden="true" />
          ) : (
            <OfficialGoogleIcon />
          )}
          <span>{isSigningIn ? 'Connecting...' : 'Continue with Google'}</span>
        </FernlyMagneticButton>

        {!isAdminRoute && (
          <>
            <div className="my-5 flex items-center gap-3" aria-hidden="true">
              <div className={`h-px flex-1 ${t.dividerLine}`} />
              <span className={`text-[0.6875rem] font-medium uppercase tracking-[0.12em] select-none ${t.dividerText}`}>
                OR
              </span>
              <div className={`h-px flex-1 ${t.dividerLine}`} />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
              <AnimatePresence initial={false}>
                {authMode === 'signup' && (
                  <motion.div
                    key="signup-name-field"
                    initial={reduced ? false : { opacity: 0, height: 0, y: -4 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, height: 0, y: -4 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-col gap-1.5 px-0.5 py-0.5 -mx-0.5 overflow-hidden"
                  >
                    <label htmlFor="cf-auth-name" className={`text-xs font-medium ${t.label}`}>
                      Your Name
                    </label>
                    <input
                      id="cf-auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errorField === 'name') setErrorField(null);
                      }}
                      placeholder="e.g. Rohan Deshmukh"
                      aria-invalid={errorField === 'name'}
                      className="cf-matte-input h-11 w-full rounded-[0.75rem] px-3.5 text-sm"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="cf-auth-email" className={`text-xs font-medium ${t.label}`}>
                  Email Address
                </label>
                <input
                  id="cf-auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorField === 'email') setErrorField(null);
                  }}
                  placeholder="you@creativestudio.com"
                  aria-invalid={errorField === 'email'}
                  className="cf-matte-input h-11 w-full rounded-[0.75rem] px-3.5 text-sm"
                />
              </div>

              <PasswordInputField
                value={password}
                showPassword={showPassword}
                hasError={errorField === 'password'}
                labelClass={t.label}
                eyeBtnClass={t.eyeBtn}
                onChange={(val) => {
                  setPassword(val);
                  if (errorField === 'password') setErrorField(null);
                }}
                onToggleShow={() => setShowPassword((prev) => !prev)}
              />

              <FernlyMagneticButton
                type="submit"
                variant="primary"
                dark={dark}
                disabled={isSubmitting || isSigningIn}
                className="mt-1.5 w-full text-[0.90625rem]"
              >
                {isSubmitting
                  ? 'Please wait...'
                  : authMode === 'signup'
                  ? 'Create Account & Start Free Trial'
                  : 'Sign In'}
              </FernlyMagneticButton>
            </form>
          </>
        )}

        <SignInCardFooter
          isAdminRoute={isAdminRoute}
          authMode={authMode}
          onSwitchMode={switchMode}
          onSupportingNavigate={onSupportingNavigate}
          theme={t}
        />
      </FernlyMatteCard>
    </div>
  );
};
