import React from 'react';
import { FernlyMagneticButton } from '@/components/ui/fernly-matte';

export interface OtpVerificationStepProps {
  email: string;
  code: string;
  dark: boolean;
  isSubmitting: boolean;
  isResending: boolean;
  verifyLockSeconds: number;
  resendSeconds: number;
  hasError: boolean;
  theme: {
    label: string;
    muted: string;
    btnLink: string;
  };
  onCodeChange: (next: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onResend: () => void;
  onChangeEmail: () => void;
}

/**
 * Inner 6-digit email OTP verification form rendered inside SignInCard with zero card resize.
 * Preserves exact monochrome light/dark design tokens and enforces live 60-second cooldown timers.
 */
export const OtpVerificationStep: React.FC<OtpVerificationStepProps> = ({
  code,
  dark,
  isSubmitting,
  isResending,
  verifyLockSeconds,
  resendSeconds,
  hasError,
  theme,
  onCodeChange,
  onSubmit,
  onResend,
  onChangeEmail,
}) => {
  const effectiveResendWait = Math.max(resendSeconds, verifyLockSeconds);
  const isVerifyDisabled = isSubmitting || verifyLockSeconds > 0 || code.length !== 6;
  const isResendDisabled = isResending || isSubmitting || effectiveResendWait > 0;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3.5" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="cf-auth-otp" className={`text-xs font-medium ${theme.label}`}>
          6-Digit Verification Code
        </label>
        <input
          id="cf-auth-otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          autoFocus
          required
          value={code}
          onChange={(e) => {
            const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
            onCodeChange(digitsOnly);
          }}
          placeholder="000000"
          aria-invalid={hasError}
          className="cf-matte-input h-11 w-full rounded-[0.75rem] px-3.5 text-center font-mono text-base tracking-[0.3em] tabular-nums"
        />
      </div>

      <FernlyMagneticButton
        type="submit"
        variant="primary"
        dark={dark}
        disabled={isVerifyDisabled}
        className="mt-1.5 w-full text-[0.90625rem]"
      >
        {isSubmitting
          ? 'Verifying...'
          : verifyLockSeconds > 0
          ? `Wait ${verifyLockSeconds}s`
          : 'Verify & Continue'}
      </FernlyMagneticButton>

      <div className="mt-1 flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={onResend}
          disabled={isResendDisabled}
          className={`rounded-[0.5rem] border-0 bg-transparent p-0 text-xs font-semibold transition-colors focus-visible:outline-2 ${
            isResendDisabled
              ? `${theme.muted} cursor-not-allowed opacity-75`
              : `${theme.btnLink} underline underline-offset-4 cursor-pointer`
          }`}
        >
          {isResending
            ? 'Sending code...'
            : effectiveResendWait > 0
            ? `Resend code in ${effectiveResendWait}s`
            : 'Resend code'}
        </button>

        <button
          type="button"
          onClick={onChangeEmail}
          disabled={isSubmitting || isResending}
          className={`rounded-[0.5rem] border-0 bg-transparent p-0 text-xs font-medium underline underline-offset-4 transition-colors cursor-pointer focus-visible:outline-2 ${theme.muted} hover:opacity-80`}
        >
          Change email
        </button>
      </div>
    </form>
  );
};
