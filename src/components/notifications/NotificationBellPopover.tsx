import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, Check } from 'lucide-react';
import { User } from 'firebase/auth';
import { Client, Invoice, WorkItem } from '../../types';
import { useAccess } from '../../hooks/useAccess';
import { useNotificationBell } from '../../hooks/useNotificationBell';
import { formatTrialExpiryLabel } from '../../lib/trialReminder';
import TrialEndingNotificationItem from './TrialEndingNotificationItem';
import PaymentNotificationItem from './PaymentNotificationItem';

export interface NotificationBellPopoverProps {
  user: User | null;
  clients: Client[];
  invoices: Invoice[];
  workItems: WorkItem[];
  onNavigateToClients?: () => void;
  onNavigateToPricing?: () => void;
  align?: 'left' | 'right';
}

/**
 * Minimal Linear/Stripe-inspired notification inbox popover anchored to the
 * top-right bell control with smooth micro-scale open/close and row dismiss motion.
 */
export default function NotificationBellPopover({
  user, clients, invoices, workItems, onNavigateToClients, onNavigateToPricing, align = 'right',
}: NotificationBellPopoverProps) {
  const access = useAccess();
  const reducedMotion = Boolean(useReducedMotion());
  const [mobileTop, setMobileTop] = useState<number>(64);
  const containerRef = useRef<HTMLDivElement>(null);

  const {
    isOpen,
    setIsOpen,
    activeNotifications,
    trialEndingCycleKey,
    totalNotificationCount,
    hasUnread,
    copiedKey,
    handleToggle,
    handleDismiss,
    handleClearAll,
    handleCopyEmail,
  } = useNotificationBell({
    user,
    clients,
    invoices,
    workItems,
    accessState: access.state,
    validUntil: access.validUntil,
  });

  useEffect(() => {
    if (isOpen && containerRef.current) {
      setMobileTop(Math.round(containerRef.current.getBoundingClientRect().bottom + 8));
    }
  }, [isOpen]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [setIsOpen]);

  return (
    <div className="relative shrink-0" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        title="Notifications"
        aria-label="Notifications"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        style={{
          height: 'calc(var(--cf-tune-search-h, 44px) * var(--cf-ui-scale, 1))',
          width: 'calc(var(--cf-tune-search-h, 44px) * var(--cf-ui-scale, 1))',
        }}
        className={`cf-top-bubble relative flex items-center justify-center transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.04] active:scale-95 cursor-pointer ${
          isOpen ? 'text-text-primary' : 'text-pill-inactive-fg hover:text-text-primary'
        }`}
      >
        <Bell size={18} strokeWidth={1.6} />
        {hasUnread && (
          <span
            className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-btn-critical-bg ring-2 ring-bg-app"
            aria-label="Unread notifications"
          />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Notifications"
            style={{ top: typeof window !== 'undefined' && window.innerWidth < 640 ? `${mobileTop}px` : undefined }}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -6 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={
              reducedMotion
                ? { opacity: 0, transition: { duration: 0.01 } }
                : { opacity: 0, scale: 0.97, y: -4, transition: { duration: 0.13, ease: [0.4, 0, 1, 1] } }
            }
            transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed sm:absolute left-3 right-3 sm:top-full mt-0 sm:mt-2.5 w-auto sm:w-[380px] max-w-sm sm:max-w-none mx-auto sm:mx-0 overflow-hidden rounded-2xl border border-border-default bg-bg-app text-text-primary shadow-[0_16px_40px_-12px_rgba(17,17,17,0.14),0_2px_8px_-2px_rgba(17,17,17,0.06)] z-50 ${align === 'left' ? 'sm:left-0 sm:right-auto origin-top-left' : 'sm:left-auto sm:right-0 origin-top-right'}`}
          >
            <div className="flex items-center justify-between border-b border-border-default px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-semibold tracking-[-0.01em] text-text-primary">Notifications</span>
                {totalNotificationCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-xs text-border-default">/</span>
                    <span className="text-xs font-medium text-text-secondary tabular-figures">{totalNotificationCount}</span>
                  </>
                )}
              </div>

              {totalNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="border-0 bg-transparent p-0 text-xs font-medium text-text-secondary transition-colors duration-150 hover:text-text-primary cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto">
              <AnimatePresence initial={false} mode="popLayout">
                {trialEndingCycleKey && (
                  <TrialEndingNotificationItem
                    key={trialEndingCycleKey}
                    badgeLabel={formatTrialExpiryLabel(access.validUntil)}
                    validUntil={access.validUntil}
                    reducedMotion={reducedMotion}
                    onViewPlans={() => {
                      setIsOpen(false);
                      if (onNavigateToPricing) onNavigateToPricing();
                      else access.openUpgradeSheet({ action: 'upgrade' });
                    }}
                    onDismiss={() => handleDismiss(trialEndingCycleKey)}
                  />
                )}

                {activeNotifications.map(({ client, cycleKey, statusInfo, financials }) => (
                  <PaymentNotificationItem
                    key={cycleKey}
                    client={client}
                    cycleKey={cycleKey}
                    statusInfo={statusInfo}
                    financials={financials}
                    isCopied={copiedKey === cycleKey}
                    reducedMotion={reducedMotion}
                    onSelectClient={() => {
                      setIsOpen(false);
                      if (onNavigateToClients) onNavigateToClients();
                    }}
                    onDismiss={handleDismiss}
                    onCopyEmail={handleCopyEmail}
                  />
                ))}
              </AnimatePresence>

              {totalNotificationCount === 0 && (
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reducedMotion ? 0.01 : 0.16 }}
                  className="flex flex-col items-center justify-center px-6 py-10 text-center"
                >
                  <span
                    aria-hidden="true"
                    className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl border border-border-default bg-bg-surface text-text-secondary"
                  >
                    <Check size={16} strokeWidth={1.75} />
                  </span>
                  <p className="text-[13px] font-medium text-text-primary">You&apos;re all caught up</p>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    Payment reminders and trial alerts will appear here.
                  </p>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
