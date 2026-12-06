import React, { useMemo, useState } from 'react';
import { Layers, CheckCircle2 } from 'lucide-react';
import {
  ADMIN_FIELD_LIMITS,
  MAX_BULK_WHITELIST_BATCH,
  executeBulkWhitelist,
  parseBulkEmails,
} from '../../lib/adminExecutionService';

interface AdminBatchWhitelistCardProps {
  onSuccess: () => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

/**
 * Atomic batch VIP whitelist executor allowing admins to paste up to 25 emails
 * and commit them in a single Firestore batch write with automatic audit logging.
 */
export default function AdminBatchWhitelistCard({
  onSuccess,
  onNotify,
}: AdminBatchWhitelistCardProps) {
  const [rawEmails, setRawEmails] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const parsed = useMemo(() => parseBulkEmails(rawEmails), [rawEmails]);
  const cappedCount = Math.min(parsed.valid.length, MAX_BULK_WHITELIST_BATCH);
  const overflowCount = Math.max(0, parsed.valid.length - MAX_BULK_WHITELIST_BATCH);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsed.valid.length === 0) {
      onNotify('Enter at least one valid email address to execute batch whitelist.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const { processed } = await executeBulkWhitelist(parsed.valid, reason);
      setRawEmails('');
      setReason('');
      onNotify(`Whitelisted ${processed} account${processed === 1 ? '' : 's'} in a single atomic batch.`, 'success');
      onSuccess();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Batch whitelist failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-bg-surface border border-border-default rounded-xl p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-text-primary flex items-center gap-2">
            <Layers className="w-4 h-4 text-text-primary" />
            <span>Batch VIP Whitelist Executor</span>
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Paste comma or newline-separated emails (up to {MAX_BULK_WHITELIST_BATCH} per batch) for instant atomic execution.
          </p>
        </div>
        {parsed.valid.length > 0 && (
          <span className="text-xs font-semibold text-text-primary tabular-nums bg-bg-surface-raised border border-border-default rounded-lg px-2.5 py-1 shrink-0">
            {cappedCount} ready
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-7">
          <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
            Email Addresses
          </label>
          <textarea
            rows={3}
            value={rawEmails}
            onChange={(e) => setRawEmails(e.target.value)}
            placeholder={'editor1@studio.com\neditor2@studio.com, partner@agency.in'}
            className="w-full bg-bg-app border border-border-default rounded-lg px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-focus transition-colors duration-150 resize-y"
          />
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between gap-3">
          <div>
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
              Approval Reason
            </label>
            <input
              type="text"
              maxLength={ADMIN_FIELD_LIMITS.reasonMax}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Agency cohort / Beta VIP wave"
              className="w-full bg-bg-app border border-border-default rounded-lg px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-focus transition-colors duration-150"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || parsed.valid.length === 0}
            className="w-full bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors duration-150 disabled:opacity-50 inline-flex items-center justify-center gap-2 border-0 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {submitting
                ? 'Executing Batch...'
                : `Execute Batch Whitelist (${cappedCount})`}
            </span>
          </button>
        </div>
      </div>

      {(parsed.invalid.length > 0 || overflowCount > 0) && (
        <div className="text-xs text-text-secondary flex flex-wrap gap-3 pt-1">
          {parsed.invalid.length > 0 && (
            <span className="text-accent-critical">
              Ignored {parsed.invalid.length} invalid entr{parsed.invalid.length === 1 ? 'y' : 'ies'}:{' '}
              {parsed.invalid.slice(0, 3).join(', ')}
              {parsed.invalid.length > 3 ? '...' : ''}
            </span>
          )}
          {overflowCount > 0 && (
            <span>
              First {MAX_BULK_WHITELIST_BATCH} emails will run now ({overflowCount} remaining for next batch).
            </span>
          )}
        </div>
      )}
    </form>
  );
}
