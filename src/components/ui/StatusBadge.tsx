import React from 'react';
import { Check, Clock, AlertCircle, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StatusVariant =
  | 'Draft'
  | 'draft'
  | 'Uninvoiced'
  | 'Invoiced'
  | 'invoiced'
  | 'Pending'
  | 'pending'
  | 'Paid'
  | 'paid'
  | 'Overdue'
  | 'overdue'
  | 'Active'
  | 'active'
  | 'Closed'
  | 'closed'
  | 'Expired'
  | 'expired'
  | 'Grace'
  | 'grace'
  | string;

export interface StatusBadgeProps {
  status: StatusVariant;
  label?: string;
  showIndicator?: boolean;
  onClick?: () => void;
  title?: string;
  className?: string;
}

type BadgeStyle = {
  container: string;
  icon: 'check' | 'clock' | 'alert' | 'draft';
};

const STATUS_STYLE_MAP: Record<string, BadgeStyle> = {
  paid: { container: 'bg-badge-paid-bg text-badge-paid-fg text-[11px] font-semibold uppercase tracking-[0.04em]', icon: 'check' },
  active: { container: 'bg-badge-paid-bg text-badge-paid-fg text-[11px] font-semibold uppercase tracking-[0.04em]', icon: 'check' },
  approved: { container: 'bg-badge-paid-bg text-badge-paid-fg text-[11px] font-semibold uppercase tracking-[0.04em]', icon: 'check' },
  accepted: { container: 'bg-badge-paid-bg text-badge-paid-fg text-[11px] font-semibold uppercase tracking-[0.04em]', icon: 'check' },

  pending: { container: 'bg-badge-pending-bg text-badge-pending-fg border border-border-default text-[11px] font-medium uppercase tracking-[0.04em]', icon: 'clock' },
  invoiced: { container: 'bg-badge-pending-bg text-badge-pending-fg border border-border-default text-[11px] font-medium uppercase tracking-[0.04em]', icon: 'clock' },
  grace: { container: 'bg-badge-pending-bg text-badge-pending-fg border border-border-default text-[11px] font-medium uppercase tracking-[0.04em]', icon: 'clock' },
  pending_review: { container: 'bg-badge-pending-bg text-badge-pending-fg border border-border-default text-[11px] font-medium uppercase tracking-[0.04em]', icon: 'clock' },

  overdue: { container: 'bg-badge-overdue-bg text-badge-overdue-fg text-[11px] font-semibold uppercase tracking-[0.04em]', icon: 'alert' },
  expired: { container: 'bg-badge-overdue-bg text-badge-overdue-fg text-[11px] font-semibold uppercase tracking-[0.04em]', icon: 'alert' },
  declined: { container: 'bg-badge-overdue-bg text-badge-overdue-fg text-[11px] font-semibold uppercase tracking-[0.04em]', icon: 'alert' },
  changes_requested: { container: 'bg-badge-overdue-bg text-badge-overdue-fg text-[11px] font-semibold uppercase tracking-[0.04em]', icon: 'alert' },

  draft: { container: 'bg-badge-draft-bg text-badge-draft-fg text-[11px] font-medium uppercase tracking-[0.04em]', icon: 'draft' },
  uninvoiced: { container: 'bg-badge-draft-bg text-badge-draft-fg text-[11px] font-medium uppercase tracking-[0.04em]', icon: 'draft' },
  closed: { container: 'bg-badge-draft-bg text-badge-draft-fg text-[11px] font-medium uppercase tracking-[0.04em]', icon: 'draft' },
};

/**
 * Monochrome + critical-red status badge with mandatory icon + text (never color alone).
 */
export function StatusBadge({
  status,
  label,
  showIndicator = true,
  onClick,
  title,
  className,
}: StatusBadgeProps) {
  const key = String(status || 'draft').toLowerCase().replace(/\s+/g, '_');
  const style = STATUS_STYLE_MAP[key] || STATUS_STYLE_MAP.draft;
  const displayLabel = label || status;

  const Icon =
    style.icon === 'check'
      ? Check
      : style.icon === 'clock'
      ? Clock
      : style.icon === 'alert'
      ? AlertCircle
      : FileText;

  const content = (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-1 rounded-full whitespace-nowrap leading-none',
        style.container,
        className,
      )}
    >
      {showIndicator && <Icon size={12} strokeWidth={2} aria-hidden="true" />}
      <span>{displayLabel}</span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        className="inline-flex items-center p-0 rounded-full hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
      >
        {content}
      </button>
    );
  }

  return (
    <span title={title} className="inline-flex items-center">
      {content}
    </span>
  );
}

export default StatusBadge;
