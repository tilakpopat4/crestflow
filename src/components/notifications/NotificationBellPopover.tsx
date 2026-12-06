import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Bell, X, Send, Mail, Copy, Check } from 'lucide-react';
import { User } from 'firebase/auth';
import { Client, Invoice, WorkItem } from '../../types';
import { getPaymentStatusInfo, calculateClientFinancials, generateWhatsAppReminder, generateEmailReminder } from '../../lib/paymentUtils';
import { useAccess } from '../../hooks/useAccess';
import { buildTrialEndingCycleKey, formatTrialExpiryLabel, isTrialEndingWithinOneDay } from '../../lib/trialReminder';
import TrialEndingNotificationItem from './TrialEndingNotificationItem';

export interface NotificationBellPopoverProps {
  user: User | null;
  clients: Client[];
  invoices: Invoice[];
  workItems: WorkItem[];
  onNavigateToClients?: () => void;
  onNavigateToPricing?: () => void;
}

interface ActivePaymentNotification {
  client: Client;
  cycleKey: string;
  statusInfo: ReturnType<typeof getPaymentStatusInfo>;
  financials: ReturnType<typeof calculateClientFinancials>;
}

export default function NotificationBellPopover({
  user,
  clients,
  invoices,
  workItems,
  onNavigateToClients,
  onNavigateToPricing,
}: NotificationBellPopoverProps) {
  const access = useAccess();
  const [isOpen, setIsOpen] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`crestflow_dismissed_notifs_${user?.uid || 'guest'}`);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch { return new Set(); }
  });

  const [seenKeys, setSeenKeys] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`crestflow_seen_notifs_${user?.uid || 'guest'}`);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch { return new Set(); }
  });

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [mobileTop, setMobileTop] = useState<number>(64);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync state if user changes
  useEffect(() => {
    try {
      const dismissedRaw = localStorage.getItem(`crestflow_dismissed_notifs_${user?.uid || 'guest'}`);
      setDismissedKeys(dismissedRaw ? new Set(JSON.parse(dismissedRaw)) : new Set());
      const seenRaw = localStorage.getItem(`crestflow_seen_notifs_${user?.uid || 'guest'}`);
      setSeenKeys(seenRaw ? new Set(JSON.parse(seenRaw)) : new Set());
    } catch { /* ignore */ }
  }, [user?.uid]);

  // Position popover cleanly on mobile below header
  useEffect(() => {
    if (isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setMobileTop(Math.round(rect.bottom + 8));
    }
  }, [isOpen]);

  // Close on outside click or escape
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsOpen(false); };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Compute active payment notifications for current cycle
  const activeNotifications: ActivePaymentNotification[] = useMemo(() => {
    const list: ActivePaymentNotification[] = [];

    clients.forEach((client) => {
      if (client.isClosed) return;

      const statusInfo = getPaymentStatusInfo(client, invoices, workItems);
      const isDueOrOverdue = statusInfo.code === 'DUE_TODAY' ||
        statusInfo.code === 'OVERDUE' ||
        statusInfo.code === 'OVERDUE_2_DAYS' ||
        statusInfo.daysRemaining <= 0 ||
        statusInfo.isNotificationRequired;

      if (!isDueOrOverdue) return;

      const cycleKey = `due_${client.id}_${statusInfo.nextDueDate}`;
      if (dismissedKeys.has(cycleKey)) return;

      list.push({
        client,
        cycleKey,
        statusInfo,
        financials: calculateClientFinancials(client.id, invoices, workItems)
      });
    });

    return list;
  }, [clients, invoices, workItems, dismissedKeys]);

  const trialEndingCycleKey = useMemo(() => {
    if (!isTrialEndingWithinOneDay(access.state, access.validUntil)) return null;
    const key = buildTrialEndingCycleKey(user?.uid, access.validUntil);
    return dismissedKeys.has(key) ? null : key;
  }, [access.state, access.validUntil, user?.uid, dismissedKeys]);

  const totalNotificationCount = activeNotifications.length + (trialEndingCycleKey ? 1 : 0);

  // Unread badge: count items that haven't been opened yet
  const hasUnread = useMemo(() => {
    const trialUnread = Boolean(trialEndingCycleKey && !seenKeys.has(trialEndingCycleKey));
    return trialUnread || activeNotifications.some((n) => !seenKeys.has(n.cycleKey));
  }, [activeNotifications, seenKeys, trialEndingCycleKey]);

  // When dropdown opens, mark all visible notifications as seen
  const handleToggle = () => {
    const nextState = !isOpen;
    setIsOpen(nextState);

    if (nextState && totalNotificationCount > 0) {
      const updatedSeen = new Set(seenKeys);
      if (trialEndingCycleKey) updatedSeen.add(trialEndingCycleKey);
      activeNotifications.forEach((n) => updatedSeen.add(n.cycleKey));
      setSeenKeys(updatedSeen);
      try {
        localStorage.setItem(`crestflow_seen_notifs_${user?.uid || 'guest'}`, JSON.stringify(Array.from(updatedSeen)));
      } catch { /* ignore */ }
    }
  };

  const saveDismissed = (updated: Set<string>) => {
    setDismissedKeys(updated);
    try {
      localStorage.setItem(`crestflow_dismissed_notifs_${user?.uid || 'guest'}`, JSON.stringify(Array.from(updated)));
    } catch { /* ignore */ }
  };

  const handleDismiss = (cycleKey: string) => {
    saveDismissed(new Set(dismissedKeys).add(cycleKey));
  };

  const handleClearAll = () => {
    const updated = new Set(dismissedKeys);
    if (trialEndingCycleKey) updated.add(trialEndingCycleKey);
    activeNotifications.forEach((n) => updated.add(n.cycleKey));
    saveDismissed(updated);
  };

  const handleCopyEmail = (cycleKey: string, subject: string, body: string) => {
    navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopiedKey(cycleKey);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="relative shrink-0" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        className={`p-2 rounded-lg transition-colors duration-150 cursor-pointer relative border-0 ${isOpen
          ? 'bg-pill-active-bg text-pill-active-fg'
          : 'bg-transparent text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg'
          }`}
        title="Payment Notifications"
        aria-label="Payment Notifications"
      >
        <Bell size={18} strokeWidth={1.5} />
        {hasUnread && (
          <span
            className="w-2 h-2 rounded-full bg-btn-critical-bg-critical absolute top-1.5 right-1.5"
            aria-label="Unread notifications"
          />
        )}
      </button>

      {isOpen && (
        <div
          style={{ top: typeof window !== 'undefined' && window.innerWidth < 640 ? `${mobileTop}px` : undefined }}
          className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 sm:top-full mt-0 sm:mt-2 w-auto sm:w-96 max-w-sm sm:max-w-none mx-auto sm:mx-0 bg-bg-surface-raised border border-border-default rounded-lg p-4 z-50 text-text-primary"
        >
          <div className="flex items-center justify-between pb-3 border-b border-border-default">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-text-primary">Notifications</span>
              {totalNotificationCount > 0 && (
                <span className="text-xs text-text-secondary">({totalNotificationCount})</span>
              )}
            </div>
            {totalNotificationCount > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs text-text-secondary hover:text-text-primary transition-colors duration-150 cursor-pointer border-0 bg-transparent"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border-default">
            {trialEndingCycleKey && (
              <TrialEndingNotificationItem
                badgeLabel={formatTrialExpiryLabel(access.validUntil)}
                validUntil={access.validUntil}
                onViewPlans={() => {
                  setIsOpen(false);
                  if (onNavigateToPricing) onNavigateToPricing();
                  else access.openUpgradeSheet({ action: 'upgrade' });
                }}
                onDismiss={() => handleDismiss(trialEndingCycleKey)}
              />
            )}
            {totalNotificationCount === 0 ? (
              <div className="py-6 text-center text-text-secondary">
                <p className="text-xs font-medium text-text-secondary">No new notifications</p>
                <p className="text-xs text-text-secondary mt-1">Trial alerts and payment reminders will appear here.</p>
              </div>
            ) : (
              activeNotifications.map(({ client, cycleKey, statusInfo, financials }) => {
                const emailData = generateEmailReminder(client, statusInfo);
                const isOverdue = statusInfo.code === 'OVERDUE' || statusInfo.code === 'OVERDUE_2_DAYS';
                const isEmailEnabled = client.emailRemindersEnabled !== false;

                return (
                  <div key={cycleKey} className="py-3 first:pt-3 last:pb-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setIsOpen(false);
                              if (onNavigateToClients) onNavigateToClients();
                            }}
                            className="font-semibold text-xs text-text-primary hover:underline text-left truncate cursor-pointer border-0 bg-transparent p-0"
                            title="View in Clients directory"
                          >
                            {client.name}
                          </button>
                          <span className={isOverdue || statusInfo.code === 'DUE_TODAY'
                            ? 'px-2 py-0.5 rounded-full bg-badge-overdue-bg text-badge-overdue-fg text-[15px] font-bold'
                            : 'text-xs font-medium text-text-secondary'}>
                            {statusInfo.label}
                          </span>
                        </div>

                        <div className="text-xs text-text-secondary flex items-center gap-2 mt-0.5 tabular-figures">
                          <span>Due: <strong className="text-text-primary">{new Date(statusInfo.nextDueDate).toLocaleDateString('en-IN')}</strong></span>
                          {financials.totalPendingAmount > 0 && (
                            <span>Pending: <strong className="text-text-primary">₹{financials.totalPendingAmount.toLocaleString('en-IN')}</strong></span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDismiss(cycleKey)}
                        className="p-1 text-pill-inactive-fg hover:text-pill-hover-fg rounded-md transition-colors duration-150 cursor-pointer shrink-0 border-0 bg-transparent"
                        title="Dismiss notification"
                        aria-label="Dismiss notification"
                      >
                        <X size={14} strokeWidth={1.5} />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 pt-0.5">
                      <a
                        href={generateWhatsAppReminder(client, statusInfo)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-[11px] py-[5px] bg-bg-surface hover:bg-btn-secondary-hover border-0 text-btn-secondary-fg rounded-lg text-xs font-medium no-underline transition-colors duration-150"
                        title="Send WhatsApp Reminder"
                      >
                        <Send size={12} strokeWidth={1.5} /> WhatsApp
                      </a>
                      {isEmailEnabled && (
                        <a
                          href={emailData.mailtoLink}
                          className="p-[7px] bg-bg-surface hover:bg-btn-secondary-hover border-0 text-btn-secondary-fg rounded-lg text-xs no-underline transition-colors duration-150"
                          title="Draft Email Reminder"
                        >
                          <Mail size={12} strokeWidth={1.5} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyEmail(cycleKey, emailData.subject, emailData.body)}
                        className="p-[7px] bg-bg-surface hover:bg-btn-secondary-hover border-0 text-btn-secondary-fg rounded-lg text-xs transition-colors duration-150 cursor-pointer"
                        title="Copy Email Template"
                      >
                        {copiedKey === cycleKey ? <Check size={12} strokeWidth={1.5} /> : <Copy size={12} strokeWidth={1.5} />}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

