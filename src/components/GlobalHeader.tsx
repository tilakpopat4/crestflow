import React from 'react';
import { Search, X, LogOut, PanelLeft } from 'lucide-react';
import { User } from 'firebase/auth';
import { useFirestore } from '../hooks/useFirestore';
import { Client, WorkItem, Invoice, UserProfile } from '../types';
import { Tab } from '../App';
import Logo, { BrandWordmark, BrandProLogo } from './Logo';
import { calculateWorkJourney } from '../lib/anniversary';
import { SubscriptionState } from '../hooks/useSubscription';
import { useAccess } from '../hooks/useAccess';
import { SAMPLE_CLIENTS, SAMPLE_INVOICES, SAMPLE_WORK_ITEMS } from '../data/sampleWorkspaceData';
import { useGlobalHeaderSearch } from '../hooks/useGlobalHeaderSearch';
import NotificationBellPopover from './notifications/NotificationBellPopover';
import GlobalSearchDropdown from './header/GlobalSearchDropdown';
import JourneyStatusPopover from './header/JourneyStatusPopover';
import { useTrialEndingNotifier } from '../hooks/useTrialEndingNotifier';
import { resolveUserAvatarUrl } from '../shared/avatarUtils';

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
  onNavigateToPricing?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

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
  onNavigateToPricing,
  isSidebarCollapsed = false,
  onToggleSidebar,
}: GlobalHeaderProps) {
  const journey = calculateWorkJourney(profile?.freelanceStartDate);
  const avatarUrl = resolveUserAvatarUrl(profile?.photoURL, user?.photoURL);
  const access = useAccess();
  useTrialEndingNotifier(user, access.state, access.validUntil);
  const isExploring = access.state === 'none';
  const liveUid = !isExploring ? user?.uid : undefined;

  const { data: fsClients } = useFirestore<Client>('clients', liveUid);
  const { data: fsWorkItems } = useFirestore<WorkItem>('workItems', liveUid);
  const { data: fsInvoices } = useFirestore<Invoice>('invoices', liveUid);

  const clients = isExploring ? SAMPLE_CLIENTS : fsClients;
  const workItems = isExploring ? SAMPLE_WORK_ITEMS : fsWorkItems;
  const invoices = isExploring ? SAMPLE_INVOICES : fsInvoices;

  const search = useGlobalHeaderSearch({
    clients,
    workItems,
    invoices,
    globalQuery,
    setActiveTab,
    onSearchSelect,
  });

  return (
    <header className="sticky top-0 z-30 bg-bg-app border-b border-border-default px-4 sm:px-8 lg:px-12 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 md:py-3 transition-colors duration-150">
      <div className="max-w-7xl mx-auto flex flex-wrap md:flex-nowrap items-center gap-x-2.5 gap-y-2.5 md:gap-3">
        <div className="flex items-center gap-2 md:hidden shrink-0">
          {access.state === 'active' || access.state === 'grace' || access.isLifetime ? (
            <BrandProLogo className="h-[24px]" />
          ) : (
            <>
              <Logo className="w-7 h-7" />
              <span className="inline-flex items-baseline gap-1.5">
                <BrandWordmark className="h-[18px]" />
                <span className="sr-only">CrestFlow</span>
              </span>
            </>
          )}
        </div>

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="hidden md:inline-flex items-center justify-center h-10 w-10 shrink-0 rounded-lg text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar"
          >
            <PanelLeft size={18} strokeWidth={1.5} />
          </button>
        )}

        <div ref={search.searchRef} className="relative w-full md:flex-1 md:max-w-xl md:mr-auto order-last md:order-none min-w-0">
          <div className="relative flex items-center">
            <Search size={16} strokeWidth={1.5} className="absolute left-3.5 text-text-secondary pointer-events-none shrink-0" />
            <input
              ref={search.inputRef}
              type="text"
              value={globalQuery}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                search.setIsOpen(true);
              }}
              onFocus={() => search.setIsOpen(true)}
              placeholder="Search clients, work items, video links, invoices..."
              className="w-full h-10 bg-bg-surface text-input-fg text-sm pl-10 pr-12 rounded-lg border border-input-border focus:bg-bg-app focus:border-input-border-focus focus:outline-none transition-colors duration-150 placeholder:text-input-placeholder"
            />
            <div className="absolute right-3 flex items-center gap-1.5">
              {globalQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setGlobalQuery('');
                    search.setIsOpen(false);
                  }}
                  className="p-1 hover:bg-pill-hover-bg rounded-full text-pill-inactive-fg hover:text-pill-hover-fg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
                  title="Clear search"
                  aria-label="Clear search"
                >
                  <X size={14} strokeWidth={1.5} />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 font-mono text-[10px] font-normal text-text-secondary bg-bg-app border border-border-default rounded pointer-events-none">
                  ⌘K
                </kbd>
              )}
            </div>
          </div>

          {search.isOpen && search.cleanQuery.length > 0 && (
            <GlobalSearchDropdown
              activeCategory={search.activeCategory}
              setActiveCategory={search.setActiveCategory}
              clients={clients}
              filteredClients={search.filteredClients}
              filteredWork={search.filteredWork}
              filteredInvoices={search.filteredInvoices}
              invoices={invoices}
              onSelectClient={search.handleSelectClient}
              onSelectWork={search.handleSelectWork}
              onSelectInvoice={search.handleSelectInvoice}
            />
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto md:pl-3">
          <NotificationBellPopover
            user={user}
            clients={clients}
            invoices={invoices}
            workItems={workItems}
            onNavigateToClients={() => setActiveTab('clients')}
            onNavigateToPricing={onNavigateToPricing}
          />

          <JourneyStatusPopover
            journey={journey}
            isOpen={search.showJourneyMenu}
            onToggle={() => search.setShowJourneyMenu((v) => !v)}
            onClose={() => search.setShowJourneyMenu(false)}
            onEditProfile={onEditProfile}
            onOpenAnniversaryModal={onOpenAnniversaryModal}
            menuRef={search.journeyMenuRef}
          />

          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            {onEditProfile && (
              <button
                type="button"
                onClick={onEditProfile}
                className="p-1 rounded-full hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
                title="Open Profile Settings"
                aria-label="Open Profile Settings"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Profile"
                    className="w-7 h-7 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                    decoding="async"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-avatar-bg text-avatar-fg flex items-center justify-center text-xs font-semibold">
                    {(profile?.name || user?.displayName)?.charAt(0) || 'U'}
                  </div>
                )}
              </button>
            )}

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 rounded-lg text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={16} strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
