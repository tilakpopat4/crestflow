import React, { useState, useEffect } from 'react';
import { X, Calendar } from 'lucide-react';
import { DateInput } from './DateInput';
import { formatLocalDateToYMD, parseYMDToTimestamp } from '../lib/dateUtils';

interface PaymentDateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm?: (date: number) => Promise<void> | void;
  onConfirmPayment?: (invoiceId: string, timestamp: number) => Promise<void> | void;
  invoiceId?: string;
  onUnmark?: () => Promise<void> | void;
  defaultDate?: number;
  invoiceNumber?: string;
  isAlreadyPaid?: boolean;
}

export default function PaymentDateModal({
  isOpen,
  onClose,
  onConfirm,
  onConfirmPayment,
  invoiceId,
  onUnmark,
  defaultDate,
  invoiceNumber,
  isAlreadyPaid
}: PaymentDateModalProps) {
  const [dateStr, setDateStr] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDateStr(formatLocalDateToYMD(defaultDate || new Date()));
      setIsSubmitting(false);
    }
  }, [isOpen, defaultDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateStr || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const ts = parseYMDToTimestamp(dateStr);
      if (onConfirmPayment && invoiceId) {
        await onConfirmPayment(invoiceId, ts);
      } else if (onConfirm) {
        await onConfirm(ts);
      }
    } catch {
      // Caller surfaces error toast; keep modal open for retry
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnmarkClick = async () => {
    if (!onUnmark || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onUnmark();
    } catch {
      // Caller surfaces error toast
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-bg-app z-50 flex items-center justify-center p-4 animate-in fade-in select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Payment Date"
      onClick={() => { if (!isSubmitting) onClose(); }}
    >
      <div 
        className="bg-bg-surface rounded-xl w-full max-w-sm p-6 border border-border-default text-text-primary"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-bg-surface-raised text-text-primary rounded-lg border border-border-default">
              <Calendar size={20} />
            </div>
            <h3 className="text-lg font-bold text-text-primary">
              Payment Date
            </h3>
          </div>
          <button 
            type="button"
            onClick={() => { if (!isSubmitting) onClose(); }}
            disabled={isSubmitting}
            className="text-pill-inactive-fg hover:text-pill-hover-fg p-[7px] rounded-lg bg-transparent hover:bg-bg-surface border-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-text-secondary mb-5 leading-relaxed">
          Select the exact date you received the payment{invoiceNumber ? ` for Invoice #${invoiceNumber}` : ''}. This will be used for your monthly earning calculations.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-text-secondary block">
              Payment Received On
            </label>
            <DateInput
              value={dateStr}
              onChange={val => setDateStr(val)}
              required
              className="px-3 py-2.5 bg-bg-surface-raised border border-border-default rounded-xl text-sm font-medium text-text-primary outline-none focus:border-border-default transition-colors"
            />
          </div>

          <div className="pt-2 flex flex-col gap-3">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 px-[17px] py-[11px] text-sm font-semibold text-text-secondary hover:text-text-primary bg-bg-surface hover:bg-btn-secondary-hover border-0 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 px-[17px] py-[11px] bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : (isAlreadyPaid ? 'Update Date' : 'Confirm Paid')}
              </button>
            </div>
            {isAlreadyPaid && onUnmark && (
              <button
                type="button"
                onClick={handleUnmarkClick}
                disabled={isSubmitting}
                className="w-full px-[17px] py-[9px] text-sm font-semibold text-text-secondary hover:text-text-primary bg-bg-surface hover:bg-btn-secondary-hover rounded-xl transition-colors border-0 cursor-pointer disabled:opacity-50"
              >
                Mark as Pending (Unpaid)
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
