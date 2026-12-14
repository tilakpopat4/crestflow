import React from 'react';
import { motion } from 'motion/react';
import { AlertCircle, Check, Copy, Mail, Send, X } from 'lucide-react';
import { Client } from '../../types';
import {
  calculateClientFinancials,
  generateEmailReminder,
  generateWhatsAppReminder,
  getPaymentStatusInfo,
} from '../../lib/paymentUtils';

export interface PaymentNotificationItemProps {
  client: Client;
  cycleKey: string;
  statusInfo: ReturnType<typeof getPaymentStatusInfo>;
  financials: ReturnType<typeof calculateClientFinancials>;
  isCopied: boolean;
  reducedMotion: boolean;
  onSelectClient: () => void;
  onDismiss: (cycleKey: string) => void;
  onCopyEmail: (cycleKey: string, subject: string, body: string) => void;
}

function getClientInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Minimal Linear/Stripe-inspired payment reminder notification row
 * with unboxed inline tabular metadata and smooth dismiss exit motion.
 */
export default function PaymentNotificationItem({
  client,
  cycleKey,
  statusInfo,
  financials,
  isCopied,
  reducedMotion,
  onSelectClient,
  onDismiss,
  onCopyEmail,
}: PaymentNotificationItemProps) {
  const emailData = generateEmailReminder(client, statusInfo);
  const isOverdue = statusInfo.code === 'OVERDUE' || statusInfo.code === 'OVERDUE_2_DAYS';
  const isDueToday = statusInfo.code === 'DUE_TODAY';
  const isEmailEnabled = client.emailRemindersEnabled !== false;
  const formattedDue = new Date(statusInfo.nextDueDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });

  return (
    <motion.div
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0, height: 'auto' }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
      transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="overflow-hidden border-b border-border-default last:border-b-0"
    >
      <div className="group px-4 py-3.5 transition-colors duration-150 hover:bg-bg-surface/75">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-default bg-bg-surface text-[11px] font-semibold tracking-tight text-text-primary select-none"
          >
            {getClientInitials(client.name)}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={onSelectClient}
                title="View in Clients directory"
                className="min-w-0 truncate border-0 bg-transparent p-0 text-left text-[13px] leading-snug font-semibold text-text-primary hover:underline cursor-pointer"
              >
                {client.name}
              </button>

              <button
                type="button"
                onClick={() => onDismiss(cycleKey)}
                title="Dismiss notification"
                aria-label={`Dismiss ${client.name} notification`}
                className="-mr-1 -mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-text-secondary/70 transition-colors duration-150 hover:bg-bg-surface hover:text-text-primary cursor-pointer"
              >
                <X size={13} strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-snug text-text-secondary tabular-figures">
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  isOverdue ? 'text-accent-critical' : isDueToday ? 'text-text-primary' : 'text-text-secondary'
                }`}
              >
                {isOverdue && <AlertCircle size={11} strokeWidth={2} className="shrink-0" />}
                {statusInfo.label}
              </span>
              <span aria-hidden="true" className="text-border-default">/</span>
              <span>Due {formattedDue}</span>
              {financials.totalPendingAmount > 0 && (
                <>
                  <span aria-hidden="true" className="text-border-default">/</span>
                  <span className="font-medium text-text-primary">
                    ₹{financials.totalPendingAmount.toLocaleString('en-IN')}
                  </span>
                </>
              )}
            </div>

            <div className="mt-2.5 flex items-center gap-1.5">
              <a
                href={generateWhatsAppReminder(client, statusInfo)}
                target="_blank"
                rel="noopener noreferrer"
                title="Send WhatsApp Reminder"
                className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-default bg-bg-app px-2.5 text-[11px] font-medium text-text-primary no-underline transition-colors duration-150 hover:bg-bg-surface whitespace-nowrap"
              >
                <Send size={11} strokeWidth={1.75} />
                <span>WhatsApp</span>
              </a>

              {isEmailEnabled && (
                <a
                  href={emailData.mailtoLink}
                  title="Draft Email Reminder"
                  className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-default bg-bg-app px-2.5 text-[11px] font-medium text-text-primary no-underline transition-colors duration-150 hover:bg-bg-surface whitespace-nowrap"
                >
                  <Mail size={11} strokeWidth={1.75} />
                  <span>Email</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => onCopyEmail(cycleKey, emailData.subject, emailData.body)}
                title="Copy Email Template"
                className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-default bg-bg-app px-2.5 text-[11px] font-medium text-text-secondary transition-colors duration-150 hover:bg-bg-surface hover:text-text-primary cursor-pointer whitespace-nowrap"
              >
                {isCopied ? (
                  <>
                    <Check size={11} strokeWidth={2} className="text-text-primary" />
                    <span className="text-text-primary">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} strokeWidth={1.75} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
