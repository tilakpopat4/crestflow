import React, { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { X } from 'lucide-react';
import { db } from '../../firebase';
import { AdminUserUnified } from '../../hooks/useAdminUsersAndHistory';
import { AdminAuditLogEntry, AdminTaskItem } from '../../lib/adminExecutionService';
import { handleFirestoreError, OperationType } from '../../lib/firestoreError';
import AdminQuickUserBar from './AdminQuickUserBar';
import AdminBatchWhitelistCard from './AdminBatchWhitelistCard';
import AdminOpsQueueAndAudit from './AdminOpsQueueAndAudit';
import AdminUserHistoryModal from './AdminUserHistoryModal';

interface AdminQuickExecuteProps {
  users: AdminUserUnified[];
  onRefresh: () => void;
}

interface NoticeState {
  message: string;
  tone: 'success' | 'error';
}

/**
 * Streamlined Admin Execution Hub combining instant user commands,
 * atomic batch VIP whitelisting, persistent admin task queue, and live audit logs.
 */
export default function AdminQuickExecute({ users, onRefresh }: AdminQuickExecuteProps) {
  const [whitelistedEmails, setWhitelistedEmails] = useState<Set<string>>(() => new Set());
  const [blockedUids, setBlockedUids] = useState<Set<string>>(() => new Set());
  const [tasks, setTasks] = useState<AdminTaskItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);
  const [loadingStreams, setLoadingStreams] = useState(true);
  const [inspectedUser, setInspectedUser] = useState<AdminUserUnified | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const handleNotify = (message: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ message, tone });
  };

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const wlQuery = query(collection(db, 'subscription_whitelist'), limit(200));
    const blockedQuery = query(collection(db, 'blocked_users'), limit(200));
    const tasksQuery = query(
      collection(db, 'admin_tasks'),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const logsQuery = query(
      collection(db, 'admin_audit_logs'),
      orderBy('createdAt', 'desc'),
      limit(50),
    );

    const unsubWl = onSnapshot(
      wlQuery,
      (snap) => {
        const next = new Set<string>();
        snap.forEach((d) => {
          const email = String(d.data()?.email || d.id || '').trim().toLowerCase();
          if (email) next.add(email);
        });
        setWhitelistedEmails(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'subscription_whitelist');
        } catch (wrapped) {
          console.warn('Whitelist stream error:', wrapped);
        }
      },
    );

    const unsubBlocked = onSnapshot(
      blockedQuery,
      (snap) => {
        const next = new Set<string>();
        snap.forEach((d) => next.add(d.id));
        setBlockedUids(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'blocked_users');
        } catch (wrapped) {
          console.warn('Blocked users stream error:', wrapped);
        }
      },
    );

    const unsubTasks = onSnapshot(
      tasksQuery,
      (snap) => {
        const rows: AdminTaskItem[] = [];
        snap.forEach((d) => rows.push({ id: d.id, ...(d.data() as Omit<AdminTaskItem, 'id'>) }));
        setTasks(rows);
        setLoadingStreams(false);
      },
      (err) => {
        setLoadingStreams(false);
        try {
          handleFirestoreError(err, OperationType.LIST, 'admin_tasks');
        } catch (wrapped) {
          console.warn('Admin tasks stream error:', wrapped);
        }
      },
    );

    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const rows: AdminAuditLogEntry[] = [];
        snap.forEach((d) =>
          rows.push({ id: d.id, ...(d.data() as Omit<AdminAuditLogEntry, 'id'>) }),
        );
        setAuditLogs(rows);
        setLoadingStreams(false);
      },
      (err) => {
        setLoadingStreams(false);
        try {
          handleFirestoreError(err, OperationType.LIST, 'admin_audit_logs');
        } catch (wrapped) {
          console.warn('Admin audit logs stream error:', wrapped);
        }
      },
    );

    return () => {
      unsubWl();
      unsubBlocked();
      unsubTasks();
      unsubLogs();
    };
  }, []);

  return (
    <div className="space-y-4">
      {notice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
            notice.tone === 'error'
              ? 'bg-bg-surface border-input-border-error text-accent-critical'
              : 'bg-bg-surface border-border-default text-text-primary'
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <AdminQuickUserBar
        users={users}
        whitelistedEmails={whitelistedEmails}
        blockedUids={blockedUids}
        onRefresh={onRefresh}
        onInspectUser={setInspectedUser}
        onNotify={handleNotify}
      />

      <AdminBatchWhitelistCard onSuccess={onRefresh} onNotify={handleNotify} />

      <AdminOpsQueueAndAudit
        tasks={tasks}
        auditLogs={auditLogs}
        loading={loadingStreams}
        onNotify={handleNotify}
      />

      <AdminUserHistoryModal
        user={inspectedUser}
        isOpen={Boolean(inspectedUser)}
        onClose={() => setInspectedUser(null)}
      />
    </div>
  );
}
