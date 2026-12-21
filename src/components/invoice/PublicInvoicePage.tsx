import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, Loader2, Eye } from 'lucide-react';
import { generateUpiQrCodeDataUrl, isValidUpiId } from '../../lib/upiQr';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import { parseSafePublicUrl } from '../../shared/linkPreview';
import { PublicInvoicePaymentBox } from './PublicInvoicePaymentBox';
import { RetroTvNotFound } from '../admin/RetroTvNotFound';
import LinkPreviewCard from '../LinkPreviewCard';
import MediaEmbedModal from '../MediaEmbedModal';

interface PublicInvoiceData {
  id: string;
  invoiceNumber?: string;
  date: number;
  clientName: string;
  currency?: string;
  reels: Array<{ id: string; title: string; quantity: number; rate: number; subClientName?: string; videoUrl?: string }>;
  deliverables?: Array<{ id?: string; title: string; quantity: number; subClientName?: string; videoUrl?: string }>;
  totalAmount: number;
  status: 'Pending' | 'Paid';
  discountAmount?: number;
  extraCostAmount?: number;
  lastPaymentDate?: number;
  payeeName?: string;
  payeeUpiId?: string;
  paymentClaim?: { claimedAt: number; claimedBy?: string; note?: string; reference?: string } | null;
}

interface PublicInvoicePageProps {
  invoiceId: string;
  token: string;
}

/**
 * Token-scoped client-facing invoice & UPI payment view (/invoice/:id?t=...).
 */
export function PublicInvoicePage({ invoiceId, token }: PublicInvoicePageProps) {
  const [invoice, setInvoice] = useState<PublicInvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [embedTarget, setEmbedTarget] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadInvoice = async () => {
      setLoading(true);
      setError(null);
      if (!invoiceId || !token) {
        setError('This invoice link is incomplete or invalid.');
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(
          `/api/public-invoice?id=${encodeURIComponent(invoiceId)}&t=${encodeURIComponent(token)}`,
        );
        const data = (await res.json().catch(() => ({}))) as { invoice?: PublicInvoiceData };
        if (!res.ok || !data.invoice) {
          if (active) setError('This invoice link is unavailable or has been revoked.');
        } else if (active) {
          setInvoice(data.invoice);
        }
      } catch {
        if (active) setError('Unable to load invoice details right now.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInvoice();
    return () => {
      active = false;
    };
  }, [invoiceId, token]);

  useEffect(() => {
    if (!invoice || invoice.status === 'Paid') {
      setQrUrl(null);
      return;
    }
    const upi = invoice.payeeUpiId?.trim() || '';
    if (!isValidUpiId(upi) || invoice.totalAmount <= 0) {
      setQrUrl(null);
      return;
    }
    let cancelled = false;
    generateUpiQrCodeDataUrl(upi, invoice.payeeName || 'Creator', invoice.totalAmount, invoice.invoiceNumber || invoice.id)
      .then((res) => {
        if (!cancelled) setQrUrl(res.pngDataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [invoice]);

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-app text-text-primary flex items-center justify-center p-6">
        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <Loader2 size={16} className="animate-spin" />
          <span>Loading invoice...</span>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen w-full bg-bg-app text-text-primary flex flex-col items-center justify-center p-4 overflow-x-hidden">
        <RetroTvNotFound
          screenText="UNAVAILABLE"
          title="Invoice Link Unavailable"
          description={error || 'Ask your freelancer to share a new invoice payment link.'}
          actionLabel="Return to CrestFlow"
          actionHref="/"
        />
      </div>
    );
  }

  const isPaid = invoice.status === 'Paid';
  const currency = invoice.currency || 'INR';
  const hasValidPayeeUpi = isValidUpiId(invoice.payeeUpiId);

  return (
    <div className="min-h-screen bg-bg-app text-text-primary py-8 px-4 sm:px-6">
      {!hasValidPayeeUpi && (
        <div className="hidden print:block max-w-2xl mx-auto p-6 text-sm font-semibold text-text-primary">
          This invoice cannot be printed because the creator&apos;s UPI ID is not configured yet.
        </div>
      )}
      <div className={`max-w-2xl mx-auto rounded-xl bg-bg-surface border border-border-default overflow-hidden ${!hasValidPayeeUpi ? 'print:hidden' : ''}`}>
        <div className="p-6 border-b border-border-default flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Invoice {invoice.invoiceNumber || invoice.id.slice(0, 8)}
            </div>
            <h1 className="text-lg font-semibold text-text-primary">
              {invoice.payeeName || 'Freelancer Invoice'}
            </h1>
            <p className="text-xs text-text-secondary">
              Billed to <span className="text-text-primary font-medium">{invoice.clientName}</span> &middot;{' '}
              {new Date(invoice.date).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>

          <div className="text-left sm:text-right space-y-1">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                isPaid ? 'text-text-primary' : 'text-text-primary'
              }`}
            >
              {isPaid ? <CheckCircle2 size={14} /> : <Clock size={14} />}
              <span>{isPaid ? 'Paid' : 'Pending payment'}</span>
            </span>
            <div className="font-anton-display text-2xl sm:text-3xl text-text-primary tabular-figures">
              {formatCurrencyAmount(invoice.totalAmount, currency)}
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border-default text-text-secondary">
                <th className="py-2 font-semibold">Item</th>
                <th className="py-2 font-semibold text-right">Qty</th>
                <th className="py-2 font-semibold text-right">Rate</th>
                <th className="py-2 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {invoice.reels.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3 text-text-primary">
                    <div className="flex items-center justify-between gap-2">
                      <span>{item.title}</span>
                      {item.videoUrl && parseSafePublicUrl(item.videoUrl) && (
                        <button
                          type="button"
                          onClick={() => setEmbedTarget({ url: item.videoUrl!, title: item.title })}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg-surface-raised hover:bg-pill-hover-bg text-text-primary text-[11px] font-medium border border-border-default cursor-pointer shrink-0"
                        >
                          <Eye size={11} />
                          <span>Preview</span>
                        </button>
                      )}
                    </div>
                    {item.subClientName && (
                      <div className="text-[11px] text-text-secondary">{item.subClientName}</div>
                    )}
                  </td>
                  <td className="py-2.5 text-right tabular-figures text-text-secondary">{item.quantity}</td>
                  <td className="py-2.5 text-right tabular-figures text-text-secondary">
                    {formatCurrencyAmount(item.rate, currency)}
                  </td>
                  <td className="py-2.5 text-right tabular-figures font-medium text-text-primary">
                    {formatCurrencyAmount(item.quantity * item.rate, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {(() => {
            const attached = [
              ...(invoice.reels || []).map((r, i) => ({ id: r.id || `r-${i}`, title: r.title, url: r.videoUrl })),
              ...(invoice.deliverables || []).map((d, i) => ({ id: d.id || `d-${i}`, title: d.title, url: d.videoUrl })),
            ].filter((x) => x.url && parseSafePublicUrl(x.url));
            if (attached.length === 0) return null;
            return (
              <div className="space-y-2 pt-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                  Deliverables &amp; Link Previews ({attached.length})
                </div>
                <div className="space-y-2">
                  {attached.map((item) => (
                    <LinkPreviewCard
                      key={`${item.id}-${item.url}`}
                      url={item.url!}
                      compact
                      onOpenModal={() => setEmbedTarget({ url: item.url!, title: item.title })}
                    />
                  ))}
                </div>
              </div>
            );
          })()}

          {!isPaid && (
            <PublicInvoicePaymentBox
              invoiceId={invoice.id}
              invoiceNumber={invoice.invoiceNumber}
              payeeName={invoice.payeeName}
              payeeUpiId={invoice.payeeUpiId}
              totalAmount={invoice.totalAmount}
              qrUrl={qrUrl}
              hasClaim={Boolean(invoice.paymentClaim)}
              onClaimSubmitted={(claim) => setInvoice((prev) => (prev ? { ...prev, paymentClaim: claim } : prev))}
            />
          )}
        </div>
      </div>

      <MediaEmbedModal
        isOpen={Boolean(embedTarget)}
        onClose={() => setEmbedTarget(null)}
        url={embedTarget?.url || null}
        title={embedTarget?.title}
        clientName={invoice.clientName}
      />
    </div>
  );
}

export default PublicInvoicePage;
