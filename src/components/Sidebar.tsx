import React from 'react';
import {
  LayoutDashboard,
  Users,
  FileText,
  ClipboardList,
  MessageSquare,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { Tab } from '../App';
import { UserProfile } from '../types';
import { SubscriptionState } from '../hooks/useSubscription';
import { useAccess } from '../hooks/useAccess';
import { BubbleDockNav, type BubbleDockNavItem } from './ui/bubble-dock-nav';
import { BubbleDockProfile } from './ui/bubble-dock-profile';

interface SidebarProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  user?: User;
  onLogout?: () => void;
  profile?: UserProfile | null;
  onEditProfile?: () => void;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
  onRedirectToPricing?: () => void;
  isCollapsed?: boolean;
  onCollapse?: () => void;
}

/**
 * Brandless, backgroundless centered floating G2-bubble workspace navigation dock
 * combining ObsidianUI hover springs, Corbel sliding pill physics, and landing colors.
 */
export default function Sidebar({
  activeTab,
  setActiveTab,
  user,
  onLogout,
  profile,
  onEditProfile,
  subscriptionState,
  onRedirectToPricing,
  isCollapsed = false,
  onCollapse,
}: SidebarProps) {
  const access = useAccess();
  const isUpgradedPro = Boolean(
    access.isPaidSubscriber || subscriptionState?.isPaidActive || subscriptionState?.isLifetime,
  );
  const isPortfolioLocked = !isUpgradedPro;

  const navItems: BubbleDockNavItem<Tab>[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'work', label: 'Work Log', icon: ClipboardList },
    { id: 'invoice', label: 'Invoices', icon: FileText },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
    {
      id: 'portfolio',
      label: 'Portfolio',
      icon: Globe,
      locked: isPortfolioLocked,
      badge: isPortfolioLocked ? 'PRO' : undefined,
    },
  ];

  const resolvedActive: Tab =
    activeTab === 'onboarding' ? 'portfolio' : activeTab;

  const handleSelect = (id: Tab) => {
    if (id === 'portfolio' && isPortfolioLocked) {
      if (onRedirectToPricing) {
        onRedirectToPricing();
      } else {
        access.requirePaidPlan('portfolio_premium');
      }
      return;
    }
    setActiveTab(id);
  };

  return (
    <BubbleDockNav
      items={navItems}
      activeId={resolvedActive}
      onSelect={handleSelect}
      isCollapsed={isCollapsed}
      onExpand={onCollapse}
      trailing={
        <>
          <BubbleDockProfile
            user={user}
            profile={profile}
            activeTab={activeTab}
            onEditProfile={onEditProfile}
            onLogout={onLogout}
          />
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Collapse sidebar"
              title="Minimize dock"
              className="hidden sm:inline-flex items-center justify-center h-9 w-9 shrink-0 cursor-pointer text-[var(--cf-dock-muted)] hover:text-[var(--cf-dock-ink)] cf-bubble-g2-float-item cf-bubble-g2-btn transition-transform duration-150 hover:scale-[1.04]"
            >
              <ChevronDown className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
            </button>
          )}
        </>
      }
    />
  );
}
