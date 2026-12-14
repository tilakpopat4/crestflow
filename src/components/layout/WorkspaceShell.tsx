import { Suspense, useSyncExternalStore } from 'react';
import { User } from 'firebase/auth';
import Sidebar from '../Sidebar';
import GlobalHeader from '../GlobalHeader';
import { SidebarSwipeReveal } from './SidebarSwipeReveal';
import { MembershipBanner } from '../subscription/MembershipBanner';
import { AppRouterView } from './AppRouterView';
import { PwaInstallPrompt } from '../pwa/PwaInstallPrompt';
import { OnboardingChatHost } from '../chat/OnboardingChatHost';
import { DashboardLayoutTuner } from '../debug/DashboardLayoutTuner';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { AppRoute } from '../../lib/router';
import { useViewportScale } from '../../lib/viewportScale';
import { SubscriptionState } from '../../hooks/useSubscription';
import { UserProfile } from '../../types';
import type { Tab } from '../../App';

const AnniversaryModal = lazyWithRetry(() => import('../AnniversaryModal'));
const DESKTOP_LG_QUERY = '(min-width: 1024px)';
const subscribeLg = (cb: () => void) => {
  const mql = window.matchMedia(DESKTOP_LG_QUERY);
  mql.addEventListener('change', cb);
  return () => mql.removeEventListener('change', cb);
};
const getIsDesktopLg = () => (typeof window !== 'undefined' ? window.matchMedia(DESKTOP_LG_QUERY).matches : true);

interface WorkspaceShellProps {
  user: User;
  activeNavTab: Tab;
  currentRoute: AppRoute;
  profile: UserProfile | null;
  subscriptionState: SubscriptionState;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  selectedClientId: string | null;
  setSelectedClientIdFromSearch: (id: string | null) => void;
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  expandSidebar: () => void;
  handleTabSelect: (tab: Tab, query?: string) => void;
  navigate: (route: AppRoute | string, params?: Record<string, string>) => void;
  handleLogout: () => Promise<void>;
  handleSaveProfile: (next: Partial<UserProfile>) => Promise<void>;
  openUpgrade: () => void;
  redirectPortfolioToPricing: () => void;
  isAnniversaryModalOpen: boolean;
  openAnniversaryModal: () => void;
  closeAnniversaryModal: () => void;
  journey: any;
}

/**
 * Authenticated application shell rendered lazily after sign-in so unauthenticated
 * public landing visitors do not download workspace chrome before first paint.
 */
export function WorkspaceShell({
  user,
  activeNavTab,
  currentRoute,
  profile,
  subscriptionState,
  globalSearchQuery,
  setGlobalSearchQuery,
  selectedClientId,
  setSelectedClientIdFromSearch,
  isSidebarCollapsed,
  toggleSidebar,
  expandSidebar,
  handleTabSelect,
  navigate,
  handleLogout,
  handleSaveProfile,
  openUpgrade,
  redirectPortfolioToPricing,
  isAnniversaryModalOpen,
  openAnniversaryModal,
  closeAnniversaryModal,
  journey,
}: WorkspaceShellProps) {
  useViewportScale(true);
  const isDesktopLg = useSyncExternalStore(subscribeLg, getIsDesktopLg, () => true);
  const isDashboardInline = activeNavTab === 'dashboard' && isDesktopLg;

  const renderGlobalHeader = (mode: 'header' | 'dashboard-inline') => (
    <GlobalHeader
      mode={mode}
      user={user}
      activeTab={activeNavTab}
      setActiveTab={handleTabSelect}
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
      onNavigateToPricing={() => navigate('pricing')}
      isSidebarCollapsed={isSidebarCollapsed}
      onToggleSidebar={toggleSidebar}
    />
  );

  return (
    <div className="cf-workspace-scaled cf-dash-allo-inside flex flex-col h-[100dvh] max-h-[100dvh] w-full bg-bg-app text-text-primary overflow-hidden relative">
      <SidebarSwipeReveal isCollapsed={isSidebarCollapsed} onExpand={expandSidebar} />

      <Sidebar
        activeTab={activeNavTab}
        setActiveTab={handleTabSelect}
        user={user}
        onLogout={handleLogout}
        profile={profile}
        onEditProfile={() => navigate('profile')}
        subscriptionState={subscriptionState}
        onOpenSubscriptionModal={openUpgrade}
        onRedirectToPricing={redirectPortfolioToPricing}
        isCollapsed={isSidebarCollapsed}
        onCollapse={toggleSidebar}
      />

      <main data-scroll-root="true" className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto overflow-x-hidden relative bg-bg-app">
        {!isDashboardInline && renderGlobalHeader('header')}

        <MembershipBanner
          subscriptionState={subscriptionState}
          profile={profile}
          onOpenPricing={() => navigate('pricing')}
          onOpenBilling={() => navigate('billing')}
        />
        <AppRouterView
          currentRoute={currentRoute}
          user={user}
          profile={profile}
          subscriptionState={subscriptionState}
          globalSearchQuery={globalSearchQuery}
          selectedClientId={selectedClientId}
          onNavigate={(r) => navigate(r)}
          onSaveProfile={handleSaveProfile}
          onOpenSubscriptionModal={openUpgrade}
          dashboardTopBar={isDashboardInline ? renderGlobalHeader('dashboard-inline') : undefined}
        />
        <footer className="w-full max-w-[1440px] mx-auto px-4 md:px-8 pt-2 pb-20 text-center shrink-0 pointer-events-none select-none">
          <p className="text-[11px] tracking-[0.01em] text-text-primary opacity-50">
            &copy; {new Date().getFullYear()} CrestFlow. All rights reserved.
          </p>
        </footer>
      </main>
      {user && isAnniversaryModalOpen && (
        <Suspense fallback={null}>
          <AnniversaryModal
            isOpen={isAnniversaryModalOpen}
            onClose={closeAnniversaryModal}
            milestone={journey?.currentAnniversary || null}
            stats={journey}
            freelancerName={profile?.name || user.displayName || undefined}
          />
        </Suspense>
      )}
      <PwaInstallPrompt />
      <OnboardingChatHost user={user} />
      <DashboardLayoutTuner />
    </div>
  );
}
