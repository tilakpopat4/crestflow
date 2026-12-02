import React, { useState, useEffect } from 'react';
import { X, Calendar } from 'lucide-react';
import { DateInput } from './DateInput';
import { formatLocalDateToYMD, parseYMDToTimestamp } from '../lib/dateUtils';

interface PaymentDateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm?: (date: number) => void;
  onConfirmPayment?: (invoiceId: string, timestamp: number) => Promise<void> | void;
  invoiceId?: string;
  onUnmark?: () => void;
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

  useEffect(() => {
    if (isOpen) {
      setDateStr(formatLocalDateToYMD(defaultDate || new Date()));
    }
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (dateStr) {
      const ts = parseYMDToTimestamp(dateStr);
      if (onConfirmPayment && invoiceId) {
        onConfirmPayment(invoiceId, ts);
      } else if (onConfirm) {
        onConfirm(ts);
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-bg-app z-50 flex items-center justify-center p-4 animate-in fade-in select-none">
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
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary p-1.5 rounded-lg bg-bg-surface-raised hover:bg-bg-surface-raised border border-border-default transition-colors cursor-pointer"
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
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-text-secondary hover:text-text-primary bg-bg-surface-raised hover:bg-bg-surface-raised border border-border-default rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 px-4 py-2.5 bg-bg-surface-raised hover:bg-bg-surface-raised text-text-primary border border-border-default rounded-xl text-sm font-semibold transition-colors cursor-pointer"
              >
                {isAlreadyPaid ? 'Update Date' : 'Confirm Paid'}
              </button>
            </div>
            {isAlreadyPaid && onUnmark && (
              <button
                type="button"
                onClick={onUnmark}
                className="w-full px-4 py-2 text-sm font-semibold text-text-secondary hover:bg-bg-surface rounded-xl transition-colors border border-border-default cursor-pointer"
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
