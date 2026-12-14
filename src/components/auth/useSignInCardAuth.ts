import React, { useEffect, useState } from 'react';
import { validateEmailSyntaxAndPolicy } from '../../shared/authEmailValidator';
import { validateSignInPassword, validateSignUpPassword } from '../../shared/authCrypto';
import { executeInvisibleTurnstile } from '../../lib/invisibleTurnstile';
import {
  reportAuthLoginFailure,
  requestAuthLoginOtp,
  requestAuthOtpResend,
  requestAuthOtpSend,
  requestAuthOtpVerify,
} from '../../lib/authOtpApi';

export interface UseSignInCardAuthParams {
  isAdminRoute: boolean;
  initialMode: 'signin' | 'signup';
  onEmailSignUp?: (email: string, pass: string, name?: string) => Promise<{ success: boolean; error?: string }>;
  onEmailSignIn?: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
}

/**
 * Manages SignInCard credential validation, invisible Turnstile execution,
 * 6-digit email OTP verification, and live 60-second wrong-code / resend timers.
 */
export function useSignInCardAuth({
  isAdminRoute,
  initialMode,
  onEmailSignUp,
  onEmailSignIn,
}: UseSignInCardAuthParams) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>(isAdminRoute ? 'signin' : initialMode);
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpDestroyed, setOtpDestroyed] = useState(false);
  const [verifyLockSeconds, setVerifyLockSeconds] = useState(0);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<'name' | 'email' | 'password' | 'otp' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const hasActiveCountdown = verifyLockSeconds > 0 || resendSeconds > 0;
  useEffect(() => {
    if (!hasActiveCountdown) return;
    const timer = window.setInterval(() => {
      setVerifyLockSeconds((s) => (s > 1 ? s - 1 : 0));
      setResendSeconds((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveCountdown]);

  const switchMode = (next: 'signin' | 'signup') => {
    setAuthMode(next);
    setStep('credentials');
    setOtpCode('');
    setOtpDestroyed(false);
    setVerifyLockSeconds(0);
    setResendSeconds(0);
    setFormError(null);
    setErrorField(null);
  };

  const resetToEmailInput = () => {
    setStep('credentials');
    setOtpCode('');
    setFormError(null);
    setErrorField(null);
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setErrorField(null);

    if (authMode === 'signup' && !name.trim()) {
      setErrorField('name');
      setFormError('Please enter your name.');
      return;
    }

    const emailCheck = validateEmailSyntaxAndPolicy(email);
    if (!emailCheck.valid) {
      setErrorField('email');
      setFormError(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    const passCheck =
      authMode === 'signup' ? validateSignUpPassword(password) : validateSignInPassword(password);
    if (!passCheck.valid) {
      setErrorField('password');
      setFormError(passCheck.error || 'Please enter a valid password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const turnstileToken = await executeInvisibleTurnstile();
      const res =
        authMode === 'signup'
          ? await requestAuthOtpSend({ email: emailCheck.email, mode: 'signup', password, turnstileToken })
          : await requestAuthLoginOtp({ email: emailCheck.email, password, turnstileToken });

      if (!res.ok) {
        setFormError(res.error || 'Unable to send verification code. Please try again.');
        return;
      }

      setEmail(emailCheck.email);
      setOtpCode('');
      setOtpDestroyed(false);
      setVerifyLockSeconds(0);
      setResendSeconds(res.resendAfterSeconds ?? 60);
      setStep('otp');
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyLockSeconds > 0) return;
    setFormError(null);
    setErrorField(null);

    if (!/^\d{6}$/.test(otpCode)) {
      setErrorField('otp');
      setFormError('Please enter the 6-digit code sent to your email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const verifyRes = await requestAuthOtpVerify({ email, mode: authMode, code: otpCode });
      if (!verifyRes.ok) {
        setErrorField('otp');
        const wait = verifyRes.retryAfterSeconds ?? 0;
        if (wait > 0) {
          setVerifyLockSeconds(wait);
          setResendSeconds((prev) => Math.max(prev, wait));
        }
        setOtpDestroyed(Boolean(verifyRes.destroyed));
        setFormError(verifyRes.error || 'Incorrect verification code.');
        return;
      }

      if (authMode === 'signup' && onEmailSignUp) {
        const res = await onEmailSignUp(email, password, name);
        if (!res.success) {
          setStep('credentials');
          setFormError(res.error || 'Failed to create account.');
        }
      } else if (onEmailSignIn) {
        const res = await onEmailSignIn(email, password);
        if (!res.success) {
          const failReport = await reportAuthLoginFailure(email);
          setStep('credentials');
          setOtpCode('');
          setFormError(
            failReport.status === 429 && failReport.error
              ? failReport.error
              : res.error || 'Invalid email or password.',
          );
        }
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Verification error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (verifyLockSeconds > 0 || resendSeconds > 0 || isResending) return;
    setIsResending(true);
    setFormError(null);
    setErrorField(null);
    try {
      const turnstileToken = await executeInvisibleTurnstile();
      const res = await requestAuthOtpResend({ email, mode: authMode, turnstileToken });
      if (!res.ok) {
        if (res.retryAfterSeconds) setResendSeconds(res.retryAfterSeconds);
        setFormError(res.error || 'Please wait before requesting a new code.');
        return;
      }
      setOtpCode('');
      setOtpDestroyed(false);
      setVerifyLockSeconds(0);
      setResendSeconds(res.resendAfterSeconds ?? 60);
    } finally {
      setIsResending(false);
    }
  };

  const activeAlertText =
    step === 'otp' && verifyLockSeconds > 0
      ? otpDestroyed
        ? `Too many incorrect attempts. Wait ${verifyLockSeconds}s to request a new code.`
        : `Incorrect code. Wait ${verifyLockSeconds}s to try again or resend`
      : formError;

  return {
    authMode,
    step,
    name,
    email,
    password,
    otpCode,
    verifyLockSeconds,
    resendSeconds,
    showPassword,
    errorField,
    isSubmitting,
    isResending,
    activeAlertText,
    setName,
    setEmail,
    setPassword,
    setOtpCode,
    setShowPassword,
    setErrorField,
    switchMode,
    resetToEmailInput,
    handleCredentialsSubmit,
    handleVerifySubmit,
    handleResendOtp,
  };
}
