import React from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { GstInvoiceTotals, GstTaxMode, amountInWordsInr, formatPaiseInr } from '../../shared/gstMath';
import { Rule46MissingField } from '../../shared/gstValidation';
import { GstRegistrationType } from '../../types';

interface GstTotalsPanelProps {
  regType: GstRegistrationType;
  taxMode: GstTaxMode;
  totals: GstInvoiceTotals;
  missingFields: Rule46MissingField[];
  onGoToGstSettings?: () => void;
}

/**
 * Live GST breakdown panel showing taxable value, CGST+SGST or IGST by rate,
 * round-off, grand total, Indian words, and Rule 46 readiness checks.
 */
export const GstTotalsPanel: React.FC<GstTotalsPanelProps> = ({
  regType,
  taxMode,
  totals,
  missingFields,
  onGoToGstSettings,
}) => {
  return (
    <div className="rounded-xl bg-bg-surface border border-border-default p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-text-primary">Tax &amp; Totals Summary</span>
        <span className="px-2 py-0.5 rounded bg-bg-surface-raised border border-border-default text-[11px] font-medium text-text-secondary">
          {taxMode === 'intra_cgst_sgst'
            ? 'CGST + SGST (Intra-state)'
            : taxMode === 'inter_igst'
              ? 'IGST (Inter-state)'
              : regType === 'composition'
                ? 'Bill of Supply (No tax)'
                : 'No GST'}
        </span>
      </div>

      {regType === 'unregistered' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-bg-surface-raised border border-border-default p-3 text-text-secondary">
          <span>GST is off because no GSTIN is added.</span>
          {onGoToGstSettings && (
            <button
              type="button"
              onClick={onGoToGstSettings}
              className="inline-flex items-center gap-1 text-text-primary font-semibold hover:underline bg-transparent border-0 cursor-pointer"
            >
              <span>Add GST details</span>
              <ArrowRight size={12} />
            </button>
          )}
        </div>
      )}

      <div className="space-y-1.5 tabular-nums">
        <div className="flex justify-between text-text-secondary">
          <span>Taxable value</span>
          <span className="font-mono text-text-primary">{formatPaiseInr(totals.taxablePaise)}</span>
        </div>

        {totals.cgstPaise > 0 && (
          <div className="flex justify-between text-text-secondary">
            <span>CGST</span>
            <span className="font-mono text-text-primary">{formatPaiseInr(totals.cgstPaise)}</span>
          </div>
        )}
        {totals.sgstPaise > 0 && (
          <div className="flex justify-between text-text-secondary">
            <span>SGST</span>
            <span className="font-mono text-text-primary">{formatPaiseInr(totals.sgstPaise)}</span>
          </div>
        )}
        {totals.igstPaise > 0 && (
          <div className="flex justify-between text-text-secondary">
            <span>IGST</span>
            <span className="font-mono text-text-primary">{formatPaiseInr(totals.igstPaise)}</span>
          </div>
        )}

        {totals.roundOffPaise !== 0 && (
          <div className="flex justify-between text-text-secondary">
            <span>Round off</span>
            <span className="font-mono text-text-primary">
              {totals.roundOffPaise > 0 ? '+' : ''}
              {(totals.roundOffPaise / 100).toFixed(2)}
            </span>
          </div>
        )}

        <div className="pt-2 border-t border-border-default flex justify-between text-sm font-bold text-text-primary">
          <span>Grand total</span>
          <span className="font-mono text-text-primary">{formatPaiseInr(totals.grandTotalPaise)}</span>
        </div>
      </div>

      <p className="text-[11px] text-text-secondary leading-relaxed">
        In words: <span className="text-text-primary">{amountInWordsInr(totals.grandTotalPaise)}</span>
      </p>

      {missingFields.length > 0 && (
        <div className="rounded-lg bg-bg-surface-raised border border-input-border-error p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-accent-critical-critical font-semibold">
            <AlertCircle size={14} />
            <span>Missing mandatory Rule 46 fields to issue GST invoice:</span>
          </div>
          <ul className="list-disc pl-5 text-[11px] text-text-secondary space-y-0.5">
            {missingFields.map((m) => (
              <li key={m.field}>{m.label}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
