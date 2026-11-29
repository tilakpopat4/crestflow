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
    <div className="rounded-xl bg-[#131318] border border-[#2A2A33] p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[#F7F7F8]">Tax &amp; Totals Summary</span>
        <span className="px-2 py-0.5 rounded bg-[#1B1B22] border border-[#2A2A33] text-[11px] font-medium text-[#A1A1AA]">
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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#1B1B22] border border-[#2A2A33] p-3 text-[#A1A1AA]">
          <span>GST is off because no GSTIN is added.</span>
          {onGoToGstSettings && (
            <button
              type="button"
              onClick={onGoToGstSettings}
              className="inline-flex items-center gap-1 text-[#F7F7F8] font-semibold hover:underline bg-transparent border-0 cursor-pointer"
            >
              <span>Add GST details</span>
              <ArrowRight size={12} />
            </button>
          )}
        </div>
      )}

      <div className="space-y-1.5 tabular-nums">
        <div className="flex justify-between text-[#A1A1AA]">
          <span>Taxable value</span>
          <span className="font-mono text-[#F7F7F8]">{formatPaiseInr(totals.taxablePaise)}</span>
        </div>

        {totals.cgstPaise > 0 && (
          <div className="flex justify-between text-[#A1A1AA]">
            <span>CGST</span>
            <span className="font-mono text-[#F7F7F8]">{formatPaiseInr(totals.cgstPaise)}</span>
          </div>
        )}
        {totals.sgstPaise > 0 && (
          <div className="flex justify-between text-[#A1A1AA]">
            <span>SGST</span>
            <span className="font-mono text-[#F7F7F8]">{formatPaiseInr(totals.sgstPaise)}</span>
          </div>
        )}
        {totals.igstPaise > 0 && (
          <div className="flex justify-between text-[#A1A1AA]">
            <span>IGST</span>
            <span className="font-mono text-[#F7F7F8]">{formatPaiseInr(totals.igstPaise)}</span>
          </div>
        )}

        {totals.roundOffPaise !== 0 && (
          <div className="flex justify-between text-[#A1A1AA]">
            <span>Round off</span>
            <span className="font-mono text-[#F7F7F8]">
              {totals.roundOffPaise > 0 ? '+' : ''}
              {(totals.roundOffPaise / 100).toFixed(2)}
            </span>
          </div>
        )}

        <div className="pt-2 border-t border-[#2A2A33] flex justify-between text-sm font-bold text-[#F7F7F8]">
          <span>Grand total</span>
          <span className="font-mono text-[#FFC145]">{formatPaiseInr(totals.grandTotalPaise)}</span>
        </div>
      </div>

      <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
        In words: <span className="text-[#F7F7F8]">{amountInWordsInr(totals.grandTotalPaise)}</span>
      </p>

      {missingFields.length > 0 && (
        <div className="rounded-lg bg-[#1B1B22] border border-[#F0607A]/50 p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-[#F0607A] font-semibold">
            <AlertCircle size={14} />
            <span>Missing mandatory Rule 46 fields to issue GST invoice:</span>
          </div>
          <ul className="list-disc pl-5 text-[11px] text-[#A1A1AA] space-y-0.5">
            {missingFields.map((m) => (
              <li key={m.field}>{m.label}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
