import React, { useEffect } from 'react';
import { X, Download, FileText, Receipt } from 'lucide-react';
import type { Invoice } from '../../types';
import { formatInvoiceNumber } from '../../lib/invoiceUtils';

interface PrintChoiceModalProps {
  invoice: Invoice | null;
  allInvoices?: Invoice[];
  onClose: () => void;
  onChooseInvoice: (inv: Invoice) => void;
  onChooseDeliverables: (inv: Invoice) => void;
}

/**
 * Compact modal asking whether the user wants to print the Invoice or Deliverables List.
 */
export function PrintChoiceModal({
  invoice,
  allInvoices,
  onClose,
  onChooseInvoice,
  onChooseDeliverables,
}: PrintChoiceModalProps) {
  useEffect(() => {
    if (!invoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [invoice, onClose]);

  if (!invoice) return null;
  const invNo = formatInvoiceNumber(invoice, allInvoices);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0B0B0E]/70 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Choose PDF download template"
        className="w-full max-w-sm rounded-xl bg-bg-surface border border-border-default text-text-primary shadow-2xl overflow-hidden cursor-default"
      >
        <div className="px-4 py-3.5 border-b border-border-default flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Download size={15} className="text-text-secondary shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-text-primary truncate">Download {invNo}</div>
              <div className="text-[11px] text-text-secondary truncate">{invoice.clientName}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 w-7 inline-flex items-center justify-center rounded-full text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised border-0 bg-transparent cursor-pointer"
            title="Close"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          <p className="text-xs text-text-secondary">Choose what you want to download:</p>

          <button
            type="button"
            onClick={() => {
              const target = invoice;
              onClose();
              onChooseInvoice(target);
            }}
            className="w-full flex items-center gap-3 p-3 rounded-lg bg-bg-surface-raised hover:bg-pill-hover-bg border border-border-default text-left cursor-pointer transition-colors"
          >
            <div className="h-9 w-9 rounded-lg bg-bg-surface border border-border-default flex items-center justify-center shrink-0">
              <Receipt size={16} className="text-text-primary" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-text-primary">Invoice</div>
              <div className="text-[11px] text-text-secondary">
                Rates, tax/totals, UPI QR &amp; digital signature
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              const target = invoice;
              onClose();
              onChooseDeliverables(target);
            }}
            className="w-full flex items-center gap-3 p-3 rounded-lg bg-bg-surface-raised hover:bg-pill-hover-bg border border-border-default text-left cursor-pointer transition-colors"
          >
            <div className="h-9 w-9 rounded-lg bg-bg-surface border border-border-default flex items-center justify-center shrink-0">
              <FileText size={16} className="text-text-primary" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-text-primary">Deliverables</div>
              <div className="text-[11px] text-text-secondary">
                Deliverables, links &amp; dates only (no payment details)
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

export default PrintChoiceModal;
