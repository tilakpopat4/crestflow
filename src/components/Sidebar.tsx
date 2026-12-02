import React from 'react';
import { LayoutDashboard, Users, FileText, ClipboardList, MessageSquare, UserPlus, ChevronLeft, Globe } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Tab } from '../App';
import { User } from 'firebase/auth';
import Logo from './Logo';
import { UserProfile } from '../types';
import { SubscriptionState } from '../hooks/useSubscription';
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
  isCollapsed = false,
  onCollapse,
}: SidebarProps) {
  const shouldReduceMotion = useReducedMotion();
  const accessState = subscriptionState;
  const isUpgradedPro = Boolean(accessState?.isPaidActive || accessState?.isLifetime);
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
    { id: 'onboarding', label: 'Requests', icon: UserPlus },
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
          "hidden md:block border-b border-border-default mb-2 transition-all duration-150",
          isIconOnly ? "p-3" : "p-6"
        )}
      >
        <div
          className={clsx(
            "flex items-center transition-all duration-150",
            isIconOnly ? "justify-center mb-0" : "justify-between gap-2 mb-3"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Logo className="w-8 h-8 rounded-lg shrink-0" />
            <AnimatePresence initial={false}>
              {!isIconOnly && (
                <motion.span
                  key="brand-name"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, width: 0 }}
                  transition={{ duration: 0.15 }}
                  className="text-xl font-bold tracking-tight text-text-primary whitespace-nowrap"
                >
                  {isUpgradedPro ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span>CrestFlow</span>
                      <span className="px-2 py-0.5 text-xs font-semibold tracking-wider uppercase rounded-full bg-pill-active-bg text-pill-active-fg shrink-0">
                        PRO
                      </span>
                    </span>
                  ) : (
                    'CrestFlow'
                  )}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          {!isIconOnly && onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              className="p-1.5 rounded-lg text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent shrink-0"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft size={16} strokeWidth={1.5} />
            </button>
          )}
        </div>
        <AnimatePresence initial={false}>
          {!isIconOnly && (
            <motion.p
              key="brand-desc"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.15 }}
              className="text-xs text-text-secondary overflow-hidden whitespace-nowrap"
            >
              Freelancing Client Manager
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div
        className={clsx(
          "flex flex-row md:flex-col justify-around md:justify-start flex-1 py-1 md:py-0 md:space-y-1 overflow-x-hidden overflow-y-hidden md:overflow-y-auto transition-all duration-200",
          isIconOnly ? "px-0.5 md:px-2" : "px-0.5 md:px-4"
        )}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              title={isIconOnly ? item.label : undefined}
              className={clsx(
                "group relative flex items-center justify-center px-2 md:px-3 py-2 md:py-2.5 rounded-lg text-xs md:text-sm flex-1 md:flex-initial md:w-full md:max-w-none flex-shrink md:flex-shrink-0 min-w-0 min-h-[44px] md:min-h-[40px] border-0 select-none cursor-pointer transition-colors duration-150",
                isIconOnly ? "md:justify-center" : "md:justify-start md:space-x-3",
                isActive
                  ? "bg-pill-active-bg text-pill-active-fg font-semibold"
                  : "bg-transparent text-pill-inactive-fg font-medium hover:text-pill-hover-fg hover:bg-pill-hover-bg"
              )}
            >
              <span
                className={clsx(
                  "relative z-10 flex items-center justify-center w-full",
                  isIconOnly ? "md:justify-center" : "md:justify-start md:space-x-3"
                )}
              >
                <Icon
                  size={20}
                  strokeWidth={1.5}
                  className={clsx(
                    isActive ? "text-pill-active-fg" : "text-pill-inactive-fg group-hover:text-pill-hover-fg",
                    "shrink-0 md:w-[18px] md:h-[18px]"
                  )}
                />
                {!isIconOnly && (
                  <span
                    className={clsx(
                      "hidden md:inline-block truncate leading-tight overflow-hidden whitespace-nowrap",
                      isActive ? "font-semibold text-pill-active-fg" : "text-pill-inactive-fg group-hover:text-pill-hover-fg"
                    )}
                  >
                    {item.label}
                  </span>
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
