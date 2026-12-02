import React, { useState } from 'react';
import Logo from '../Logo';
import { Eye, EyeOff } from 'lucide-react';
import { TRIAL_PROMISE_COPY } from '../../shared/pricing';

interface SignInCardProps {
  isAdminRoute: boolean;
  isSigningIn: boolean;
  onLogin: () => void;
  onEmailSignUp?: (email: string, pass: string, name?: string) => Promise<{ success: boolean; error?: string }>;
  onEmailSignIn?: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  onSupportingNavigate: (route: 'privacy' | 'terms' | 'contact') => void;
  initialMode?: 'signin' | 'signup';
}

export const SignInCard: React.FC<SignInCardProps> = ({
  isAdminRoute,
  isSigningIn,
  onLogin,
  onEmailSignUp,
  onEmailSignIn,
  onSupportingNavigate,
  initialMode = 'signup',
}) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>(isAdminRoute ? 'signin' : initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (authMode === 'signup' && !name.trim()) {
      setFormError('Please enter your name.');
      return;
    }

    if (!email.trim()) {
      setFormError('Please enter your email address.');
      return;
    }

    if (!password) {
      setFormError('Please enter your password.');
      return;
    }

    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (authMode === 'signup' && onEmailSignUp) {
        const res = await onEmailSignUp(email, password, name);
        if (!res.success) {
          setFormError(res.error || 'Failed to create account.');
        }
      } else if (onEmailSignIn) {
        const res = await onEmailSignIn(email, password);
        if (!res.success) {
          setFormError(res.error || 'Failed to sign in.');
        }
      }
    } catch (err: any) {
      setFormError(err.message || 'Authentication error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[420px] mx-auto">
      <div className="bg-bg-surface-raised border border-border-default p-6 sm:p-8 rounded-xl text-left">
        {/* Brand Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Logo className="w-6 h-6" />
            <span className="text-sm font-bold text-text-primary tracking-tight">CrestFlow</span>
          </div>
          {!isAdminRoute && (
            <div className="flex items-center gap-1 bg-bg-surface p-1 rounded-lg">
              <button
                type="button"
                onClick={() => { setAuthMode('signup'); setFormError(null); }}
                className={`px-3 py-1 text-xs rounded-full transition-colors duration-150 border-0 cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-pill-active-bg text-pill-active-fg font-semibold'
                    : 'bg-transparent text-pill-inactive-fg font-medium hover:bg-pill-hover-bg hover:text-pill-hover-fg'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('signin'); setFormError(null); }}
                className={`px-3 py-1 text-xs rounded-full transition-colors duration-150 border-0 cursor-pointer ${
                  authMode === 'signin'
                    ? 'bg-pill-active-bg text-pill-active-fg font-semibold'
                    : 'bg-transparent text-pill-inactive-fg font-medium hover:bg-pill-hover-bg hover:text-pill-hover-fg'
                }`}
              >
                Sign In
              </button>
            </div>
          )}
        </div>

        <h2 className="text-xl font-bold text-text-primary mb-1">
          {isAdminRoute
            ? 'Admin Portal'
            : authMode === 'signup'
            ? 'Create Your Workspace'
            : 'Welcome Back'}
        </h2>
        <p className="text-text-secondary mb-5 text-xs leading-relaxed">
          {isAdminRoute
            ? 'Sign in with your authorized admin Google account.'
            : authMode === 'signup'
            ? TRIAL_PROMISE_COPY
            : 'Sign in to access your clients, work items, and invoices.'}
        </p>

        {formError && (
          <div className="mb-4 p-3 rounded-lg bg-bg-inset border border-input-border-error text-sm font-bold text-accent-critical-critical">
            {formError}
          </div>
        )}

        {/* Secondary Google Button */}
        <button
          type="button"
          onClick={onLogin}
          disabled={isSigningIn || isSubmitting}
          className="w-full min-h-[44px] sm:min-h-[40px] flex items-center justify-center gap-2.5 bg-btn-secondary-bg hover:bg-btn-secondary-hover border border-btn-secondary-border disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg text-btn-secondary-fg py-2.5 px-4 rounded-lg font-medium text-sm transition-colors duration-150 cursor-pointer"
        >
          {isSigningIn ? (
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12.545,10.239v3.821h5.445c-0.712,2.315-2.647,3.972-5.445,3.972c-3.332,0-6.033-2.701-6.033-6.032s2.701-6.032,6.033-6.032c1.498,0,2.866,0.549,3.921,1.453l2.814-2.814C17.503,2.988,15.139,2,12.545,2C7.021,2,2.543,6.477,2.543,12s4.478,10,10.002,10c8.396,0,10.249-7.85,9.426-11.748L12.545,10.239z"
              />
            </svg>
          )}
          <span>{isSigningIn ? 'Connecting...' : `Continue with Google`}</span>
        </button>

        {!isAdminRoute && (
          <>
            <div className="my-4 flex items-center gap-3">
              <div className="h-px bg-border-default flex-1" />
              <span className="text-xs uppercase tracking-wider text-text-secondary font-medium select-none">
                OR
              </span>
              <div className="h-px bg-border-default flex-1" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-sm font-semibold text-text-primary mb-1">
                    Your Name <span className="text-accent-critical-critical" aria-hidden="true">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Tilak Popat"
                    className="w-full h-10 bg-input-bg border border-input-border focus:border-input-border-focus rounded-lg px-3 text-sm text-input-fg placeholder:text-input-placeholder"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-text-primary mb-1">
                  Email Address <span className="text-accent-critical-critical" aria-hidden="true">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@creativestudio.com"
                  className="w-full h-10 bg-input-bg border border-input-border focus:border-input-border-focus rounded-lg px-3 text-sm text-input-fg placeholder:text-input-placeholder"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-text-primary mb-1">
                  Password <span className="text-accent-critical-critical" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 bg-input-bg border border-input-border focus:border-input-border-focus rounded-lg pl-3 pr-10 text-sm text-input-fg placeholder:text-input-placeholder"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-pill-inactive-fg hover:text-pill-hover-fg bg-transparent border-0 cursor-pointer p-1"
                  >
                    {showPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isSigningIn}
                className="w-full min-h-[44px] sm:min-h-[40px] py-2.5 px-4 bg-btn-critical-bg hover:outline-2 hover:outline-offset-2 hover:outline-focus-ring disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg text-btn-critical-fg rounded-lg font-bold text-[15px] transition-colors duration-150 cursor-pointer border-0 mt-1"
              >
                {isSubmitting ? 'Please wait...' : authMode === 'signup' ? 'Create Account & Start Free Trial' : 'Sign In'}
              </button>
            </form>
          </>
        )}

        {/* Footer info & links */}
        <div className="mt-5 pt-3 border-t border-border-default text-center space-y-1.5">
          {!isAdminRoute && (
            <p className="text-xs text-text-secondary">
              {authMode === 'signup'
                ? 'Already have an account? '
                : "Don't have an account yet? "}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'signup' ? 'signin' : 'signup');
                  setFormError(null);
                }}
                className="text-text-primary hover:font-semibold font-medium underline border-0 bg-transparent cursor-pointer p-0 text-xs ml-1"
              >
                {authMode === 'signup' ? 'Sign in' : 'Create one free'}
              </button>
            </p>
          )}

          <p className="text-xs text-text-secondary pt-0.5 leading-relaxed">
            By continuing, you agree to our{' '}
            <a
              href="/terms"
              onClick={(e) => { e.preventDefault(); onSupportingNavigate('terms'); }}
              className="text-text-primary underline"
            >
              Terms
            </a>{' '}
            and{' '}
            <a
              href="/privacy"
              onClick={(e) => { e.preventDefault(); onSupportingNavigate('privacy'); }}
              className="text-text-primary underline"
            >
              Privacy Policy
            </a>.
          </p>
        </div>
      </div>
    </div>
  );
};
