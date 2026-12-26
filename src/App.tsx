/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useLayoutEffect, Suspense, type ComponentType } from 'react';
import { User } from 'firebase/auth';
import { useAuthSession } from './hooks/useAuthSession';
import { AccessProvider } from './context/AccessContext';
import { useAccess } from './hooks/useAccess';
import { useSubscription } from './hooks/useSubscription';
import { useUserProfile } from './hooks/useUserProfile';
import { useAppRouter } from './hooks/useAppRouter';
import { useSidebarCollapse } from './hooks/useSidebarCollapse';
import { useAnniversaryCheck } from './hooks/useAnniversaryCheck';
import { AppRoute } from './lib/router';
import { hasAuthSessionCookie, isPublicSupportingRoute, resolveAuthCardModeFromPath, resolveAuthenticatedView, resolveUnauthenticatedRedirect } from './lib/authRedirect';
import { useWorkspaceRedirects } from './hooks/useWorkspaceRedirects'; // resolveAuthenticatedRedirect
import { SignInScreen } from './components/auth/SignInScreen';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { WorkspaceShellSkeleton } from './components/skeletons';
import { updatePageMeta } from './lib/seoMeta';
import { scheduleScrollReset } from './lib/scrollReset';
import { isBrowserAdminHost } from './shared/adminHost';
import { useAdminSso } from './hooks/useAdminSso';

const BlockedUserScreen: ComponentType<any> = lazyWithRetry(() => import('./components/auth/BlockedUserScreen'), m => ({ default: m.BlockedUserScreen }));
const AccessPaywallGate: ComponentType<any> = lazyWithRetry(() => import('./components/access/AccessPaywallGate'), m => ({ default: m.AccessPaywallGate }));
const AdminGateView: ComponentType<any> = lazyWithRetry(() => import('./components/access/AccessPaywallGate'), m => ({ default: m.AdminGateView }));
const OnboardingGateView: ComponentType<any> = lazyWithRetry(() => import('./components/access/AccessPaywallGate'), m => ({ default: m.OnboardingGateView }));
const WorkspaceShell: ComponentType<any> = lazyWithRetry(() => import('./components/layout/WorkspaceShell'), m => ({ default: m.WorkspaceShell }));
const UpgradeSheet: ComponentType<any> = lazyWithRetry(() => import('./components/access/UpgradeSheet'), m => ({ default: m.UpgradeSheet }));
const PublicPageView = lazyWithRetry(() => import('./components/layout/PublicPageView'));
const SpecialRouteView: ComponentType<any> = lazyWithRetry(() => import('./components/layout/SpecialRouteView'), m => ({ default: m.SpecialRouteView }));
const DevOnboardingSandbox = lazyWithRetry(() => import('./components/onboarding/DevOnboardingSandbox'));
const DevDashboardSandbox = lazyWithRetry(() => import('./components/dashboard/DevDashboardSandbox'));

const ViewLoadingFallback = () => (
  <div className="flex-1 flex flex-col items-center justify-center p-12 min-h-[360px] bg-bg-app select-none">
    <div className="w-8 h-8 rounded-full border-2 border-border-default border-t-text-primary animate-spin mb-3" />
    <span className="text-xs font-medium text-text-secondary tracking-wide">Loading workspace...</span>
  </div>
);

export type Tab = 'dashboard' | 'clients' | 'work' | 'invoice' | 'reviews' | 'onboarding' | 'portfolio' | 'admin' | 'profile';

interface AppWorkspaceProps {
  user: User | null;
  authLoading: boolean;
  isSigningIn: boolean;
  isBlocked: boolean | null;
  handleLogin: () => Promise<void>;
  handleEmailSignUp: (email: string, password: string, displayName?: string) => Promise<{ success: boolean; error?: string }>;
  handleEmailSignIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  handleLogout: () => Promise<void>;
}

function AppWorkspace({
  user,
  authLoading,
  isSigningIn,
  isBlocked,
  handleLogin,
  handleEmailSignUp,
  handleEmailSignIn,
  handleLogout,
}: AppWorkspaceProps) {
  const { currentRoute, currentPath, params, isSpecialMode, navigate } = useAppRouter();
  const ssoChecking = useAdminSso(user, authLoading);
  const access = useAccess();
  const subscriptionState = useSubscription(user?.uid, user?.email || undefined);
  const { isCollapsed: isSidebarCollapsed, toggleSidebar, collapseSidebar, expandSidebar } = useSidebarCollapse();
  const { profile, privateSettings, profilesLoading, handleSaveProfile } = useUserProfile(user);
  const { journey, isAnniversaryModalOpen, openAnniversaryModal, closeAnniversaryModal } = useAnniversaryCheck(
    user,
    profile?.freelanceStartDate,
  );

  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [selectedClientIdFromSearch, setSelectedClientIdFromSearch] = useState<string | null>(null);
  const [isOnboardingCompleted, setIsOnboardingCompleted] = useState(false);
  const [onboardingRunCount, setOnboardingRunCount] = useState(0);
  const [isTestingOnboarding, setIsTestingOnboarding] = useState(false);

  const startOnboardingTest = () => {
    try { if (user?.uid) localStorage.removeItem(`crestflow_onboarded_${user.uid}`); } catch { /* ignore */ }
    setIsOnboardingCompleted(false);
    setOnboardingRunCount((c) => c + 1);
    setIsTestingOnboarding(true);
  };

  const rawPathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const cleanDevPath = rawPathname.replace(/\/+$/, '').toLowerCase();
  const isLocalDevHost = import.meta.env.DEV && typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname);

  const isAlwaysFreshUser = Boolean(profile?.alwaysFreshUser);

  useEffect(() => { updatePageMeta(currentRoute); }, [currentRoute]);
  useLayoutEffect(() => { scheduleScrollReset(); }, [currentRoute, currentPath, isSpecialMode, user?.uid]);
  useEffect(() => {
    if (!user?.uid || typeof window === 'undefined') return;
    if (isAlwaysFreshUser) {
      window.localStorage.removeItem(`crestflow_onboarded_${user.uid}`);
      window.sessionStorage.setItem('cf_always_fresh_user', '1');
    } else {
      window.sessionStorage.removeItem('cf_always_fresh_user');
    }
  }, [user?.uid, isAlwaysFreshUser]);

  const { redirectPortfolioToPricing } = useWorkspaceRedirects({
    authLoading, user, rawPathname, currentRoute, isSpecialMode,
    isPaidSubscriber: access.isPaidSubscriber, isAccessLoading: access.isLoading, navigate,
  });

  if (isLocalDevHost && cleanDevPath === '/dev-onboarding') {
    return <Suspense fallback={<ViewLoadingFallback />}><DevOnboardingSandbox onExit={() => navigate('/signup')} /></Suspense>;
  }
  if (isLocalDevHost && cleanDevPath === '/dev-dashboard') {
    return <Suspense fallback={<ViewLoadingFallback />}><DevDashboardSandbox onOpenOnboarding={() => navigate('/dev-onboarding')} onExit={() => navigate('/signup')} /></Suspense>;
  }

  const isSpecialRender =
    (isSpecialMode === 'public_invoice' && Boolean(params.invoiceId)) ||
    isSpecialMode === 'feedback' ||
    (isSpecialMode === 'freelancer_profile' && Boolean(params.freelancerId || params.username)) ||
    currentRoute === 'feature_tile' ||
    currentRoute === 'not_found';

  if (isSpecialRender) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <SpecialRouteView
          currentRoute={currentRoute}
          isSpecialMode={isSpecialMode}
          params={params}
          onNavigate={(r) => navigate(r)}
          fallback={<ViewLoadingFallback />}
        />
      </Suspense>
    );
  }

  if (isPublicSupportingRoute(currentRoute)) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PublicPageView currentRoute={currentRoute} user={user} onNavigate={(r) => navigate(r)} />
      </Suspense>
    );
  }

  const isPublicHomeVisit =
    !user && !hasAuthSessionCookie() && !isBrowserAdminHost() && currentRoute !== 'admin' && (rawPathname === '/' || rawPathname === '' || isSpecialMode === 'promo');

  // Flicker-free initialization for signed-in users without blocking public homepage or legal pages
  if ((authLoading && !isPublicHomeVisit) || ssoChecking || (user && (profilesLoading || access.isLoading))) {
    return <WorkspaceShellSkeleton />;
  }

  if (!user) {
    const forceAuthScreen = Boolean(
      isSpecialMode === 'auth' ||
      currentRoute === 'admin' ||
      resolveUnauthenticatedRedirect(rawPathname, currentRoute, isSpecialMode),
    );
    return (
      <SignInScreen
        user={user}
        isAdminRoute={currentRoute === 'admin'}
        isSigningIn={isSigningIn}
        onLogin={handleLogin}
        onEmailSignUp={handleEmailSignUp}
        onEmailSignIn={handleEmailSignIn}
        onSupportingNavigate={(r: AppRoute | string) => navigate(r)}
        initialMode={forceAuthScreen ? 'auth' : 'promo'}
        initialAuthTab={resolveAuthCardModeFromPath(rawPathname, 'signin')}
      />
    );
  }

  const isSupportingRoute = isPublicSupportingRoute(currentRoute);

  const hasCompletedProfile = isAlwaysFreshUser
    ? isOnboardingCompleted
    : Boolean(
        isOnboardingCompleted || localStorage.getItem(`crestflow_onboarded_${user.uid}`) || (profile?.upiId && profile?.name),
      );

  const authView = resolveAuthenticatedView({
    isBlocked,
    route: currentRoute,
    accessState: access.state,
    canWrite: access.canWrite,
    justStartedTrial: access.justStartedTrial,
    hasCompletedProfile,
  });

  if (authView === 'blocked') {
    return <Suspense fallback={<ViewLoadingFallback />}><BlockedUserScreen user={user} onLogout={handleLogout} /></Suspense>;
  }

  if (authView === 'admin') {
    return <Suspense fallback={<ViewLoadingFallback />}><AdminGateView user={user} fallback={<ViewLoadingFallback />} onNavigate={(r) => navigate(r)} /></Suspense>;
  }

  if (authView === 'paywall' || currentRoute === 'pricing') {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <AccessPaywallGate user={user} profile={profile} reason={params.reason} onNavigate={(r) => navigate(r)} onLogout={handleLogout} />
      </Suspense>
    );
  }

  if (isTestingOnboarding || authView === 'onboarding') {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <OnboardingGateView
          key={`onboard-${onboardingRunCount}`} user={user} profile={profile} fallback={<ViewLoadingFallback />}
          isTestPreview={isTestingOnboarding} onRestartPreview={startOnboardingTest} onExitPreview={() => setIsTestingOnboarding(false)}
          onSaveProfile={handleSaveProfile} onLogout={handleLogout} onNavigate={(r) => navigate(r)}
          onComplete={(nextRoute) => {
            if (!isAlwaysFreshUser) {
              localStorage.setItem(`crestflow_onboarded_${user.uid}`, 'true');
            }
            setIsOnboardingCompleted(true);
            setIsTestingOnboarding(false);
            access.clearJustStartedTrial();
            if (nextRoute) navigate(nextRoute);
          }}
        />
      </Suspense>
    );
  }

  const openUpgrade = () =>
    access.openUpgradeSheet({
      action: 'upgrade',
      benefit: 'Choose a CrestFlow Pro plan for uninterrupted client & UPI invoice management.',
    });

  const handleTabSelect = (tab: Tab, query?: string) => {
    if ((tab === 'portfolio' || tab === 'onboarding') && !access.isPaidSubscriber) {
      redirectPortfolioToPricing();
      return;
    }
    setSelectedClientIdFromSearch(null);
    if (query !== undefined) setGlobalSearchQuery(query);
    navigate(tab === 'invoice' ? 'invoices' : (tab as AppRoute));
  };

  const sidebarTab = currentRoute === 'invoices' ? 'invoice' : currentRoute === 'onboarding' ? 'portfolio' : currentRoute;
  const activeNavTab = isSupportingRoute ? ('' as any) : sidebarTab;

  return (
    <Suspense fallback={<WorkspaceShellSkeleton />}>
      <WorkspaceShell
        user={user}
        activeNavTab={activeNavTab}
        currentRoute={currentRoute}
        profile={profile}
        privateSettings={privateSettings}
        subscriptionState={subscriptionState}
        globalSearchQuery={globalSearchQuery}
        setGlobalSearchQuery={setGlobalSearchQuery}
        selectedClientId={selectedClientIdFromSearch || params.id || null}
        setSelectedClientIdFromSearch={setSelectedClientIdFromSearch}
        isSidebarCollapsed={isSidebarCollapsed}
        toggleSidebar={toggleSidebar}
        expandSidebar={expandSidebar}
        handleTabSelect={handleTabSelect}
        navigate={navigate}
        handleLogout={handleLogout}
        handleSaveProfile={handleSaveProfile}
        openUpgrade={openUpgrade}
        redirectPortfolioToPricing={redirectPortfolioToPricing}
        isAnniversaryModalOpen={isAnniversaryModalOpen}
        openAnniversaryModal={openAnniversaryModal}
        closeAnniversaryModal={closeAnniversaryModal}
        journey={journey}
        onStartOnboardingTest={startOnboardingTest}
      />
    </Suspense>
  );
}

export default function App() {
  const { user, loading, isSigningIn, isBlocked, handleLogin, handleEmailSignUp, handleEmailSignIn, handleLogout } = useAuthSession();
  return (
    <AccessProvider user={user} authLoading={loading}>
      <AppWorkspace
        user={user} authLoading={loading} isSigningIn={isSigningIn} isBlocked={isBlocked}
        handleLogin={handleLogin} handleEmailSignUp={handleEmailSignUp} handleEmailSignIn={handleEmailSignIn} handleLogout={handleLogout}
      />
      <Suspense fallback={null}>
        <UpgradeSheet />
      </Suspense>
    </AccessProvider>
  );
}
