import React, { Suspense } from 'react';
import { User } from 'firebase/auth';
import { LogOut, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../../types';
import { AppRoute } from '../../lib/router';
import { useAccess } from '../../hooks/useAccess';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import ErrorBoundary from '../ErrorBoundary';
import Logo, { BrandWordmark } from '../Logo';
import Footer from '../Footer';
import PricingPage from '../subscription/PricingPage';

const AdminTab = lazyWithRetry(() => import('../AdminTab'));
const UserOnboardingModal: React.ComponentType<any> = lazyWithRetry(
  () => import('../onboarding/UserOnboardingModal'),
  (m) => ({ default: m.default || m.UserOnboardingModal }),
);

interface AccessPaywallGateProps {
  user: User;
  profile: UserProfile | null;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => Promise<void>;
}

/**
 * Full-screen mandatory access gate rendered after authentication when the account
 * does not yet hold an active 7-day free trial or paid CrestFlow Pro entitlement.
 */
export const AccessPaywallGate: React.FC<AccessPaywallGateProps> = ({
  user,
  profile,
  onNavigate,
  onLogout,
}) => {
  const access = useAccess();
  const isReturningExpired = access.isExpired || access.trialUsed;

  return (
    <div className="min-h-screen w-full bg-bg-app text-text-primary flex flex-col justify-between overflow-y-auto">
      <header className="w-full bg-bg-surface border-b border-border-default px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Logo className="w-7 h-7" />
            <BrandWordmark className="h-[19px]" />
          </div>

          <div className="flex items-center gap-3">
            {user.email && (
              <span className="hidden sm:inline-block text-xs text-text-secondary">
                Signed in as <strong className="text-text-primary font-medium">{user.email}</strong>
              </span>
            )}
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 px-3 py-1.5 text-xs font-medium text-text-primary cursor-pointer transition-colors"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8">
          <div className="rounded-xl bg-bg-surface border border-border-default px-4 py-3.5 flex items-start gap-3 text-xs text-text-secondary">
            <ShieldCheck className="size-4 text-text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold text-text-primary">
                {isReturningExpired
                  ? 'Activate a CrestFlow Pro plan to enter your workspace'
                  : 'Complete activation to unlock your CrestFlow CRM dashboard'}
              </p>
              <p>
                {isReturningExpired
                  ? 'Your 7-day free trial or prior billing term has ended. Choose any plan below to restore full dashboard access immediately.'
                  : 'Start your 7-day free trial with no card required, or pick a Pro plan below to head straight into your workspace.'}
              </p>
            </div>
          </div>
        </div>

        <PricingPage
          user={user}
          profile={profile}
          onNavigateToDashboard={() => onNavigate('dashboard')}
        />
      </main>

      <Footer variant="minimal" onNavigate={(r) => onNavigate(r as AppRoute)} />
    </div>
  );
};

interface OnboardingGateViewProps {
  user: User;
  profile: UserProfile | null;
  fallback: React.ReactNode;
  onSaveProfile: (next: UserProfile) => Promise<void>;
  onLogout: () => Promise<void>;
  onComplete: (nextRoute?: AppRoute) => void;
  onNavigate: (route: AppRoute) => void;
}

/**
 * First-time trial onboarding screen isolating workspace setup from App.tsx.
 */
export const OnboardingGateView: React.FC<OnboardingGateViewProps> = ({
  user,
  profile,
  fallback,
  onSaveProfile,
  onLogout,
  onComplete,
  onNavigate,
}) => (
  <div className="h-screen w-full bg-bg-app text-text-primary overflow-y-auto flex flex-col justify-between">
    <ErrorBoundary fallbackTitle="Workspace Setup">
      <Suspense fallback={fallback}>
        <UserOnboardingModal
          user={user}
          profile={profile}
          isOpen={true}
          onSaveProfile={onSaveProfile}
          onLogout={onLogout}
          onComplete={onComplete}
        />
      </Suspense>
    </ErrorBoundary>
    <Footer onNavigate={(r) => onNavigate(r as AppRoute)} />
  </div>
);

export const AdminGateView: React.FC<{
  user: User;
  fallback: React.ReactNode;
  onNavigate: (route: AppRoute) => void;
}> = ({ user, fallback, onNavigate }) => (
  <div className="h-screen w-full bg-bg-app text-text-primary overflow-y-auto flex flex-col">
    <div className="flex-1">
      <Suspense fallback={fallback}>
        <AdminTab user={user} onNavigateBack={() => onNavigate('dashboard')} />
      </Suspense>
    </div>
    <Footer onNavigate={(r) => onNavigate(r as AppRoute)} />
  </div>
);
