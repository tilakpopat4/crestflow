import React, { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import { User } from 'firebase/auth';
import { useFirestore } from '../hooks/useFirestore';
import { Client, WorkItem, Invoice, UserProfile } from '../types';
import { Tab } from '../App';
import Logo, { BrandWordmark, BrandProLogo } from './Logo';
import { calculateWorkJourney } from '../lib/anniversary';
import { SubscriptionState } from '../hooks/useSubscription';
import { useAccess } from '../hooks/useAccess';
import { SAMPLE_CLIENTS, SAMPLE_INVOICES, SAMPLE_WORK_ITEMS } from '../data/sampleWorkspaceData';
import NotificationBellPopover from './notifications/NotificationBellPopover';
import JourneyStatusPopover from './header/JourneyStatusPopover';
import { useTrialEndingNotifier } from '../hooks/useTrialEndingNotifier';

interface GlobalHeaderProps {
  user: User | null;
  activeTab: Tab;
  setActiveTab: (tab: Tab, query?: string) => void;
  onSearchSelect?: (type: 'client' | 'work' | 'invoice', id: string, query?: string) => void;
  globalQuery?: string;
  setGlobalQuery?: (query: string) => void;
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
  profile,
  onEditProfile,
  onOpenAnniversaryModal,
  onLogout,
  onNavigateToPricing,
}: GlobalHeaderProps) {
  const journey = calculateWorkJourney(profile?.freelanceStartDate);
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

  const [showJourneyMenu, setShowJourneyMenu] = useState(false);
  const journeyMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowJourneyMenu(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (journeyMenuRef.current && !journeyMenuRef.current.contains(e.target as Node)) {
        setShowJourneyMenu(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-bg-app border-b border-border-default px-4 sm:px-8 lg:px-12 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 md:py-3 transition-colors duration-150">
      <div className="max-w-7xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 md:gap-3">
        <div className="flex items-center justify-start min-w-0">
          <JourneyStatusPopover
            journey={journey}
            isOpen={showJourneyMenu}
            onToggle={() => setShowJourneyMenu((v) => !v)}
            onClose={() => setShowJourneyMenu(false)}
            onEditProfile={onEditProfile}
            onOpenAnniversaryModal={onOpenAnniversaryModal}
            menuRef={journeyMenuRef}
            align="left"
          />
        </div>

        <div className="flex items-center justify-center gap-2 shrink-0 min-w-fit">
          {access.isPaidSubscriber || access.state === 'active' || access.state === 'grace' || access.isLifetime ? (
            <BrandProLogo className="h-[29px]" />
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

        <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex md:hidden p-1.5 rounded-lg text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut size={16} strokeWidth={1.5} />
            </button>
          )}

          <NotificationBellPopover
            user={user}
            clients={clients}
            invoices={invoices}
            workItems={workItems}
            onNavigateToClients={() => setActiveTab('clients')}
            onNavigateToPricing={onNavigateToPricing}
          />
        </div>
      </div>
    </header>
  );
}
