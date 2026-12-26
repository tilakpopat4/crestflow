import React, { Suspense, useLayoutEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { User } from 'firebase/auth';
import { UserProfile, UserProfilePrivate } from '../../types';
import { SubscriptionState } from '../../hooks/useSubscription';
import { AppRoute } from '../../lib/router';
import ErrorBoundary from '../ErrorBoundary';
import { lazyWithRetry } from '../../lib/lazyWithRetry';

const DashboardTab = lazyWithRetry(() => import('../DashboardTab'));
const ClientsTab = lazyWithRetry(() => import('../ClientsTab'));
const InvoiceTab = lazyWithRetry(() => import('../InvoiceTab'));
const WorkLogTab: React.ComponentType<any> = lazyWithRetry(() => import('../WorkLogTab'), m => ({ default: m.WorkLogTab }));
const ReviewsTab = lazyWithRetry(() => import('../ReviewsTab'));
const PortfolioEditorPage = lazyWithRetry(() => import('../portfolio/PortfolioEditorPage'));
const AdminTab = lazyWithRetry(() => import('../AdminTab'));
const ProfilePage = lazyWithRetry(() => import('../ProfilePage'));
const PricingPage = lazyWithRetry(() => import('../subscription/PricingPage'));
const BillingPage = lazyWithRetry(() => import('../subscription/BillingPage'));
const PrivacyPolicyPage = lazyWithRetry(() => import('../PrivacyPolicyPage'));
const TermsOfServicePage = lazyWithRetry(() => import('../TermsOfServicePage'));
const ContactPage = lazyWithRetry(() => import('../ContactPage'));
const RefundPolicyPage = lazyWithRetry(() => import('../RefundPolicyPage'));
const CookiePolicyPage = lazyWithRetry(() => import('../CookiePolicyPage'));
const UtilsPage = lazyWithRetry(() => import('../UtilsPage'));
const NotFoundScreen = lazyWithRetry(() => import('../NotFoundScreen'));
import {
  DashboardSkeleton,
  ClientsSkeleton,
  InvoicesSkeleton,
  WorkLogSkeleton,
  ReviewsSkeleton,
  ProfileSkeleton,
  BillingSkeleton,
  PortfolioEditorSkeleton,
} from '../skeletons';

const getRouteSkeleton = (route: AppRoute) => {
  switch (route) {
    case 'clients':
      return <ClientsSkeleton />;
    case 'invoices':
      return <InvoicesSkeleton />;
    case 'work':
      return <WorkLogSkeleton />;
    case 'reviews':
      return <ReviewsSkeleton />;
    case 'portfolio':
    case 'onboarding':
      return <PortfolioEditorSkeleton />;
    case 'profile':
      return <ProfileSkeleton />;
    case 'billing':
    case 'pricing':
      return <BillingSkeleton />;
    case 'dashboard':
    default:
      return <DashboardSkeleton />;
  }
};

interface AppRouterViewProps {
  currentRoute: AppRoute;
  user: User;
  profile: UserProfile | null;
  privateSettings?: UserProfilePrivate | null;
  subscriptionState: SubscriptionState;
  globalSearchQuery: string;
  selectedClientId: string | null;
  onClearSelectedClient?: () => void;
  onNavigate: (route: AppRoute) => void;
  onSaveProfile: (profile: UserProfile) => Promise<void>;
  onOpenSubscriptionModal: () => void;
}

export const AppRouterView: React.FC<AppRouterViewProps> = ({
  currentRoute,
  user,
  profile,
  privateSettings,
  subscriptionState,
  globalSearchQuery,
  selectedClientId,
  onClearSelectedClient,
  onNavigate,
  onSaveProfile,
  onOpenSubscriptionModal
}) => {
  const shouldReduceMotion = useReducedMotion();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scroller = scrollContainerRef.current?.closest('[data-scroll-root="true"]') as HTMLElement | null;
    if (scroller) {
      scroller.scrollTop = 0;
    }
  }, [currentRoute]);

  return (
    <div
      ref={scrollContainerRef}
      className="flex-1 flex flex-col relative"
    >
      <div className="relative flex-1 flex flex-col bg-bg-app">
        <ErrorBoundary
          fallbackTitle="Unable to display this view"
          resetKey={`${currentRoute}-${user?.uid || 'guest'}`}
        >
          <Suspense fallback={getRouteSkeleton(currentRoute)}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentRoute}
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 7 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -5 }}
                transition={{ duration: shouldReduceMotion ? 0.01 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 w-full flex flex-col"
              >
                {currentRoute === 'privacy' && <PrivacyPolicyPage onNavigate={(r) => onNavigate(r)} />}
                {currentRoute === 'terms' && <TermsOfServicePage onNavigate={(r) => onNavigate(r)} />}
                {currentRoute === 'contact' && <ContactPage />}
                {currentRoute === 'refund' && <RefundPolicyPage onNavigate={(r) => onNavigate(r)} />}
                {currentRoute === 'cookies' && <CookiePolicyPage onNavigate={(r) => onNavigate(r)} />}

                {currentRoute === 'dashboard' && (
                  <DashboardTab
                    user={user}
                    profile={profile}
                    onNavigateToClients={() => onNavigate('clients')}
                    onNavigateToWork={() => onNavigate('work')}
                    onNavigateToInvoices={() => onNavigate('invoices')}
                    onEditProfile={() => onNavigate('profile')}
                    onNavigateToUtils={() => onNavigate('utils')}
                    onNavigateToReviews={() => onNavigate('reviews')}
                  />
                )}

                {currentRoute === 'clients' && (
                  <ClientsTab
                    user={user}
                    initialSearchQuery={globalSearchQuery}
                    initialSelectedClientId={selectedClientId}
                    onClearSelectedClient={onClearSelectedClient}
                    subscriptionState={subscriptionState}
                    onOpenSubscriptionModal={onOpenSubscriptionModal}
                  />
                )}

                {currentRoute === 'work' && (
                  <WorkLogTab
                    user={user}
                    initialSearchQuery={globalSearchQuery}
                    onNavigateToClients={() => onNavigate('clients')}
                  />
                )}

                {currentRoute === 'invoices' && (
                  <InvoiceTab
                    user={user}
                    profile={profile}
                    initialSearchQuery={globalSearchQuery}
                    onNavigateToClients={() => onNavigate('clients')}
                    onNavigateToProfile={() => onNavigate('profile')}
                    subscriptionState={subscriptionState}
                    onOpenSubscriptionModal={onOpenSubscriptionModal}
                  />
                )}

                {currentRoute === 'reviews' && <ReviewsTab user={user} profile={profile} />}

                {(currentRoute === 'portfolio' || currentRoute === 'onboarding') && (
                  <PortfolioEditorPage
                    user={user}
                    profile={profile}
                    initialSubTab={currentRoute === 'onboarding' ? 'requests' : 'portfolio'}
                    onNavigateToClients={() => onNavigate('clients')}
                  />
                )}

                {currentRoute === 'profile' && (
                  <ProfilePage
                    user={user}
                    profile={profile}
                    privateSettings={privateSettings}
                    onSave={onSaveProfile}
                    subscriptionState={subscriptionState}
                    onOpenSubscriptionModal={onOpenSubscriptionModal}
                    onNavigateToPricing={() => onNavigate('pricing')}
                    onNavigateToPortfolio={() => onNavigate('portfolio')}
                  />
                )}

                {currentRoute === 'pricing' && (
                  <div className="flex-1 flex flex-col justify-center px-4 sm:px-8 py-10 sm:py-14">
                    <PricingPage
                      user={user}
                      profile={profile}
                      onNavigate={(r) => onNavigate(r)}
                      onNavigateToDashboard={() => onNavigate('dashboard')}
                      onSubscriptionActivated={async () => {
                        await subscriptionState.refreshSubscription();
                      }}
                    />
                  </div>
                )}

                {currentRoute === 'billing' && (
                  <BillingPage
                    user={user}
                    subscriptionState={subscriptionState}
                    onNavigateToPricing={() => onNavigate('pricing')}
                    onNavigateToDashboard={() => onNavigate('dashboard')}
                  />
                )}

                {currentRoute === 'admin' && <AdminTab user={user} />}
                {currentRoute === 'utils' && (
                  <UtilsPage onBackToDashboard={() => onNavigate('dashboard')} />
                )}
                {currentRoute === 'not_found' && (
                  <NotFoundScreen onBack={() => onNavigate('dashboard')} />
                )}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  );
};
