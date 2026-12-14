import React from 'react';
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
import { OtpVerificationStep } from './OtpVerificationStep';
import { useSignInCardAuth } from './useSignInCardAuth';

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
 * with 1-click Google OAuth and inner 6-digit Email OTP verification (zero card resize).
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
  const state = useSignInCardAuth({
    isAdminRoute,
    initialMode,
    onEmailSignUp,
    onEmailSignIn,
  });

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
              value={state.authMode}
              onChange={state.switchMode}
              dark={dark}
            />
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={isAdminRoute ? 'admin' : `${state.authMode}-${state.step}`}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mb-5"
          >
            <h1 className={`text-[1.5rem] font-semibold tracking-[-0.025em] ${t.title}`}>
              {isAdminRoute
                ? 'Admin Portal'
                : state.step === 'otp'
                ? 'Verify Your Email'
                : state.authMode === 'signup'
                ? 'Create Your Workspace'
                : 'Welcome Back'}
            </h1>
            <p className={`mt-1.5 text-xs leading-relaxed ${t.muted}`}>
              {isAdminRoute
                ? 'Sign in with your authorized admin Google account.'
                : state.step === 'otp'
                ? `Enter the 6-digit code sent to ${state.email}`
                : state.authMode === 'signup'
                ? TRIAL_PROMISE_COPY
                : 'Sign in to access your clients, work items, and invoices.'}
            </p>
          </motion.div>
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {state.activeAlertText && (
            <motion.div
              role="alert"
              initial={reduced ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -4 }}
              className={`mb-4 flex items-start gap-2 rounded-[0.625rem] p-3 ${t.alert}`}
            >
              <AlertCircle className={`size-4 shrink-0 mt-0.5 ${t.alertIcon}`} aria-hidden="true" />
              <span className="text-xs font-medium leading-snug">{state.activeAlertText}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <FernlyMagneticButton
          type="button"
          variant="secondary"
          dark={dark}
          onClick={onLogin}
          disabled={isSigningIn || state.isSubmitting}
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

            {state.step === 'otp' ? (
              <OtpVerificationStep
                email={state.email}
                code={state.otpCode}
                dark={dark}
                isSubmitting={state.isSubmitting}
                isResending={state.isResending}
                verifyLockSeconds={state.verifyLockSeconds}
                resendSeconds={state.resendSeconds}
                hasError={state.errorField === 'otp'}
                theme={t}
                onCodeChange={(next) => {
                  state.setOtpCode(next);
                  if (state.errorField === 'otp') state.setErrorField(null);
                }}
                onSubmit={state.handleVerifySubmit}
                onResend={state.handleResendOtp}
                onChangeEmail={state.resetToEmailInput}
              />
            ) : (
              <form onSubmit={state.handleCredentialsSubmit} className="flex flex-col gap-3.5" noValidate>
                <AnimatePresence initial={false}>
                  {state.authMode === 'signup' && (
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
                        value={state.name}
                        onChange={(e) => {
                          state.setName(e.target.value);
                          if (state.errorField === 'name') state.setErrorField(null);
                        }}
                        placeholder="e.g. Rohan Deshmukh"
                        aria-invalid={state.errorField === 'name'}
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
                    value={state.email}
                    onChange={(e) => {
                      state.setEmail(e.target.value);
                      if (state.errorField === 'email') state.setErrorField(null);
                    }}
                    placeholder="you@creativestudio.com"
                    aria-invalid={state.errorField === 'email'}
                    className="cf-matte-input h-11 w-full rounded-[0.75rem] px-3.5 text-sm"
                  />
                </div>

                <PasswordInputField
                  value={state.password}
                  showPassword={state.showPassword}
                  hasError={state.errorField === 'password'}
                  labelClass={t.label}
                  eyeBtnClass={t.eyeBtn}
                  onChange={(val) => {
                    state.setPassword(val);
                    if (state.errorField === 'password') state.setErrorField(null);
                  }}
                  onToggleShow={() => state.setShowPassword((prev) => !prev)}
                />

                <FernlyMagneticButton
                  type="submit"
                  variant="primary"
                  dark={dark}
                  disabled={state.isSubmitting || isSigningIn}
                  className="mt-1.5 w-full text-[0.90625rem]"
                >
                  {state.isSubmitting
                    ? 'Sending code...'
                    : state.authMode === 'signup'
                    ? 'Create Account & Start Free Trial'
                    : 'Sign In'}
                </FernlyMagneticButton>
              </form>
            )}
          </>
        )}

        <SignInCardFooter
          isAdminRoute={isAdminRoute}
          authMode={state.authMode}
          onSwitchMode={state.switchMode}
          onSupportingNavigate={onSupportingNavigate}
          theme={t}
        />
      </FernlyMatteCard>
    </div>
  );
};
