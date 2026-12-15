import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Tab } from '../../App';
import type { UserProfile } from '../../types';
import type { AppRoute } from '../../lib/router';
import { useSubscription } from '../../hooks/useSubscription';
import { WorkspaceShell } from '../layout/WorkspaceShell';

interface DevDashboardSandboxProps {
  onOpenOnboarding: () => void;
  onExit: () => void;
}

const MOCK_DEV_USER = {
  uid: 'dev-dashboard-sandbox',
  displayName: 'Aarav Mehta',
  email: 'aarav@localhost.dev',
  photoURL: null,
} as unknown as User;

const SAMPLE_PROFILE: UserProfile = {
  id: 'dev-dashboard-sandbox',
  userId: 'dev-dashboard-sandbox',
  name: 'Aarav Mehta',
  professionalTitle: 'Video & Motion Director',
  servicesDescription: 'Edits, reels & brand retainers',
  phone: '+91 98765 43210',
  upiId: 'aarav@okicici',
  email: 'aarav@localhost.dev',
  createdAt: 0,
};

const TAB_TO_ROUTE: Record<Tab, AppRoute> = {
  dashboard: 'dashboard',
  clients: 'clients',
  work: 'work',
  invoice: 'invoices',
  reviews: 'reviews',
  onboarding: 'onboarding',
  portfolio: 'portfolio',
  admin: 'admin',
  profile: 'profile',
};

/**
 * Localhost-only Dashboard sandbox rendering WorkspaceShell with sample data and the
 * Manual Layout Controller opened immediately for visual calibration without login.
 */
export default function DevDashboardSandbox({ onOpenOnboarding, onExit }: DevDashboardSandboxProps) {
  const [activeNavTab, setActiveNavTab] = useState<Tab>('dashboard');
  const [currentRoute, setCurrentRoute] = useState<AppRoute>('dashboard');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [isAnniversaryModalOpen, setIsAnniversaryModalOpen] = useState(false);
  const subscriptionState = useSubscription(MOCK_DEV_USER.uid, MOCK_DEV_USER.email || undefined);

  useEffect(() => {
    document.title = 'Dashboard Layout Preview | CrestFlow';
  }, []);

  const handleTabSelect = (tab: Tab, query?: string) => {
    setActiveNavTab(tab);
    setCurrentRoute(TAB_TO_ROUTE[tab] || 'dashboard');
    if (query !== undefined) setGlobalSearchQuery(query);
  };

  return (
    <WorkspaceShell
      user={MOCK_DEV_USER}
      activeNavTab={activeNavTab}
      currentRoute={currentRoute}
      profile={SAMPLE_PROFILE}
      subscriptionState={subscriptionState}
      globalSearchQuery={globalSearchQuery}
      setGlobalSearchQuery={setGlobalSearchQuery}
      selectedClientId={selectedClientId}
      setSelectedClientIdFromSearch={setSelectedClientId}
      isSidebarCollapsed={isSidebarCollapsed}
      toggleSidebar={() => setIsSidebarCollapsed((v) => !v)}
      expandSidebar={() => setIsSidebarCollapsed(false)}
      handleTabSelect={handleTabSelect}
      navigate={(route) => setCurrentRoute(route as AppRoute)}
      handleLogout={async () => onExit()}
      handleSaveProfile={async () => undefined}
      openUpgrade={onExit}
      redirectPortfolioToPricing={onExit}
      isAnniversaryModalOpen={isAnniversaryModalOpen}
      openAnniversaryModal={() => setIsAnniversaryModalOpen(true)}
      closeAnniversaryModal={() => setIsAnniversaryModalOpen(false)}
      journey={null}
      onStartOnboardingTest={onOpenOnboarding}
    />
  );
}
