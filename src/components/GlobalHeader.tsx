import React from 'react';
import { LogOut, PanelLeft } from 'lucide-react';
import { User } from 'firebase/auth';
import { useFirestore } from '../hooks/useFirestore';
import { Client, WorkItem, Invoice, UserProfile } from '../types';
import { Tab } from '../App';
import Logo from './Logo';
import { SubscriptionState } from '../hooks/useSubscription';
import NotificationBellPopover from './notifications/NotificationBellPopover';
import GlobalOmnisearch from './header/GlobalOmnisearch';
import CareerJourneyMenu from './header/CareerJourneyMenu';

interface GlobalHeaderProps {
  user: User | null;
  activeTab: Tab;
  setActiveTab: (tab: Tab, query?: string) => void;
  onSearchSelect?: (type: 'client' | 'work' | 'invoice', id: string, query?: string) => void;
  globalQuery: string;
  setGlobalQuery: (query: string) => void;
  profile?: UserProfile | null;
  onEditProfile?: () => void;
  onOpenAnniversaryModal?: () => void;
  onLogout?: () => void;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

/**
 * GlobalHeader renders the top navigation shell including logo, sidebar toggle,
 * omnisearch, notifications, career streak, and user profile actions.
 */
export default function GlobalHeader({
  user,
  setActiveTab,
  onSearchSelect,
  globalQuery,
  setGlobalQuery,
  profile,
  onEditProfile,
  onOpenAnniversaryModal,
  onLogout,
  subscriptionState,
  onOpenSubscriptionModal,
  isSidebarCollapsed = false,
  onToggleSidebar
}: GlobalHeaderProps) {
  const { data: clients } = useFirestore<Client>('clients', user?.uid);
  const { data: workItems } = useFirestore<WorkItem>('workItems', user?.uid);
  const { data: invoices } = useFirestore<Invoice>('invoices', user?.uid);

  const handleSelectClient = (client: Client) => {
    if (onSearchSelect) {
      onSearchSelect('client', client.id, globalQuery);
    } else {
      setActiveTab('clients', globalQuery);
    }
  };

  const handleSelectWork = (work: WorkItem) => {
    if (onSearchSelect) {
      onSearchSelect('work', work.id, globalQuery);
    } else {
      setActiveTab('work', globalQuery);
    }
  };

  const handleSelectInvoice = (inv: Invoice) => {
    if (onSearchSelect) {
      onSearchSelect('invoice', inv.id, globalQuery);
    } else {
      setActiveTab('invoice', globalQuery);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 py-2.5 md:px-8 md:py-3 transition-colors">
      <div className="max-w-7xl mx-auto flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-4">
        {/* Mobile Logo Branding */}
        <div className="flex items-center gap-2 md:hidden shrink-0">
          <Logo className="w-7 h-7" />
          <span className="font-extrabold text-slate-900 dark:text-white tracking-tight text-sm">
            {subscriptionState?.hasAccess && !subscriptionState?.isTrialing ? (
              <span className="inline-flex items-center gap-1.5">
                <span>CrestFlow</span>
                <span className="px-1.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase rounded bg-slate-100 dark:bg-[#282828] text-slate-700 dark:text-slate-200 shrink-0">
                  PRO
                </span>
              </span>
            ) : (
              'CrestFlow'
            )}
          </span>
        </div>

        {/* Desktop Sidebar Toggle Button */}
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="hidden md:flex items-center justify-center p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer border-none bg-transparent"
            title={isSidebarCollapsed ? 'Expand sidebar (or swipe right)' : 'Collapse sidebar (or swipe left)'}
            aria-label="Toggle sidebar"
          >
            <PanelLeft size={18} />
          </button>
        )}

        {/* Real-time Global Search Input */}
        <GlobalOmnisearch
          globalQuery={globalQuery}
          setGlobalQuery={setGlobalQuery}
          clients={clients}
          workItems={workItems}
          invoices={invoices}
          onSelectClient={handleSelectClient}
          onSelectWork={handleSelectWork}
          onSelectInvoice={handleSelectInvoice}
        />

        {/* Right Actions Bar (Notifications, Streak, Subscription, Mobile Profile) */}
        <div className="flex items-center gap-1 sm:gap-2 md:gap-3 shrink-0 ml-auto md:ml-0">
          <NotificationBellPopover
            user={user}
            clients={clients}
            invoices={invoices}
            workItems={workItems}
            onNavigateToClients={() => setActiveTab('clients')}
          />

          {/* Worked Days / Career Journey Widget */}
          <CareerJourneyMenu
            freelanceStartDate={profile?.freelanceStartDate}
            onEditProfile={onEditProfile}
            onOpenAnniversaryModal={onOpenAnniversaryModal}
          />

          {/* Subscription Status Indicator */}
          {subscriptionState && subscriptionState.isSubscriptionFeatureEnabled && onOpenSubscriptionModal && (
            <button
              type="button"
              onClick={onOpenSubscriptionModal}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors duration-120 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer border-none bg-transparent shrink-0"
              title={
                subscriptionState.isTrialing
                  ? `7-Day Free Trial active (${subscriptionState.daysRemaining} ${subscriptionState.daysRemaining === 1 ? 'day' : 'days'} remaining). Click to upgrade to Pro.`
                  : subscriptionState.isPaidActive
                  ? `CrestFlow Pro Active (${subscriptionState.daysRemaining} days remaining)`
                  : 'Subscription required (₹79/month). Click to activate.'
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  subscriptionState.isTrialing
                    ? 'bg-slate-300'
                    : subscriptionState.isPaidActive
                    ? 'bg-slate-300'
                    : 'bg-red-500'
                }`}
              />
              <span
                className={
                  subscriptionState.isTrialing
                    ? 'text-slate-200 font-medium text-[13px] whitespace-nowrap'
                    : subscriptionState.isPaidActive
                    ? 'text-slate-200 font-medium text-[13px] whitespace-nowrap'
                    : 'text-red-400 font-medium text-[13px] whitespace-nowrap'
                }
              >
                {subscriptionState.isTrialing
                  ? `Trial • ${subscriptionState.daysRemaining} ${subscriptionState.daysRemaining === 1 ? 'day' : 'days'} left`
                  : subscriptionState.isPaidActive
                  ? `Pro • ${subscriptionState.daysRemaining}d`
                  : 'Subscribe • ₹79/mo'}
              </span>
            </button>
          )}

          {/* Mobile Profile & Logout Controls */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            {onEditProfile && (
              <button
                type="button"
                onClick={onEditProfile}
                className="p-1 rounded-full hover:bg-[#282828] transition-colors cursor-pointer border-none bg-transparent"
                title="Open Profile Settings"
                aria-label="Open Profile Settings"
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt="Profile"
                    className="w-7 h-7 rounded-full object-cover border border-[#383838]"
                    referrerPolicy="no-referrer"
                    decoding="async"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#282828] border border-[#383838] text-white flex items-center justify-center text-xs font-semibold">
                    {(profile?.name || user?.displayName)?.charAt(0) || 'U'}
                  </div>
                )}
              </button>
            )}

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#282828] transition-colors cursor-pointer border-none bg-transparent"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
