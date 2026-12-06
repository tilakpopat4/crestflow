import React, { Suspense, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { AlertCircle, ArrowLeft, Check, Loader2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../../types';
import { AppRoute } from '../../lib/router';
import { useAccess } from '../../hooks/useAccess';
import { useToast } from '../../context/ToastContext';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { ALL_DISPLAY_PLANS, PaidPlanKey, PlanPricing, TRIAL_PROMISE_COPY, getPlanDisclosureText } from '../../shared/pricing';
import { launchPlanCheckout } from '../../lib/razorpay';
import crestflowLockupBlackUrl from '../../test-landing/brand-assets/crestflow-lockup-black-transparent.png';
import ErrorBoundary from '../ErrorBoundary';
import Footer from '../Footer';
import '../auth/auth-screen.css';

const AdminTab = lazyWithRetry(() => import('../AdminTab'));
const UserOnboardingModal: React.ComponentType<any> = lazyWithRetry(
  () => import('../onboarding/UserOnboardingModal'),
  (m) => ({ default: m.default || m.UserOnboardingModal }),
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
export const AccessPaywallGate: React.FC<AccessPaywallGateProps> = ({ user, profile, reason, onNavigate, onLogout }) => {
  const access = useAccess();
  const { showToast } = useToast();
  const [loadingPlanId, setLoadingPlanId] = useState<string | null>(null);
  const [activatingTimedOut, setActivatingTimedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => () => { if (timeoutRef.current) window.clearTimeout(timeoutRef.current); }, []);

  const isTrialActive = access.state === 'trialing';
  const isPaidActive = access.isPaidSubscriber;
  const isReturningExpired = access.isExpired || (!isTrialActive && !isPaidActive && access.trialUsed);
  const canReturnToDashboard = access.canWrite;
  const postPaymentRoute: AppRoute = reason === 'portfolio' ? 'portfolio' : 'dashboard';
  const checkoutMode = access.recurringPlansConfigured ? 'subscription' : 'order';

  const handleSelectPlan = async (plan: PlanPricing) => {
    setError(null);
    if (plan.isTrial || plan.id === 'trial') {
      setLoadingPlanId('trial');
      const res = await access.activateTrial();
      setLoadingPlanId(null);
      if (!res.success) {
        setError(res.error || 'Could not start free trial.');
        return;
      }
      showToast('7-day free trial activated.', 'success');
      onNavigate('dashboard');
      return;
    }

    setLoadingPlanId(plan.id);
    setActivatingTimedOut(false);
    try {
      await launchPlanCheckout({
        planKey: plan.id as PaidPlanKey,
        name: profile?.name || user.displayName || 'CrestFlow Creator',
        email: user.email || '',
        phone: profile?.phone || '',
        uid: user.uid,
        onActivating: () => {
          access.setActivatingPlan(true);
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          timeoutRef.current = window.setTimeout(() => setActivatingTimedOut(true), 10000);
        },
        onDismiss: () => {
          setLoadingPlanId(null);
          access.setActivatingPlan(false);
        },
        onFailure: (msg) => {
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          setLoadingPlanId(null);
          access.setActivatingPlan(false);
          setActivatingTimedOut(false);
          setError(msg);
        },
        onSuccess: async () => {
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          await access.refreshAccess();
          setLoadingPlanId(null);
          access.setActivatingPlan(false);
          setActivatingTimedOut(false);
          showToast(`${plan.name} activated.`, 'success');
          onNavigate(postPaymentRoute);
        },
      });
    } catch (err) {
      setLoadingPlanId(null);
      access.setActivatingPlan(false);
      setError(err instanceof Error ? err.message : 'Unable to start Razorpay checkout.');
    }
  };

  return (
    <div className="cf-auth-screen-root min-h-screen w-full bg-[#FFFFFF] text-[#111111] flex flex-col justify-between overflow-x-clip">
      <header className="w-full px-5 sm:px-10 py-5">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <img src={crestflowLockupBlackUrl} alt="CrestFlow" width={160} height={36} className="h-6 w-auto object-contain select-none" />
          <div className="flex items-center gap-2.5 sm:gap-3">
            {user.email && (
              <span className="hidden sm:inline-block text-xs text-[#52525B]">
                Signed in as <strong className="font-medium text-[#111111]">{user.email}</strong>
              </span>
            )}
            {canReturnToDashboard && (
              <button type="button" onClick={() => onNavigate('dashboard')} className="inline-flex items-center gap-1.5 rounded-full border-0 bg-[#F3F4F6] hover:bg-[#E4E4E7] px-3.5 py-1.5 text-xs font-medium text-[#111111] cursor-pointer transition-colors">
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                <span>Back to Dashboard</span>
              </button>
            )}
            <button type="button" onClick={() => void onLogout()} className="inline-flex items-center gap-1.5 rounded-full border-0 bg-[#F3F4F6] hover:bg-[#E4E4E7] px-3.5 py-1.5 text-xs font-medium text-[#111111] cursor-pointer transition-colors">
              <LogOut className="size-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 sm:px-10 py-8 sm:py-12 space-y-8">
        <div className="max-w-2xl space-y-2.5">
          <h1 className="lt-font-hero text-[32px] sm:text-[42px] leading-[1.08] tracking-[-0.02em] text-[#111111]">
            {isReturningExpired ? 'Reactivate your workspace' : 'Choose how you want to start'}
          </h1>
          <p className="lt-font-sub text-[15px] text-[#52525B] leading-relaxed">
            {isReturningExpired
              ? 'Your 7-day trial or prior billing term has ended. Pick any plan below to restore full dashboard access immediately.'
              : reason === 'portfolio' && isTrialActive
              ? 'Your 7-day free trial is active. Choose any Pro plan below to unlock Portfolio and Client Requests immediately.'
              : `${TRIAL_PROMISE_COPY} Pick your free 7-day trial or go Pro to unlock your CrestFlow CRM dashboard.`}
          </p>
        </div>

        {access.activatingPlan && (
          <div className="max-w-md rounded-[16px] bg-[#F3F4F6] p-5 space-y-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[#111111]">
              <Loader2 className="size-4 animate-spin" />
              <span>Activating your plan...</span>
            </div>
            <p className="text-xs text-[#52525B]">Confirming payment signature and syncing access.</p>
            {activatingTimedOut && (
              <button
                type="button"
                onClick={async () => {
                  await access.refreshAccess();
                  if (access.canWrite) {
                    access.setActivatingPlan(false);
                    onNavigate('dashboard');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border-0 bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                <span>Refresh status</span>
              </button>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="max-w-xl rounded-[12px] bg-[#F3F4F6] px-4 py-3 flex items-start gap-2.5 text-xs font-medium text-[#111111]">
            <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 items-stretch">
          {ALL_DISPLAY_PLANS.map((plan) => {
            const isTrial = Boolean(plan.isTrial || plan.id === 'trial');
            const isBest = Boolean(plan.isBestValue);
            const trialDisabled = isTrial && (isReturningExpired || isTrialActive || isPaidActive);
            const paidDisabled = !isTrial && isPaidActive;
            const disclosure = isTrial ? TRIAL_PROMISE_COPY : getPlanDisclosureText(plan, checkoutMode);

            return (
              <article
                key={plan.id}
                className={`flex flex-col justify-between rounded-[20px] p-6 transition-transform duration-200 ${
                  isBest
                    ? 'bg-[#111111] text-[#FFFFFF] cf-light-shadow-ink'
                    : 'bg-[#F3F4F6] text-[#111111] cf-light-shadow-soft'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-semibold ${isBest ? 'text-[#FFFFFF]' : 'text-[#111111]'}`}>
                      {plan.name}
                    </span>
                    {plan.savingsBadge && (
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${isBest ? 'bg-[#FFFFFF]/15 text-[#FFFFFF]' : 'bg-[#FFFFFF] text-[#111111]'}`}>
                        {plan.savingsBadge}
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-semibold tracking-tight tabular-nums">₹{plan.price}</span>
                    <span className={`text-xs ${isBest ? 'text-[#D4D4D8]' : 'text-[#71717A]'}`}>
                      / {plan.interval}
                    </span>
                  </div>
                  <ul className="mt-5 space-y-2.5">
                    {plan.features.slice(0, 3).map((feat) => (
                      <li key={feat} className={`flex items-start gap-2 text-xs leading-relaxed ${isBest ? 'text-[#E4E4E7]' : 'text-[#52525B]'}`}>
                        <Check className={`size-3.5 shrink-0 mt-0.5 ${isBest ? 'text-[#FFFFFF]' : 'text-[#111111]'}`} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 space-y-2">
                  <button
                    type="button"
                    disabled={Boolean(loadingPlanId) || trialDisabled || paidDisabled}
                    onClick={() => void handleSelectPlan(plan)}
                    className={`w-full rounded-full border-0 py-2.5 px-4 text-xs font-semibold transition-opacity cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isBest ? 'bg-[#FFFFFF] text-[#111111] hover:opacity-90' : 'bg-[#111111] text-[#FFFFFF] hover:opacity-90'
                    }`}
                  >
                    {loadingPlanId === plan.id
                      ? 'Please wait...'
                      : isTrial && isTrialActive
                      ? 'Trial Active'
                      : trialDisabled
                      ? 'Trial Already Used'
                      : paidDisabled
                      ? 'Plan Active'
                      : isTrial
                      ? 'Start 7-Day Free Trial'
                      : `Choose ${plan.name}`}
                  </button>
                  <p className={`text-[11px] leading-snug text-center ${isBest ? 'text-[#A1A1AA]' : 'text-[#71717A]'}`}>
                    {disclosure}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-[#71717A]">
          <ShieldCheck className="size-4 text-[#111111] shrink-0" />
          <span>Direct UPI invoicing with zero commission. Read our <a href="/refund" onClick={(e) => { e.preventDefault(); onNavigate('refund'); }} className="text-[#111111] underline underline-offset-4">Refund Policy</a>.</span>
        </div>
      </main>

      <Footer variant="minimal" onNavigate={(r) => onNavigate(r as AppRoute)} />
    </div>
  );
};

interface OnboardingGateViewProps {
  user: User; profile: UserProfile | null; fallback: React.ReactNode;
  onSaveProfile: (next: UserProfile) => Promise<void>; onLogout: () => Promise<void>;
  onComplete: (nextRoute?: AppRoute) => void; onNavigate: (route: AppRoute) => void;
}

export const OnboardingGateView: React.FC<OnboardingGateViewProps> = ({ user, profile, fallback, onSaveProfile, onLogout, onComplete, onNavigate }) => (
  <div className="h-screen w-full bg-bg-app text-text-primary overflow-y-auto flex flex-col justify-between">
    <ErrorBoundary fallbackTitle="Workspace Setup">
      <Suspense fallback={fallback}>
        <UserOnboardingModal user={user} profile={profile} isOpen={true} onSaveProfile={onSaveProfile} onLogout={onLogout} onComplete={onComplete} />
      </Suspense>
    </ErrorBoundary>
    <Footer onNavigate={(r) => onNavigate(r as AppRoute)} />
  </div>
);

export const AdminGateView: React.FC<{ user: User; fallback: React.ReactNode; onNavigate: (route: AppRoute) => void }> = ({ user, fallback, onNavigate }) => (
  <div className="h-screen w-full bg-bg-app text-text-primary overflow-y-auto flex flex-col">
    <div className="flex-1"><Suspense fallback={fallback}><AdminTab user={user} onNavigateBack={() => onNavigate('dashboard')} /></Suspense></div>
    <Footer onNavigate={(r) => onNavigate(r as AppRoute)} />
  </div>
);
