import { Suspense, useRef } from 'react';
import { User } from 'firebase/auth';
import Sidebar from '../Sidebar';
import GlobalHeader from '../GlobalHeader';
import { SidebarSwipeReveal } from './SidebarSwipeReveal';
import { MembershipBanner } from '../subscription/MembershipBanner';
import { AppRouterView } from './AppRouterView';
import { PwaInstallPrompt } from '../pwa/PwaInstallPrompt';
import { OnboardingChatHost } from '../chat/OnboardingChatHost';
import { useGsapScrollSmoother } from '../../hooks/useGsapScrollSmoother';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { AppRoute } from '../../lib/router';
import { SubscriptionState } from '../../hooks/useSubscription';
import { UserProfile } from '../../types';
import type { Tab } from '../../App';

const AnniversaryModal = lazyWithRetry(() => import('../AnniversaryModal'));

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
  const wrapperRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useGsapScrollSmoother(wrapperRef, contentRef, { smooth: 0.55, resetKey: currentRoute });

  return (
    <div className="flex flex-col min-h-[100dvh] w-full bg-bg-app text-text-primary overflow-x-clip font-sans relative">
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

      <main
        id="smooth-wrapper"
        ref={wrapperRef}
        data-scroll-root="true"
        className="flex-1 w-full min-h-[100dvh] bg-bg-app overflow-x-clip relative"
      >
        <div
          id="smooth-content"
          ref={contentRef}
          className="flex flex-col min-h-[100dvh] w-full bg-bg-app"
        >
          <GlobalHeader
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
          />
        </div>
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
    </div>
  );
}
