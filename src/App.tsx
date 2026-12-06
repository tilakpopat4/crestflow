/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, Suspense } from 'react';
import { User } from 'firebase/auth';
import Sidebar from './components/Sidebar';
import GlobalHeader from './components/GlobalHeader';
import { useAuthSession } from './hooks/useAuthSession';
import { AccessProvider } from './context/AccessContext';
import { useAccess } from './hooks/useAccess';
import { useSubscription } from './hooks/useSubscription';
import { useUserProfile } from './hooks/useUserProfile';
import { useAppRouter } from './hooks/useAppRouter';
import { useSidebarCollapse } from './hooks/useSidebarCollapse';
import { useAnniversaryCheck } from './hooks/useAnniversaryCheck';
import { AppRoute } from './lib/router';
import { isPublicSupportingRoute, resolveAuthCardModeFromPath, resolveAuthenticatedRedirect, resolveAuthenticatedView, resolveUnauthenticatedRedirect } from './lib/authRedirect';
import { BlockedUserScreen } from './components/auth/BlockedUserScreen';
import { SignInScreen } from './components/auth/SignInScreen';
import { AccessPaywallGate, AdminGateView, OnboardingGateView } from './components/access/AccessPaywallGate';
import { AppRouterView } from './components/layout/AppRouterView';
import { SidebarSwipeReveal } from './components/layout/SidebarSwipeReveal';
import { MembershipBanner } from './components/subscription/MembershipBanner';
import { UpgradeSheet } from './components/access/UpgradeSheet';
import { PwaInstallPrompt } from './components/pwa/PwaInstallPrompt';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { WorkspaceShellSkeleton } from './components/skeletons';
import PublicPageView from './components/layout/PublicPageView';
import { SpecialRouteView } from './components/layout/SpecialRouteView';
import { updatePageMeta } from './lib/seoMeta';

const AnniversaryModal = lazyWithRetry(() => import('./components/AnniversaryModal'));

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
  const { currentRoute, params, isSpecialMode, navigate } = useAppRouter();
  const access = useAccess();
  const subscriptionState = useSubscription(user?.uid, user?.email || undefined);
  const { isCollapsed: isSidebarCollapsed, toggleSidebar, collapseSidebar, expandSidebar } = useSidebarCollapse();
  const { profile, profilesLoading, handleSaveProfile } = useUserProfile(user);
  const { journey, isAnniversaryModalOpen, openAnniversaryModal, closeAnniversaryModal } = useAnniversaryCheck(
    user,
    profile?.freelanceStartDate,
  );

  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [selectedClientIdFromSearch, setSelectedClientIdFromSearch] = useState<string | null>(null);
  const [isOnboardingCompleted, setIsOnboardingCompleted] = useState(false);

  const rawPathname = typeof window !== 'undefined' ? window.location.pathname : '/';

  useEffect(() => {
    updatePageMeta(currentRoute);
  }, [currentRoute]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const target = resolveUnauthenticatedRedirect(rawPathname, currentRoute, isSpecialMode);
      if (target) navigate(target, undefined, true);
      return;
    }
    const authTarget = resolveAuthenticatedRedirect(rawPathname, isSpecialMode);
    if (authTarget) navigate(authTarget, undefined, true);
  }, [authLoading, user, rawPathname, currentRoute, isSpecialMode, navigate]);

  const isSpecialRender =
    (isSpecialMode === 'public_invoice' && Boolean(params.invoiceId)) ||
    isSpecialMode === 'feedback' ||
    (isSpecialMode === 'freelancer_profile' && Boolean(params.freelancerId || params.username)) ||
    currentRoute === 'not_found';

  if (isSpecialRender) {
    return (
      <SpecialRouteView
        currentRoute={currentRoute}
        isSpecialMode={isSpecialMode}
        params={params}
        onNavigate={(r) => navigate(r)}
        fallback={<ViewLoadingFallback />}
      />
    );
  }

  // Flicker-free initialization: never render a paywall or partial screen while auth or access resolves
  if (authLoading || (user && (profilesLoading || access.isLoading))) {
    return <WorkspaceShellSkeleton />;
  }

  if (isPublicSupportingRoute(currentRoute)) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PublicPageView
          currentRoute={currentRoute}
          user={user}
          onNavigate={(r) => navigate(r)}
        />
      </Suspense>
    );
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
  const hasCompletedProfile = Boolean(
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
    return <BlockedUserScreen user={user} onLogout={handleLogout} />;
  }

  if (authView === 'admin') {
    return <AdminGateView user={user} fallback={<ViewLoadingFallback />} onNavigate={(r) => navigate(r)} />;
  }

  if (authView === 'paywall') {
    return (
      <AccessPaywallGate
        user={user}
        profile={profile}
        onNavigate={(r) => navigate(r)}
        onLogout={handleLogout}
      />
    );
  }

  if (authView === 'onboarding') {
    return (
      <OnboardingGateView
        user={user}
        profile={profile}
        fallback={<ViewLoadingFallback />}
        onSaveProfile={handleSaveProfile}
        onLogout={handleLogout}
        onNavigate={(r) => navigate(r)}
        onComplete={(nextRoute) => {
          localStorage.setItem(`crestflow_onboarded_${user.uid}`, 'true');
          setIsOnboardingCompleted(true);
          access.clearJustStartedTrial();
          if (nextRoute) navigate(nextRoute);
        }}
      />
    );
  }

  const openUpgrade = () =>
    access.openUpgradeSheet({
      action: 'upgrade',
      benefit: 'Choose a CrestFlow Pro plan for uninterrupted client & UPI invoice management.',
    });

  const sidebarTab =
    currentRoute === 'invoices'
      ? 'invoice'
      : currentRoute === 'onboarding'
      ? 'portfolio'
      : currentRoute;

  return (
    <div className="flex flex-col md:flex-row h-[100dvh] max-h-[100dvh] w-full bg-bg-app text-text-primary overflow-hidden font-sans relative">
      <SidebarSwipeReveal isCollapsed={isSidebarCollapsed} onExpand={expandSidebar} />

      <Sidebar
        activeTab={isSupportingRoute ? ('' as any) : sidebarTab}
        setActiveTab={(tab) => {
          if ((tab === 'portfolio' || tab === 'onboarding') && !access.isPaidSubscriber) {
            access.requirePaidPlan('portfolio_premium');
            return;
          }
          const target = tab === 'invoice' ? 'invoices' : (tab as AppRoute);
          navigate(target);
        }}
        user={user}
        onLogout={handleLogout}
        profile={profile}
        onEditProfile={() => navigate('profile')}
        subscriptionState={subscriptionState}
        onOpenSubscriptionModal={openUpgrade}
        isCollapsed={isSidebarCollapsed}
        onCollapse={collapseSidebar}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative pb-16 md:pb-0 bg-bg-app">
        <GlobalHeader
          user={user}
          activeTab={isSupportingRoute ? ('' as any) : sidebarTab}
          setActiveTab={(tab, query) => {
            if ((tab === 'portfolio' || tab === 'onboarding') && !access.isPaidSubscriber) {
              access.requirePaidPlan('portfolio_premium');
              return;
            }
            if (query !== undefined) setGlobalSearchQuery(query);
            const target = tab === 'invoice' ? 'invoices' : (tab as AppRoute);
            navigate(target);
          }}
          onSearchSelect={(type, id, query) => {
            if (query !== undefined) setGlobalSearchQuery(query);
            if (type === 'client') {
              setSelectedClientIdFromSearch(id);
              navigate('clients', { id });
            } else if (type === 'work') {
              navigate('work');
            } else if (type === 'invoice') {
              navigate('invoices');
            }
          }}
          globalQuery={globalSearchQuery}
          setGlobalQuery={setGlobalSearchQuery}
          profile={profile}
          onEditProfile={() => navigate('profile')}
          onOpenAnniversaryModal={openAnniversaryModal}
          onLogout={handleLogout}
          subscriptionState={subscriptionState}
          onOpenSubscriptionModal={openUpgrade}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={toggleSidebar}
        />

        <MembershipBanner subscriptionState={subscriptionState} profile={profile} onOpenPricing={openUpgrade} onOpenBilling={() => navigate('billing')} />
        <AppRouterView
          currentRoute={currentRoute} user={user} profile={profile} subscriptionState={subscriptionState}
          globalSearchQuery={globalSearchQuery} selectedClientId={selectedClientIdFromSearch || params.id || null}
          onNavigate={(r) => navigate(r)} onSaveProfile={handleSaveProfile} onOpenSubscriptionModal={openUpgrade}
        />
      </main>
      {user && isAnniversaryModalOpen && (
        <Suspense fallback={null}>
          <AnniversaryModal isOpen={isAnniversaryModalOpen} onClose={closeAnniversaryModal} milestone={journey?.currentAnniversary || null} stats={journey} freelancerName={profile?.name || user.displayName || undefined} />
        </Suspense>
      )}
      <PwaInstallPrompt />
    </div>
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
      <UpgradeSheet />
    </AccessProvider>
  );
}
