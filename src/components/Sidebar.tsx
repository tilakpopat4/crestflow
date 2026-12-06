import React from 'react';
import { LayoutDashboard, Users, FileText, ClipboardList, MessageSquare, ChevronLeft, Globe, Lock } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Tab } from '../App';
import { User } from 'firebase/auth';
import Logo, { BrandWordmark, BrandProLogo } from './Logo';
import { UserProfile } from '../types';
import { SubscriptionState } from '../hooks/useSubscription';
import { useAccess } from '../hooks/useAccess';
import { useSidebarResize } from '../hooks/useSidebarResize';
import { SidebarResizer } from './layout/SidebarResizer';
import { SidebarProfileFooter } from './layout/SidebarProfileFooter';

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

export default function Sidebar({
  activeTab,
  setActiveTab,
  user,
  onLogout,
  profile,
  onEditProfile,
  subscriptionState,
  onOpenSubscriptionModal,
  onRedirectToPricing,
  isCollapsed = false,
  onCollapse,
}: SidebarProps) {
  const shouldReduceMotion = useReducedMotion();
  const access = useAccess();
  const accessState = subscriptionState;
  const isUpgradedPro = Boolean(access.isPaidSubscriber || accessState?.isPaidActive || accessState?.isLifetime);
  const {
    width,
    isIconOnly,
    isResizing,
    startResizing,
    resetWidth,
    stepWidth,
    minWidth,
    maxWidth,
  } = useSidebarResize();
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'work', label: 'Work Log', icon: ClipboardList },
    { id: 'invoice', label: 'Invoices', icon: FileText },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
    { id: 'portfolio', label: 'Portfolio', icon: Globe },
  ] as const;

  return (
    <nav
      style={{ '--sidebar-width': `${width}px` } as React.CSSProperties}
      className={clsx(
        "fixed md:relative bottom-0 left-0 w-full bg-bg-surface text-text-primary flex md:flex-col md:h-full z-20 md:border-r border-border-default border-t md:border-t-0 pb-[max(env(safe-area-inset-bottom),4px)] md:pb-0",
        isResizing ? "transition-none" : "transition-all duration-150 ease-out",
        isCollapsed
          ? "md:w-0 md:-translate-x-full md:pointer-events-none md:border-r-0 overflow-hidden"
          : "md:w-[var(--sidebar-width,240px)] md:translate-x-0 md:flex-shrink-0"
      )}
    >
      <div
        className={clsx(
          "hidden md:block transition-all duration-150",
          isIconOnly ? "p-3 mb-2" : "px-3 pt-7 pb-6"
        )}
      >
        <div className="relative flex items-center justify-center transition-all duration-150">
          <div
            className={clsx(
              "flex items-center justify-center gap-2 min-w-0 text-text-primary",
              !isIconOnly && onCollapse && "pr-5"
            )}
          >
            {!isIconOnly && isUpgradedPro ? (
              <BrandProLogo className="h-[31px]" />
            ) : (
              <>
                <Logo className="w-9 h-7 shrink-0" />
                <AnimatePresence initial={false}>
                  {!isIconOnly && (
                    <motion.span
                      key="brand-name"
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, width: 0 }}
                      transition={{ duration: 0.15 }}
                      className="relative inline-flex items-center whitespace-nowrap"
                    >
                      <BrandWordmark className="h-[25px]" />
                      <span className="sr-only">CrestFlow</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
          {!isIconOnly && onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              className="absolute right-0 p-1 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-app/80 transition-colors duration-150 cursor-pointer border-0 bg-transparent shrink-0"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft size={16} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      <div
        className={clsx(
          "flex flex-row md:flex-col justify-around md:justify-start flex-1 py-1 md:py-0 md:space-y-1.5 overflow-x-hidden overflow-y-hidden md:overflow-y-auto transition-all duration-200",
          isIconOnly ? "px-0.5 md:px-2" : "px-0.5 md:px-5"
        )}
      >
        {!isIconOnly && (
          <span className="hidden md:block cf-editorial-label opacity-65 px-3 pb-1 select-none">
            Menu
          </span>
        )}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isPortfolioLocked = item.id === 'portfolio' && !isUpgradedPro;
          const isActive =
            (activeTab === item.id || (item.id === 'portfolio' && activeTab === 'onboarding')) &&
            !isPortfolioLocked;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (isPortfolioLocked) {
                  if (onRedirectToPricing) {
                    onRedirectToPricing();
                  } else {
                    access.requirePaidPlan('portfolio_premium');
                  }
                  return;
                }
                setActiveTab(item.id);
              }}
              title={
                isPortfolioLocked
                  ? 'Portfolio is restricted to paid Pro subscribers'
                  : isIconOnly
                  ? item.label
                  : undefined
              }
              aria-label={isPortfolioLocked ? 'Portfolio (Paid Pro subscription required)' : undefined}
              className={clsx(
                "group relative flex items-center justify-center px-2 md:px-3.5 py-2 md:py-2.5 rounded-[8px] text-xs md:text-[13.5px] flex-1 md:flex-initial md:w-full md:max-w-none flex-shrink md:flex-shrink-0 min-w-0 min-h-[44px] md:min-h-[40px] border-0 select-none cursor-pointer transition-all duration-150",
                isIconOnly ? "md:justify-center" : "md:justify-start md:space-x-3",
                isActive
                  ? "bg-bg-app text-text-primary font-medium cf-nav-active-3d"
                  : isPortfolioLocked
                  ? "bg-transparent text-text-secondary/75 font-normal hover:text-text-primary hover:bg-bg-app/60"
                  : "bg-transparent text-text-secondary font-normal hover:text-text-primary hover:bg-bg-app/60"
              )}
            >
              <span
                className={clsx(
                  "relative z-10 flex items-center justify-center w-full",
                  isIconOnly ? "md:justify-center" : "md:justify-start md:space-x-3"
                )}
              >
                <Icon
                  size={19}
                  strokeWidth={1.5}
                  className={clsx(
                    isActive ? "text-text-primary" : "text-text-secondary group-hover:text-text-primary",
                    "shrink-0 md:w-[17px] md:h-[17px]"
                  )}
                />
                {!isIconOnly && (
                  <span
                    className={clsx(
                      "hidden md:inline-block truncate leading-tight overflow-hidden whitespace-nowrap",
                      isActive ? "font-medium text-text-primary" : "text-text-secondary group-hover:text-text-primary"
                    )}
                  >
                    {item.label}
                  </span>
                )}
                {isPortfolioLocked && !isIconOnly && (
                  <span className="hidden md:inline-flex items-center gap-1 ml-auto px-1.5 py-0.5 rounded bg-btn-primary-bg text-btn-primary-fg text-[9px] font-semibold uppercase tracking-wider shrink-0">
                    <Lock size={9} strokeWidth={2} />
                    <span>PRO</span>
                  </span>
                )}
                {isPortfolioLocked && (
                  <Lock
                    size={10}
                    strokeWidth={2.2}
                    className={clsx(
                      "text-text-secondary shrink-0",
                      isIconOnly ? "absolute -top-0.5 -right-0.5" : "md:hidden absolute -top-0.5 right-1"
                    )}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <SidebarProfileFooter
        user={user}
        profile={profile}
        onEditProfile={onEditProfile}
        onLogout={onLogout}
        activeTab={activeTab}
        isIconOnly={isIconOnly}
        shouldReduceMotion={shouldReduceMotion}
      />

      {!isCollapsed && (
        <SidebarResizer
          isResizing={isResizing}
          onPointerDown={startResizing}
          onDoubleClick={resetWidth}
          currentWidth={width}
          minWidth={minWidth}
          maxWidth={maxWidth}
          onStepWidth={stepWidth}
          onResetWidth={resetWidth}
        />
      )}
    </nav>
  );
}
