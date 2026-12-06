import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const OfficialGoogleIcon: React.FC = () => (
  <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

interface SignInCardFooterProps {
  isAdminRoute: boolean;
  authMode: 'signin' | 'signup';
  onSwitchMode: (mode: 'signin' | 'signup') => void;
  onSupportingNavigate: (route: 'privacy' | 'terms' | 'contact' | string) => void;
  theme: {
    footerDivider: string;
    muted: string;
    btnLink: string;
    link: string;
  };
}

export const SignInCardFooter: React.FC<SignInCardFooterProps> = ({
  isAdminRoute,
  authMode,
  onSwitchMode,
  onSupportingNavigate,
  theme,
}) => (
  <div className={`mt-6 flex flex-col gap-2 pt-4 text-center border-t ${theme.footerDivider}`}>
    {!isAdminRoute && (
      <p className={`text-xs ${theme.muted}`}>
        {authMode === 'signup' ? 'Already have an account?' : "Don't have an account yet?"}{' '}
        <button
          type="button"
          onClick={() => onSwitchMode(authMode === 'signup' ? 'signin' : 'signup')}
          className={`ml-0.5 rounded-[0.5rem] border-0 bg-transparent p-0 text-xs font-semibold underline underline-offset-4 transition-colors cursor-pointer focus-visible:outline-2 ${theme.btnLink}`}
        >
          {authMode === 'signup' ? 'Sign in' : 'Create one free'}
        </button>
      </p>
    )}

    <p className={`text-xs leading-relaxed ${theme.muted}`}>
      By continuing, you agree to our{' '}
      <a
        href="/terms"
        onClick={(e) => {
          e.preventDefault();
          onSupportingNavigate('terms');
        }}
        className={`underline underline-offset-4 ${theme.link}`}
      >
        Terms
      </a>{' '}
      and{' '}
      <a
        href="/privacy"
        onClick={(e) => {
          e.preventDefault();
          onSupportingNavigate('privacy');
        }}
        className={`underline underline-offset-4 ${theme.link}`}
      >
        Privacy Policy
      </a>
      .
    </p>
  </div>
);

interface PasswordInputFieldProps {
  value: string;
  showPassword: boolean;
  hasError: boolean;
  labelClass: string;
  eyeBtnClass: string;
  onChange: (value: string) => void;
  onToggleShow: () => void;
}

export const PasswordInputField: React.FC<PasswordInputFieldProps> = ({
  value,
  showPassword,
  hasError,
  labelClass,
  eyeBtnClass,
  onChange,
  onToggleShow,
}) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor="cf-auth-password" className={`text-xs font-medium ${labelClass}`}>
      Password
    </label>
    <div className="relative">
      <input
        id="cf-auth-password"
        type={showPassword ? 'text' : 'password'}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="••••••••"
        aria-invalid={hasError}
        className="cf-matte-input h-11 w-full rounded-[0.75rem] pl-3.5 pr-11 text-sm"
      />
      <button
        type="button"
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        onClick={onToggleShow}
        className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[0.5rem] border-0 bg-transparent p-1.5 transition-colors cursor-pointer focus-visible:outline-2 ${eyeBtnClass}`}
      >
        {showPassword ? (
          <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    </div>
  </div>
);
