import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Mail,
  Download,
  Edit2,
  Trash2,
  Search,
  X,
  Archive,
  Loader2,
  Link2,
  Link2Off,
  Check,
  CheckCircle2,
  Lock,
  Eye,
} from 'lucide-react';
import { Client, Invoice, WorkItem } from '../../types';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatInvoiceNumber } from '../../lib/invoiceUtils';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import PrintChoiceModal from './PrintChoiceModal';
import '../dashboard/dashboard-hero-kpi.css';

function resolveInvoiceItemSummary(inv: Invoice, workItems: WorkItem[] = []) {
  const deliverables = inv.deliverables && inv.deliverables.length > 0 ? inv.deliverables : [];
  const linkedWork =
    deliverables.length === 0
      ? workItems.filter((w) => inv.linkedWorkItemIds?.includes(w.id) || w.invoiceId === inv.id)
      : [];

  if (deliverables.length > 0) {
    const labels = deliverables.map((d) =>
      d.quantity && d.quantity > 1 ? `${d.title} (×${d.quantity})` : d.title
    );
    return {
      countLabel: `${labels.length} ${labels.length === 1 ? 'item' : 'items'}`,
      itemLabels: labels,
    };
  }

  if (linkedWork.length > 0) {
    const labels = linkedWork.map((w) =>
      w.quantity && w.quantity > 1 ? `${w.description} (×${w.quantity})` : w.description
    );
    return {
      countLabel: `${labels.length} ${labels.length === 1 ? 'item' : 'items'}`,
      itemLabels: labels,
    };
  }

  const reelLabels = (inv.reels || []).map((r) => r.title).filter(Boolean);
  return {
    countLabel: `${reelLabels.length} ${reelLabels.length === 1 ? 'item' : 'items'}`,
    itemLabels: reelLabels,
  };
}

interface InvoiceTableProps {
  invoices: Invoice[];
  allInvoices: Invoice[];
  clients: Client[];
  workItems?: WorkItem[];
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  showClosed: boolean;
  setShowClosed: React.Dispatch<React.SetStateAction<boolean>>;
  closedCount: number;
  downloadingPdfId: string | null;
  deletingInvoiceId?: string | null;
  confirmingClaimId?: string | null;
  canWrite?: boolean;
  sharedLinks?: Record<string, string>;
  shareLoadingId?: string | null;
  onToggleStatus: (id: string) => void;
  onRedownloadPdf: (inv: Invoice) => void;
  onPrintInvoice?: (inv: Invoice) => void;
  onPrintDeliverables?: (inv: Invoice) => void;
  onEditInvoice: (inv: Invoice) => void;
  onDeleteInvoice: (id: string) => void;
  onOpenEmailModal: (inv: Invoice) => void;
  onPreviewInvoice?: (inv: Invoice) => void;
  onCreateShareLink?: (inv: Invoice) => void;
  onRevokeShareLink?: (inv: Invoice) => void;
  onConfirmPaymentClaim?: (inv: Invoice) => void;
}

/**
 * Invoice history table with quick actions, email delivery, and PDF re-downloads.
 */
export function InvoiceTable({
  invoices,
  allInvoices,
  clients,
  workItems = [],
  searchQuery,
  setSearchQuery,
  showClosed,
  setShowClosed,
  closedCount,
  downloadingPdfId,
  deletingInvoiceId = null,
  confirmingClaimId = null,
  canWrite = true,
  sharedLinks = {},
  shareLoadingId,
  onToggleStatus,
  onRedownloadPdf,
  onPrintInvoice,
  onPrintDeliverables,
  onEditInvoice,
  onDeleteInvoice,
  onOpenEmailModal,
  onPreviewInvoice,
  onCreateShareLink,
  onRevokeShareLink,
  onConfirmPaymentClaim,
}: InvoiceTableProps) {
  const reduced = useReducedMotion();
  const [printTarget, setPrintTarget] = useState<Invoice | null>(null);
  const filteredInvoices = invoices.filter((inv) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const invNo = formatInvoiceNumber(inv, allInvoices).toLowerCase();
    const clientName = (inv.clientName || '').toLowerCase();
    return invNo.includes(q) || clientName.includes(q);
  });

  return (
    <div className="bg-bg-surface-raised border-0 rounded-xl overflow-hidden">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4">
        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search invoices..."
            className="w-full bg-bg-surface text-xs pl-9 pr-7 py-2 rounded-lg border border-border-default text-text-primary placeholder:text-text-secondary outline-none focus:border-border-default"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer bg-transparent border-0 p-0"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {closedCount > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowClosed((prev) => !prev)}
            className="gap-1.5 w-full sm:w-auto text-xs border-0 font-medium"
            title={showClosed ? 'Hide closed client invoices' : 'Show closed client invoices'}
          >
            <Archive size={13} />
            <span>{showClosed ? 'Hide Closed' : `Closed (${closedCount})`}</span>
          </Button>
        )}
      </div>

      <div className="overflow-x-auto w-full max-w-full">
        <table className="w-full min-w-[960px] text-left border-collapse text-xs">
          <thead>
            <tr className="bg-bg-surface text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
              <th className="py-3 px-4">Invoice</th>
              <th className="py-3 px-4">Client</th>
              <th className="py-3 px-4">Items</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-default">
            {filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-text-secondary">
                  {searchQuery ? 'No matching invoices.' : 'No invoices yet.'}
                </td>
              </tr>
            ) : (
              <AnimatePresence initial={false}>
                {filteredInvoices.map((inv) => {
                  const clientObj = clients.find((c) => c.id === inv.clientId);
                  const currency = clientObj?.currency;
                  const formattedDate = new Date(inv.date).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  });
                  const { countLabel, itemLabels } = resolveInvoiceItemSummary(inv, workItems);

                  return (
                    <motion.tr
                      key={inv.id}
                      initial={false}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      transition={{ duration: reduced ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="hover:bg-bg-surface-raised transition-colors"
                    >
                    <td className="py-3 px-4 whitespace-nowrap min-w-[130px]">
                      <div className="font-semibold text-text-primary font-mono tabular-nums">
                        {formatInvoiceNumber(inv, allInvoices)}
                      </div>
                      <div className="text-[11px] text-text-secondary mt-0.5 font-mono tabular-nums">
                        {formattedDate}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-semibold text-text-primary">
                      <div>{inv.clientName}</div>
                    </td>

                    <td className="py-3 px-4 text-text-secondary whitespace-nowrap">
                      <span
                        className="font-medium text-text-primary"
                        title={itemLabels.length > 0 ? itemLabels.join(', ') : undefined}
                      >
                        {countLabel}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right font-semibold text-text-primary whitespace-nowrap font-mono tabular-nums">
                      {formatCurrencyAmount(inv.totalAmount, currency)}
                    </td>

                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <div className="flex flex-col items-center gap-1">
                        {inv.status === 'Paid' ? (
                          <button
                            type="button"
                            onClick={() => onToggleStatus(inv.id)}
                            title="Paid — click to mark as Pending"
                            aria-label="Paid — click to mark as Pending"
                            className="cf-dash-row-pill inline-flex h-7 w-7 items-center justify-center rounded-full text-text-primary cursor-pointer"
                          >
                            <Check size={15} strokeWidth={2.2} />
                          </button>
                        ) : (
                          <StatusBadge
                            status={inv.status}
                            onClick={() => onToggleStatus(inv.id)}
                            title="Click to mark as Paid"
                          />
                        )}
                        {inv.status === 'Pending' && inv.paymentClaim && (
                          <button
                            type="button"
                            disabled={confirmingClaimId === inv.id}
                            onClick={() => onConfirmPaymentClaim?.(inv)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-text-primary hover:text-text-primary bg-bg-surface-raised px-[9px] py-[3px] rounded-full cursor-pointer border-0 disabled:opacity-50"
                            title="Client notified payment. Click to confirm Paid."
                          >
                            <CheckCircle2 size={10} />
                            <span>{confirmingClaimId === inv.id ? 'Confirming...' : 'Confirm claim'}</span>
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap shrink-0">
                        {onCreateShareLink && (
                          <button
                            type="button"
                            onClick={() => onCreateShareLink(inv)}
                            disabled={shareLoadingId === inv.id}
                            className="cf-dash-action-pill inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 text-xs font-medium h-7 px-3 cursor-pointer disabled:opacity-50"
                            title="Copy or rotate client payment link"
                          >
                            {shareLoadingId === inv.id ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : sharedLinks[inv.id] ? (
                              <Check size={12} className="text-text-primary" />
                            ) : !canWrite ? (
                              <Lock size={11} />
                            ) : (
                              <Link2 size={12} />
                            )}
                            <span>{sharedLinks[inv.id] ? 'Copied link' : 'Share link'}</span>
                          </button>
                        )}

                        {onRevokeShareLink && (inv.shareEnabled || sharedLinks[inv.id]) && (
                          <button
                            type="button"
                            onClick={() => onRevokeShareLink(inv)}
                            disabled={shareLoadingId === inv.id}
                            title="Revoke public invoice link"
                            className="cf-dash-action-pill h-7 w-7 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            <Link2Off size={13} className="text-accent-critical" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenEmailModal(inv)}
                          className="cf-dash-action-pill inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 text-xs font-medium h-7 px-3 cursor-pointer"
                          title="Send via Gmail"
                        >
                          {!canWrite ? <Lock size={11} /> : <Mail size={12} />}
                          <span>Send via Gmail</span>
                        </button>

                        {onPreviewInvoice && (
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv)}
                            title="Preview Invoice & Attached Links"
                            className="cf-dash-action-pill h-7 w-7 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Eye size={13} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (onPrintDeliverables && onPrintInvoice) {
                              setPrintTarget(inv);
                            } else if (onPrintInvoice) {
                              onPrintInvoice(inv);
                            } else {
                              onRedownloadPdf(inv);
                            }
                          }}
                          disabled={downloadingPdfId === inv.id}
                          title="Download PDF (Invoice or Deliverables)"
                          className="cf-dash-action-pill h-7 w-7 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                        >
                          {downloadingPdfId === inv.id ? <Loader2 size={13} className="animate-spin text-text-secondary" /> : <Download size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditInvoice(inv)}
                          title={inv.lifecycleStatus === 'issued' ? 'Issued invoices are locked' : 'Edit Invoice'}
                          disabled={inv.lifecycleStatus === 'issued' || inv.lifecycleStatus === 'cancelled'}
                          className="cf-dash-action-pill h-7 w-7 inline-flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {!canWrite || inv.lifecycleStatus === 'issued' || inv.lifecycleStatus === 'cancelled' ? <Lock size={12} /> : <Edit2 size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteInvoice(inv.id)}
                          title={inv.lifecycleStatus === 'issued' ? 'Cancel Invoice' : 'Delete Invoice'}
                          disabled={inv.lifecycleStatus === 'cancelled' || deletingInvoiceId === inv.id}
                          className="cf-dash-action-pill h-7 w-7 inline-flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {deletingInvoiceId === inv.id ? <Loader2 size={12} className="animate-spin" /> : !canWrite ? <Lock size={12} /> : <Trash2 size={13} />}
                        </button>
                      </div>
                    </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            )}
          </tbody>
        </table>
      </div>
      <PrintChoiceModal
        invoice={printTarget}
        allInvoices={allInvoices}
        onClose={() => setPrintTarget(null)}
        onChooseInvoice={(inv) => (onPrintInvoice ? onPrintInvoice(inv) : onRedownloadPdf(inv))}
        onChooseDeliverables={(inv) => onPrintDeliverables?.(inv)}
      />
    </div>
  );
}

export default InvoiceTable;
