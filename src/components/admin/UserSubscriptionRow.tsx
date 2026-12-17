import React from 'react';
import { Plus, XCircle, Ban, CheckCircle, FileText } from 'lucide-react';

export interface ProfileRowData {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  upi_id?: string;
  professional_title?: string;
  subscription_status?: string;
  subscription_plan?: string;
  current_period_end?: string;
  created_at: string;
  always_fresh_user?: boolean;
  invoicesCount?: number;
  totalBilled?: number;
  clientsCount?: number;
  workItemsCount?: number;
}

interface UserSubscriptionRowProps {
  key?: React.Key;
  profile: ProfileRowData;
  isBlocked: boolean;
  isProcessing: boolean;
  onGrantDays: (userId: string, name: string, grantLifetime?: boolean, grantTrial?: boolean) => void;
  onRevoke: (userId: string, name: string) => void;
  onToggleFreshUser: (userId: string, name: string, enabled: boolean) => void;
  onToggleBlock: (userId: string, currentlyBlocked: boolean) => void;
  onViewHistory: (profile: ProfileRowData) => void;
}

/**
 * Single user row in the Admin Freelancers & Subscriptions list.
 * Adheres strictly to GEMINI.md: text status with 6px dot, no colored pills, 120ms transitions.
 */
export default function UserSubscriptionRow({
  profile,
  isBlocked,
  isProcessing,
  onGrantDays,
  onRevoke,
  onToggleFreshUser,
  onToggleBlock,
  onViewHistory,
}: UserSubscriptionRowProps) {
  const now = Date.now();
  const expiryDate = profile.current_period_end ? new Date(profile.current_period_end) : null;
  const isLifetime = profile.subscription_plan === 'lifetime' && profile.subscription_status === 'active';
  const isEntitledStatus = ['active', 'trialing', 'grace'].includes(profile.subscription_status || '');
  const isSubActive = isLifetime || (isEntitledStatus && (!expiryDate || expiryDate.getTime() > now));

  return (
    <tr className="hover:bg-bg-surface transition-colors duration-120">
      <td className="p-4">
        <div className="font-bold text-text-primary text-sm">
          {profile.name || 'Anonymous User'}
        </div>
        {profile.email && (
          <div className="text-xs text-text-secondary mt-0.5">
            {profile.email}
          </div>
        )}
        <div
          className="font-mono text-xs text-text-secondary mt-0.5 select-all"
          title="User UID"
        >
          {profile.id}
        </div>
        {profile.professional_title && (
          <div className="text-text-secondary text-xs mt-0.5">
            {profile.professional_title}
          </div>
        )}
      </td>
      <td className="p-4">
        {profile.phone && <div className="text-text-secondary text-sm font-medium">{profile.phone}</div>}
        {profile.upi_id && <div className="font-mono text-xs text-text-secondary mt-0.5">{profile.upi_id}</div>}
      </td>
      <td className="p-4">
        <div className="text-xs font-semibold text-text-primary">
          {profile.invoicesCount || 0} Invoices
        </div>
        <div className="text-[11px] text-text-secondary mt-0.5">
          ₹{(profile.totalBilled || 0).toLocaleString()} billed · {profile.clientsCount || 0} clients
        </div>
      </td>
      <td className="p-4">
        {isBlocked ? (
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-critical-critical">
            <span className="w-2 h-2 rounded-full bg-btn-critical-bg" />
            <span>Blocked</span>
          </div>
        ) : isLifetime ? (
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#FFC145]">
            <span className="w-2 h-2 rounded-full bg-[#FFC145]" />
            <span>Lifetime Pro</span>
          </div>
        ) : isSubActive ? (
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-text-primary">
            <span className="w-2 h-2 rounded-full bg-badge-paid-bg" />
            <span>{profile.subscription_status === 'trialing' ? 'Trial' : profile.subscription_status === 'grace' ? 'Grace' : 'Active Pro'}</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary">
            <span className="w-2 h-2 rounded-full admin-indicator-inactive" />
            <span>No Active Plan</span>
          </div>
        )}
      </td>
      <td className="p-4 text-text-secondary text-xs font-medium">
        {isLifetime ? 'Lifetime' : expiryDate ? expiryDate.toLocaleDateString() : '—'}
      </td>
      <td className="p-4 text-right">
        <div className="inline-flex items-center gap-1.5">
          <button
            onClick={() => onViewHistory(profile)}
            className="bg-bg-surface hover:bg-bg-surface-raised text-text-secondary font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors duration-120 inline-flex items-center gap-1 border-0 cursor-pointer"
            title="Inspect full user activity & history"
          >
            <FileText className="w-3.5 h-3.5 text-text-secondary" />
            <span>History</span>
          </button>

          <button
            onClick={() => onToggleFreshUser(profile.id, profile.name, !profile.always_fresh_user)}
            disabled={isProcessing}
            className={`font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors duration-120 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1 border cursor-pointer ${
              profile.always_fresh_user
                ? 'bg-[#FFC145]/15 border-[#FFC145] text-[#FFC145]'
                : 'bg-bg-surface-raised hover:bg-border-default text-text-secondary hover:text-text-primary border-border-default'
            }`}
            title="Always treat this user as a fresh user for repeatable onboarding testing"
          >
            <span>{profile.always_fresh_user ? 'Fresh: ON' : 'Make Fresh'}</span>
          </button>

          <button
            onClick={() => onGrantDays(profile.id, profile.name, false, true)}
            disabled={isProcessing}
            className="bg-bg-surface-raised hover:bg-border-default text-text-primary border border-border-default font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors duration-120 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1 cursor-pointer"
            title="Temporarily grant a 7-day trial (repeatable)"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+7d Trial</span>
          </button>

          <button
            onClick={() => onGrantDays(profile.id, profile.name, false)}
            disabled={isProcessing}
            className="bg-bg-surface-raised hover:bg-border-default text-text-primary border border-border-default font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors duration-120 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1 cursor-pointer"
            title="Add 30 days to user's entitlement"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+30d</span>
          </button>

          {!isLifetime && (
            <button
              onClick={() => onGrantDays(profile.id, profile.name, true)}
              disabled={isProcessing}
              className="bg-bg-surface-raised hover:bg-border-default text-text-primary border border-border-default font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors duration-120 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1 cursor-pointer"
              title="Grant Lifetime Pro access"
            >
              <span>Lifetime</span>
            </button>
          )}

          {isSubActive && (
            <button
              onClick={() => onRevoke(profile.id, profile.name)}
              disabled={isProcessing}
              className="bg-bg-surface hover:bg-bg-surface-raised text-text-secondary font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors duration-120 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1 border-0 cursor-pointer"
              title="Revoke subscription access"
            >
              <XCircle className="w-3.5 h-3.5 text-accent-critical-critical" />
              <span>Revoke</span>
            </button>
          )}

          <button
            onClick={() => onToggleBlock(profile.id, isBlocked)}
            disabled={isProcessing}
            className={`font-semibold text-xs px-2 py-1.5 rounded-lg transition-colors duration-120 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1 border-0 cursor-pointer ${
              isBlocked
                ? 'bg-bg-surface hover:bg-bg-surface-raised text-text-secondary'
                : 'text-text-secondary hover:text-accent-critical-critical hover:bg-bg-surface'
            }`}
            title={isBlocked ? 'Unblock user' : 'Block user'}
          >
            {isBlocked ? <CheckCircle className="w-3.5 h-3.5 text-accent-critical-critical" /> : <Ban className="w-3.5 h-3.5" />}
            <span>{isBlocked ? 'Unblock' : 'Block'}</span>
          </button>
        </div>
      </td>
    </tr>
  );
}
