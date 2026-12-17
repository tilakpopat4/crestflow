import React, { useState, useEffect } from 'react';
import { db, auth } from '../../firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { Search, RefreshCw, Users, AlertCircle, CheckCircle2 } from 'lucide-react';
import UserSubscriptionRow, { ProfileRowData } from './UserSubscriptionRow';
import AdminUserHistoryModal from './AdminUserHistoryModal';
import AdminSyncAuthModal from './AdminSyncAuthModal';
import { AdminUserUnified } from '../../hooks/useAdminUsersAndHistory';
import {
  executeAdminEntitlementGrant,
  executeAdminEntitlementRevoke,
  executeToggleBlockUser,
} from '../../lib/adminExecutionService';
import { safeReadJson } from '../../lib/safeJson';

interface BlockedItem {
  id: string;
  blockedAt: number;
}

interface AdminUserSubscriptionsProps {
  users: AdminUserUnified[];
  loading: boolean;
  onRefresh: () => void;
}

/**
 * Registered Freelancers and Subscriptions console.
 * Backed by unified multi-collection aggregator (profiles, subscriptions, invoices, clients).
 * Adheres strictly to GEMINI.md: text status with 6px dot, no colored pills, 120ms transitions.
 */
export default function AdminUserSubscriptions({
  users,
  loading,
  onRefresh,
}: AdminUserSubscriptionsProps) {
  const [blockedList, setBlockedList] = useState<BlockedItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [selectedUserForHistory, setSelectedUserForHistory] = useState<AdminUserUnified | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  useEffect(() => {
    // Listen to blocked users from Firestore
    const unsubBlocked = onSnapshot(
      collection(db, 'blocked_users'),
      (snapshot) => {
        const items: BlockedItem[] = [];
        snapshot.forEach((d) => items.push({ id: d.id, ...d.data() } as BlockedItem));
        setBlockedList(items);
      },
      (err) => console.warn('Error fetching blocked users:', err)
    );

    return () => unsubBlocked();
  }, []);

  const isUserBlocked = (userId: string) => blockedList.some((u) => u.id === userId);

  const handleGrantDays = async (
    userId: string,
    userName: string,
    grantLifetime: boolean = false,
    grantTrial: boolean = false,
  ) => {
    setActionLoading(userId);
    setActionNotice(null);
    try {
      if (!auth.currentUser) throw new Error('You must be signed in as admin');
      const token = await auth.currentUser.getIdToken();
      let apiSucceeded = false;
      try {
        const res = await fetch('/api/admin/grant-subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(
            grantLifetime
              ? { userId, lifetime: true, plan: 'lifetime' }
              : grantTrial
                ? { userId, days: 7, plan: 'trial' }
                : { userId, days: 30 },
          ),
        });
        const data = await safeReadJson<{ error?: string; plan?: string }>(res);
        if (res.ok && data && (!grantLifetime || data.plan === 'lifetime')) apiSucceeded = true;
      } catch {
        // Fallback to direct Firestore entitlement write
      }
      if (!apiSucceeded) {
        await executeAdminEntitlementGrant(
          userId,
          userName || userId,
          grantLifetime,
          grantLifetime ? 'lifetime' : grantTrial ? 'trial' : 'monthly',
        );
      }
      setActionNotice({
        tone: 'success',
        text: grantLifetime
          ? `Granted Lifetime Pro access to ${userName || userId}.`
          : grantTrial
            ? `Granted 7-day trial to ${userName || userId}.`
            : `Granted 30 days of Pro access to ${userName || userId}.`,
      });
      onRefresh();
    } catch (err: any) {
      setActionNotice({ tone: 'error', text: `Error granting subscription: ${err?.message || err}` });
    } finally {
      setActionLoading(null);
    }
  };

  const handleRevoke = async (userId: string, userName: string) => {
    setActionLoading(userId);
    setActionNotice(null);
    try {
      if (!auth.currentUser) throw new Error('You must be signed in as admin');
      const token = await auth.currentUser.getIdToken();
      let apiSucceeded = false;
      try {
        const res = await fetch('/api/admin/revoke-subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ userId }),
        });
        const data = await safeReadJson<{ error?: string }>(res);
        if (res.ok && data) apiSucceeded = true;
      } catch {
        // Fallback to direct Firestore entitlement write
      }
      if (!apiSucceeded) {
        await executeAdminEntitlementRevoke(userId, userName || userId);
      }
      setActionNotice({ tone: 'success', text: `Revoked subscription access for ${userName || userId}.` });
      onRefresh();
    } catch (err: any) {
      setActionNotice({ tone: 'error', text: `Error revoking access: ${err?.message || err}` });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleFreshUser = async (userId: string, userName: string, enabled: boolean) => {
    setActionLoading(userId);
    setActionNotice(null);
    try {
      if (!auth.currentUser) throw new Error('You must be signed in as admin');
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/admin/set-fresh-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId, enabled }),
      });
      const data = await safeReadJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data?.error || 'Failed to update Always-Fresh test mode');
      setActionNotice({
        tone: 'success',
        text: enabled
          ? `Enabled Always-Fresh test mode for ${userName || userId}. Every reload/login will restart onboarding.`
          : `Disabled Always-Fresh test mode for ${userName || userId}.`,
      });
      onRefresh();
    } catch (err: any) {
      setActionNotice({ tone: 'error', text: `Error updating fresh user mode: ${err?.message || err}` });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleBlock = async (userId: string, currentlyBlocked: boolean) => {
    setActionLoading(userId);
    setActionNotice(null);
    try {
      const targetUser = users.find((u) => u.id === userId);
      await executeToggleBlockUser(userId, targetUser?.email || userId, !currentlyBlocked);
      setActionNotice({
        tone: 'success',
        text: currentlyBlocked
          ? `Unblocked ${targetUser?.email || userId}.`
          : `Blocked ${targetUser?.email || userId}.`,
      });
      onRefresh();
    } catch (err: any) {
      setActionNotice({ tone: 'error', text: `Error updating block status: ${err?.message || err}` });
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = users.filter((p) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.email && p.email.toLowerCase().includes(q)) ||
      (p.professional_title && p.professional_title.toLowerCase().includes(q)) ||
      (p.upi_id && p.upi_id.toLowerCase().includes(q)) ||
      (p.phone && p.phone.includes(q)) ||
      (p.id && p.id.toLowerCase().includes(q))
    );
  });

  return (
    <>
      <div className="bg-bg-surface border border-border-default rounded-xl overflow-hidden">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-default">
          <div>
            <h2 className="text-lg font-bold text-text-primary">
              Registered Freelancers & Subscriptions ({users.length})
            </h2>
            <p className="text-sm text-text-secondary mt-0.5">
              Comprehensive list of all current and historical users aggregated from profiles, subscriptions, and activities.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setIsSyncModalOpen(true)}
              className="px-3 py-2 bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary rounded-lg text-xs font-semibold transition-colors duration-120 border-0 cursor-pointer inline-flex items-center gap-1.5 shrink-0"
              title="Sync accounts from Firebase Authentication"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Sync Auth Users</span>
            </button>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, email, phone, UID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-bg-surface border border-border-default rounded-lg pl-9 pr-3.5 py-2 text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-error transition-colors duration-120"
              />
            </div>
            <button
              onClick={onRefresh}
              className="p-2 text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-surface transition-colors duration-120 border-0 cursor-pointer"
              title="Refresh list"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {actionNotice && (
          <div
            role={actionNotice.tone === 'error' ? 'alert' : 'status'}
            className={`px-5 py-3 border-b border-border-default bg-bg-surface-raised text-xs font-medium flex items-center justify-between gap-2 ${
              actionNotice.tone === 'error' ? 'text-[#F0607A]' : 'text-text-primary'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {actionNotice.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 text-[#F0607A] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#2DD4A0] shrink-0" />
              )}
              <span>{actionNotice.text}</span>
            </span>
            <button type="button" onClick={() => setActionNotice(null)} className="text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer text-xs font-semibold">Dismiss</button>
          </div>
        )}

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-text-secondary text-sm">
              Loading all historical and current users...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-text-secondary text-sm">
              No accounts matching search criteria.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-bg-surface text-text-secondary text-xs uppercase tracking-wider font-semibold border-b border-border-default">
                  <th className="p-4">Freelancer</th>
                  <th className="p-4">Contact / UPI</th>
                  <th className="p-4">Activity History</th>
                  <th className="p-4">Plan Status</th>
                  <th className="p-4">Access Expiry</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {filtered.map((p) => (
                  <UserSubscriptionRow
                    key={p.id}
                    profile={p}
                    isBlocked={isUserBlocked(p.id)}
                    isProcessing={actionLoading === p.id}
                    onGrantDays={handleGrantDays}
                    onRevoke={handleRevoke}
                    onToggleFreshUser={handleToggleFreshUser}
                    onToggleBlock={handleToggleBlock}
                    onViewHistory={(row) => {
                      const full = users.find((u) => u.id === row.id) || null;
                      setSelectedUserForHistory(full);
                    }}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Inspection Modal */}
      <AdminUserHistoryModal
        user={selectedUserForHistory}
        isOpen={Boolean(selectedUserForHistory)}
        onClose={() => setSelectedUserForHistory(null)}
      />

      {/* Sync Firebase Auth Accounts Modal */}
      <AdminSyncAuthModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        onSynced={() => {
          onRefresh();
        }}
      />
    </>
  );
}
