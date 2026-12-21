import React, { useState } from 'react';
import { Eye } from 'lucide-react';
import { InvoiceDeliverable } from '../../types';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import { parseSafePublicUrl } from '../../shared/linkPreview';
import MediaEmbedModal from '../MediaEmbedModal';

interface InvoiceRetainerDeliverablesListProps {
  deliverables: InvoiceDeliverable[];
  currency?: string;
  fixedTotal: number;
}

/**
 * Displays work log deliverables included in the selected monthly retainer period.
 */
export const InvoiceRetainerDeliverablesList: React.FC<InvoiceRetainerDeliverablesListProps> = ({
  deliverables,
  currency = 'INR',
  fixedTotal,
}) => {
  const [previewItem, setPreviewItem] = useState<{ url: string; title: string } | null>(null);
  return (
    <div className="bg-bg-surface p-3.5 rounded-lg border-0 space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-text-primary">
          Work Logs {deliverables.length > 0 ? `(${deliverables.length})` : ''}
        </span>
        <span className="text-text-secondary font-mono text-[11px]">
          Fixed: <strong className="text-text-primary font-semibold">{formatCurrencyAmount(fixedTotal, currency)}</strong>
        </span>
      </div>

      {deliverables.length > 0 ? (
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {deliverables.map((item, idx) => {
            const dateStr = item.date
              ? new Date(item.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
              : '';
            return (
              <div
                key={item.id || idx}
                className="flex items-center justify-between bg-bg-app px-2.5 py-1.5 rounded border-0 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                  <span className="text-text-secondary text-[11px] font-mono shrink-0">
                    #{idx + 1}
                  </span>
                  <span className="text-text-primary truncate font-medium">
                    {item.title}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-text-secondary text-[11px]">
                  {item.videoUrl && parseSafePublicUrl(item.videoUrl) && (
                    <button
                      type="button"
                      onClick={() => setPreviewItem({ url: item.videoUrl!, title: item.title })}
                      className="inline-flex items-center gap-1 text-text-primary hover:opacity-80 cursor-pointer bg-transparent border-0 p-0 font-medium"
                      title="Preview attached link"
                    >
                      <Eye size={11} />
                      <span>Preview</span>
                    </button>
                  )}
                  {dateStr && <span>{dateStr}</span>}
                  <span className="font-mono">x{item.quantity}</span>
                  <span className="text-text-secondary font-medium font-mono text-[11px]">
                    Included
                  </span>
                </div>
              </div>
            );
          })}
          <p className="text-[11px] text-text-secondary pt-1">
            Marked invoiced on creation; total stays fixed.
          </p>
        </div>
      ) : (
        <p className="text-xs text-text-secondary py-1">
          No uninvoiced work logs; billed as a single retainer item.
        </p>
      )}
      <MediaEmbedModal
        isOpen={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        url={previewItem?.url || null}
        title={previewItem?.title}
      />
    </div>
  );
};

export default InvoiceRetainerDeliverablesList;
