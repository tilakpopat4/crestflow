import { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Client, Invoice, WorkItem } from '../types';
import { getPaymentStatusInfo, calculateClientFinancials } from '../lib/paymentUtils';
import { buildTrialEndingCycleKey, isTrialEndingWithinOneDay } from '../lib/trialReminder';
import {
  buildDailyPaymentKey,
  buildDailyTrialKey,
  loadRemoteDismissedNotifs,
  readStoredNotifSet,
  saveRemoteDismissedNotifs,
  writeStoredNotifSet,
} from '../lib/notificationStore';

export interface ActivePaymentNotification {
  client: Client;
  cycleKey: string;
  dailyKey: string;
  statusInfo: ReturnType<typeof getPaymentStatusInfo>;
  financials: ReturnType<typeof calculateClientFinancials>;
}

interface UseNotificationBellParams {
  user: User | null;
  clients: Client[];
  invoices: Invoice[];
  workItems: WorkItem[];
  accessState: string;
  validUntil: string | null;
}

export function useNotificationBell({
  user, clients, invoices, workItems, accessState, validUntil,
}: UseNotificationBellParams) {
  const uid = user?.uid || 'guest';
  const dismissedStorageKey = `crestflow_dismissed_notifs_${uid}`;
  const seenStorageKey = `crestflow_seen_notifs_${uid}`;

  const [isOpen, setIsOpen] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(() => readStoredNotifSet(dismissedStorageKey));
  const [seenKeys, setSeenKeys] = useState<Set<string>>(() => readStoredNotifSet(seenStorageKey));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    setDismissedKeys(readStoredNotifSet(dismissedStorageKey));
    setSeenKeys(readStoredNotifSet(seenStorageKey));
    let cancelled = false;
    void loadRemoteDismissedNotifs(uid).then((remote) => {
      if (cancelled || remote.size === 0) return;
      setDismissedKeys((prev) => {
        const merged = new Set([...prev, ...remote]);
        writeStoredNotifSet(dismissedStorageKey, merged);
        return merged;
      });
    });
    return () => { cancelled = true; };
  }, [uid, dismissedStorageKey, seenStorageKey]);

  const activeNotifications: ActivePaymentNotification[] = useMemo(() => {
    const list: ActivePaymentNotification[] = [];
    clients.forEach((client) => {
      if (client.isClosed || client.notificationsMuted) return;
      const statusInfo = getPaymentStatusInfo(client, invoices, workItems);
      const isDueOrOverdue =
        statusInfo.code === 'DUE_TODAY' ||
        statusInfo.code === 'OVERDUE' ||
        statusInfo.code === 'OVERDUE_2_DAYS' ||
        statusInfo.daysRemaining <= 0 ||
        statusInfo.isNotificationRequired;
      if (!isDueOrOverdue) return;

      const cycleKey = `due_${client.id}_${statusInfo.nextDueDate}`;
      const dailyKey = buildDailyPaymentKey(client.id);
      if (dismissedKeys.has(cycleKey) || dismissedKeys.has(dailyKey)) return;

      list.push({
        client,
        cycleKey,
        dailyKey,
        statusInfo,
        financials: calculateClientFinancials(client.id, invoices, workItems),
      });
    });
    return list;
  }, [clients, invoices, workItems, dismissedKeys]);

  const trialEndingCycleKey = useMemo(() => {
    if (!isTrialEndingWithinOneDay(accessState, validUntil)) return null;
    const key = buildTrialEndingCycleKey(user?.uid, validUntil);
    const dailyKey = buildDailyTrialKey(uid);
    return dismissedKeys.has(key) || dismissedKeys.has(dailyKey) ? null : key;
  }, [accessState, validUntil, user?.uid, uid, dismissedKeys]);

  const totalNotificationCount = activeNotifications.length + (trialEndingCycleKey ? 1 : 0);

  const hasUnread = useMemo(() => {
    const trialUnread = Boolean(trialEndingCycleKey && !seenKeys.has(trialEndingCycleKey));
    return trialUnread || activeNotifications.some((n) => !seenKeys.has(n.cycleKey));
  }, [activeNotifications, seenKeys, trialEndingCycleKey]);

  const persistDismissed = (keysToAdd: string[]) => {
    if (keysToAdd.length === 0) return;
    setDismissedKeys((prev) => {
      const updated = new Set(prev);
      keysToAdd.forEach((k) => updated.add(k));
      writeStoredNotifSet(dismissedStorageKey, updated);
      void saveRemoteDismissedNotifs(uid, updated);
      return updated;
    });
  };

  // Once the user opens & reads notifications and closes the bell, suppress them for today.
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const toSuppress: string[] = [];
      if (trialEndingCycleKey) toSuppress.push(trialEndingCycleKey, buildDailyTrialKey(uid));
      activeNotifications.forEach((n) => toSuppress.push(n.cycleKey, n.dailyKey));
      persistDismissed(toSuppress);
    }
  }, [isOpen]);

  const handleToggle = () => {
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState && totalNotificationCount > 0) {
      const updatedSeen = new Set(seenKeys);
      if (trialEndingCycleKey) updatedSeen.add(trialEndingCycleKey);
      activeNotifications.forEach((n) => updatedSeen.add(n.cycleKey));
      setSeenKeys(updatedSeen);
      writeStoredNotifSet(seenStorageKey, updatedSeen);
    }
  };

  const handleDismiss = (cycleKey: string) => {
    const keysToAdd = [cycleKey];
    if (trialEndingCycleKey && cycleKey === trialEndingCycleKey) {
      keysToAdd.push(buildDailyTrialKey(uid));
    }
    const matched = activeNotifications.find((n) => n.cycleKey === cycleKey);
    if (matched) keysToAdd.push(matched.dailyKey);
    persistDismissed(keysToAdd);
  };

  const handleClearAll = () => {
    const keysToAdd: string[] = [];
    if (trialEndingCycleKey) keysToAdd.push(trialEndingCycleKey, buildDailyTrialKey(uid));
    activeNotifications.forEach((n) => keysToAdd.push(n.cycleKey, n.dailyKey));
    persistDismissed(keysToAdd);
  };

  const handleCopyEmail = async (cycleKey: string, subject: string, body: string) => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopiedKey(cycleKey);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failure without showing false "Copied" feedback
    }
  };

  return {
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
  };
}
