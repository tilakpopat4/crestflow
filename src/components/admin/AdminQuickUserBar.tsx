import React, { useMemo, useState } from 'react';
import { Search, UserCheck, UserMinus, ShieldBan, ShieldCheck, Copy, Eye, Check } from 'lucide-react';
import { AdminUserUnified } from '../../hooks/useAdminUsersAndHistory';
import {
  executeAdminEntitlementGrant,
  executeAdminEntitlementRevoke,
  executeToggleBlockUser,
  executeToggleWhitelist,
} from '../../lib/adminExecutionService';

interface AdminQuickUserBarProps {
  users: AdminUserUnified[];
  whitelistedEmails: Set<string>;
  blockedUids: Set<string>;
  onRefresh: () => void;
  onInspectUser: (user: AdminUserUnified) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

/**
 * Instant User Command Bar for 1-click admin execution across freelancers
 * (VIP whitelist grant/revoke, block/unblock, UID copy, and full history inspection).
 */
export default function AdminQuickUserBar({
  users,
  whitelistedEmails,
  blockedUids,
  onRefresh,
  onInspectUser,
  onNotify,
}: AdminQuickUserBarProps) {
  const [queryText, setQueryText] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const matches = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = q
      ? users.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.id.toLowerCase().includes(q) ||
            (u.phone && u.phone.toLowerCase().includes(q)),
        )
      : users;
    return list.slice(0, 6);
  }, [users, queryText]);

  const handleToggleVip = async (user: AdminUserUnified, currentlyVip: boolean) => {
    if (!user.email) {
      onNotify('This user record does not have an email address to whitelist.', 'error');
      return;
    }
    const key = `vip:${user.id}`;
    setBusyKey(key);
    try {
      await executeToggleWhitelist(user.email, !currentlyVip);
      if (user.id && user.id !== 'unknown') {
        if (!currentlyVip) {
          await executeAdminEntitlementGrant(user.id, user.name || user.email, true);
        } else if (user.subscription_plan === 'lifetime') {
          await executeAdminEntitlementRevoke(user.id, user.name || user.email);
        }
      }
      onNotify(
        currentlyVip
          ? `Revoked VIP lifetime access for ${user.email}.`
          : `Granted VIP Lifetime Pro access to ${user.email}.`,
        'success',
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update VIP whitelist.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleBlock = async (user: AdminUserUnified, currentlyBlocked: boolean) => {
    const key = `block:${user.id}`;
    setBusyKey(key);
    try {
      await executeToggleBlockUser(user.id, user.email, !currentlyBlocked);
      onNotify(
        currentlyBlocked
          ? `Unblocked account ${user.email || user.id}.`
          : `Blocked account ${user.email || user.id}.`,
        'success',
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update block status.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      setTimeout(() => setCopiedUid((prev) => (prev === uid ? null : prev)), 1500);
    } catch {
      onNotify('Clipboard access is unavailable in this context.', 'error');
    }
  };

  return (
    <div className="bg-bg-surface border border-border-default rounded-xl overflow-hidden">
      <div className="p-5 border-b border-border-default flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-text-primary">Instant User Command</h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Find any freelancer and execute VIP access, block state, or history inspection in one click.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Filter by name, email, phone, UID..."
            className="w-full bg-bg-app border border-border-default rounded-lg pl-9 pr-3 py-2 text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-focus transition-colors duration-150"
          />
        </div>
      </div>

      <div className="divide-y divide-border-default">
        {matches.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            No matching freelancers found.
          </div>
        ) : (
          matches.map((user) => {
            const cleanEmail = user.email.trim().toLowerCase();
            const isVip = Boolean(cleanEmail && whitelistedEmails.has(cleanEmail));
            const isBlocked = blockedUids.has(user.id);
            const vipBusy = busyKey === `vip:${user.id}`;
            const blockBusy = busyKey === `block:${user.id}`;

            return (
              <div
                key={user.id}
                className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-bg-surface-raised transition-colors duration-150"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-text-primary truncate">
                      {user.name}
                    </span>
                    {isVip && (
                      <span className="text-[11px] font-semibold text-text-primary bg-bg-surface-raised border border-border-default rounded px-1.5 py-0.5">
                        VIP
                      </span>
                    )}
                    {isBlocked && (
                      <span className="text-[11px] font-semibold text-accent-critical bg-bg-surface-raised border border-border-default rounded px-1.5 py-0.5">
                        Blocked
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-text-secondary flex items-center gap-2 flex-wrap mt-0.5">
                    <span>{user.email || 'No email'}</span>
                    <span>•</span>
                    <span className="tabular-nums">
                      {user.invoicesCount} invoices · {user.clientsCount} clients
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleVip(user, isVip)}
                    disabled={vipBusy || !user.email}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      isVip
                        ? 'bg-bg-app border border-border-default text-text-primary hover:bg-bg-surface-raised'
                        : 'bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0'
                    }`}
                  >
                    {isVip ? <UserMinus className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    <span>{vipBusy ? 'Saving...' : isVip ? 'Revoke VIP' : 'Grant VIP'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleBlock(user, isBlocked)}
                    disabled={blockBusy}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-bg-app border border-border-default text-text-primary hover:bg-bg-surface-raised transition-colors duration-150 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isBlocked ? (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    ) : (
                      <ShieldBan className="w-3.5 h-3.5" />
                    )}
                    <span>{blockBusy ? 'Updating...' : isBlocked ? 'Unblock' : 'Block'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onInspectUser(user)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-bg-app border border-border-default text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised transition-colors duration-150 inline-flex items-center gap-1 cursor-pointer"
                    title="Inspect user activity history"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspect</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyUid(user.id)}
                    className="p-1.5 rounded-lg bg-bg-app border border-border-default text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised transition-colors duration-150 cursor-pointer"
                    title={`Copy UID: ${user.id}`}
                    aria-label={`Copy UID for ${user.name}`}
                  >
                    {copiedUid === user.id ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
