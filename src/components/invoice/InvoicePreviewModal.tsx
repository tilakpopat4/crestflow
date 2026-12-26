import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, Clock, Eye, Download, ShieldCheck } from 'lucide-react';
import type { Client, Invoice, WorkItem } from '../../types';
import { formatInvoiceNumber } from '../../lib/invoiceUtils';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import { parseSafePublicUrl } from '../../shared/linkPreview';
import { verifyInvoiceDigitalSignature, type InvoiceDigitalSignature } from '../../lib/invoiceDigitalSignature';
import LinkPreviewCard from '../LinkPreviewCard';
import MediaEmbedModal from '../MediaEmbedModal';
import PrintChoiceModal from './PrintChoiceModal';

interface InvoicePreviewModalProps {
  invoice: Invoice | null;
  allInvoices: Invoice[];
  clients: Client[];
  workItems: WorkItem[];
  onClose: () => void;
  onDownloadPdf: (inv: Invoice) => void;
  onPrintInvoice?: (inv: Invoice) => void;
  onPrintDeliverables?: (inv: Invoice) => void;
  isDownloading?: boolean;
}

/**
 * Full in-app Invoice Preview modal with interactive website, document, and media link previews.
 */
export function InvoicePreviewModal({
  invoice,
  allInvoices,
  clients,
  workItems,
  onClose,
  onDownloadPdf,
  onPrintInvoice,
  onPrintDeliverables,
  isDownloading = false,
}: InvoicePreviewModalProps) {
  const [embedTarget, setEmbedTarget] = useState<{ url: string; title: string } | null>(null);
  const [showPrintChoice, setShowPrintChoice] = useState(false);
  const [sigInfo, setSigInfo] = useState<{ valid: boolean; signature: InvoiceDigitalSignature } | null>(null);

  useEffect(() => {
    if (!invoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showPrintChoice && !embedTarget) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [invoice, showPrintChoice, embedTarget, onClose]);

  useEffect(() => {
    if (!invoice) {
      setSigInfo(null);
      return;
    }
    let active = true;
    void verifyInvoiceDigitalSignature(invoice).then((res) => {
      if (active) setSigInfo(res);
    });
    return () => {
      active = false;
    };
  }, [invoice]);

  if (!invoice) return null;

  const client = clients.find((c) => c.id === invoice.clientId);
  const currency = client?.currency || 'INR';
  const invNumber = formatInvoiceNumber(invoice, allInvoices);
  const isPaid = invoice.status === 'Paid';

  const workById = new Map(workItems.map((w) => [w.id, w]));
  const items: Array<{ id: string; title: string; quantity: number; rate: number; videoUrl?: string }> = [];

  if (invoice.reels && invoice.reels.length > 0) {
    invoice.reels.forEach((r, idx) => {
      const linkedWork = r.workItemId ? workById.get(r.workItemId) : undefined;
      items.push({
        id: r.id || `reel-${idx}`,
        title: r.title,
        quantity: r.quantity || 1,
        rate: r.rate || 0,
        videoUrl: r.videoUrl || linkedWork?.videoUrl,
      });
    });
  } else if (invoice.deliverables && invoice.deliverables.length > 0) {
    invoice.deliverables.forEach((d, idx) => {
      const linkedWork = d.id ? workById.get(d.id) : undefined;
      items.push({
        id: d.id || `deliv-${idx}`,
        title: d.title,
        quantity: d.quantity || 1,
        rate: 0,
        videoUrl: d.videoUrl || linkedWork?.videoUrl,
      });
    });
  }

  const attachedLinks = items.filter((item) => item.videoUrl && parseSafePublicUrl(item.videoUrl));

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#0B0B0E]/70 backdrop-blur-md z-50 flex items-center justify-center p-0 sm:p-6 cursor-pointer"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-bg-app border border-border-default text-text-primary rounded-none sm:rounded-2xl shadow-2xl w-full sm:max-w-3xl h-[100dvh] sm:h-auto sm:max-h-[90vh] overflow-hidden flex flex-col cursor-default"
        >
          <div className="px-5 py-4 border-b border-border-default flex items-center justify-between gap-3 bg-bg-surface shrink-0">
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
                Invoice Preview · {invNumber}
              </div>
              <h3 className="text-base font-semibold text-text-primary truncate mt-0.5">
                {invoice.clientName}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => {
                  if (onPrintDeliverables && onPrintInvoice) {
                    setShowPrintChoice(true);
                  } else if (onPrintInvoice) {
                    onPrintInvoice(invoice);
                  } else {
                    onDownloadPdf(invoice);
                  }
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-bg-surface-raised hover:bg-pill-hover-bg text-text-primary text-xs font-medium border border-border-default cursor-pointer disabled:opacity-50"
              >
                <Download size={13} />
                <span>{isDownloading ? 'Preparing...' : 'Download PDF'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 inline-flex items-center justify-center rounded-full text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised cursor-pointer border-0 bg-transparent"
                title="Close preview"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-bg-surface border border-border-default">
              <div className="space-y-1">
                <div className="text-xs text-text-secondary">
                  Issued{' '}
                  <span className="text-text-primary font-mono">
                    {new Date(invoice.date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                  {isPaid ? <CheckCircle2 size={14} className="text-[#2DD4A0]" /> : <Clock size={14} className="text-[#FFB020]" />}
                  <span>{isPaid ? 'Paid' : 'Pending'}</span>
                </span>
              </div>
              <div className="text-right">
                <div className="text-[11px] uppercase tracking-wider text-text-secondary">Total</div>
                <div className="font-anton-display text-2xl sm:text-3xl text-text-primary tabular-figures">
                  {formatCurrencyAmount(invoice.totalAmount, currency)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-bg-surface border border-border-default overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-bg-surface-raised text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    <th className="py-2.5 px-4">Item</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-default">
                  {items.map((item) => {
                    const hasLink = Boolean(item.videoUrl && parseSafePublicUrl(item.videoUrl));
                    return (
                      <tr key={item.id}>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-text-primary">{item.title}</span>
                            {hasLink && item.videoUrl && (
                              <button
                                type="button"
                                onClick={() => setEmbedTarget({ url: item.videoUrl!, title: item.title })}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg-surface-raised hover:bg-pill-hover-bg text-text-primary text-[11px] font-medium border border-border-default cursor-pointer shrink-0"
                              >
                                <Eye size={11} />
                                <span>Preview Link</span>
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-text-secondary">{item.quantity}</td>
                        <td className="py-3 px-3 text-right font-mono text-text-secondary">
                          {item.rate > 0 ? formatCurrencyAmount(item.rate, currency) : 'Included'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-text-primary">
                          {item.rate > 0 ? formatCurrencyAmount(item.quantity * item.rate, currency) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {attachedLinks.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Attached Links &amp; Document Previews ({attachedLinks.length})
                </div>
                <div className="space-y-2">
                  {attachedLinks.map((item) => (
                    <LinkPreviewCard
                      key={`${item.id}-${item.videoUrl}`}
                      url={item.videoUrl!}
                      compact
                      onOpenModal={() => setEmbedTarget({ url: item.videoUrl!, title: item.title })}
                    />
                  ))}
                </div>
              </div>
            )}
            {sigInfo && (
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-bg-surface border border-border-default text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck size={15} className="text-[#2DD4A0] shrink-0" />
                  <span className="font-medium text-text-primary truncate">
                    Digitally Signed by {sigInfo.signature.signedBy}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-text-secondary shrink-0">
                  {sigInfo.signature.signatureId}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <PrintChoiceModal
        invoice={showPrintChoice ? invoice : null}
        allInvoices={allInvoices}
        onClose={() => setShowPrintChoice(false)}
        onChooseInvoice={(inv) => (onPrintInvoice ? onPrintInvoice(inv) : onDownloadPdf(inv))}
        onChooseDeliverables={(inv) => onPrintDeliverables?.(inv)}
      />

      <MediaEmbedModal
        isOpen={Boolean(embedTarget)}
        onClose={() => setEmbedTarget(null)}
        url={embedTarget?.url || null}
        title={embedTarget?.title}
        clientName={invoice.clientName}
      />
    </>
  );
}

export default InvoicePreviewModal;
