import React, { useMemo, useState } from 'react';
import { Download, AlertCircle } from 'lucide-react';
import { SelectDropdown } from '../ui/SelectDropdown';
import { Invoice } from '../../types';
import { GSTR1_B2C_LARGE_THRESHOLD_INR } from '../../config/gstConfig';
import { getIndianFinancialYear } from '../../shared/gstValidation';
import { formatPaiseInr, rupeesToPaise } from '../../shared/gstMath';

const csvCell = (val: string | number | undefined | null): string => {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

const fmtDateIn = (ms: number) =>
  new Date(ms).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

interface GstReportsPageProps {
  invoices: Invoice[];
}

/**
 * GST Summary & GSTR-1 CSV export view for the freelancer's accountant.
 * Accessible for reading and CSV export even when subscription is expired.
 */
export const GstReportsPage: React.FC<GstReportsPageProps> = ({ invoices }) => {
  const availableFys = useMemo(() => {
    const set = new Set<string>([getIndianFinancialYear(Date.now())]);
    for (const inv of invoices) set.add(inv.financialYear || getIndianFinancialYear(inv.date));
    return Array.from(set).sort().reverse();
  }, [invoices]);

  const [selectedFy, setSelectedFy] = useState(availableFys[0] || getIndianFinancialYear(Date.now()));
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      if (inv.lifecycleStatus === 'cancelled' || inv.lifecycleStatus === 'draft') return false;
      const fy = inv.financialYear || getIndianFinancialYear(inv.date);
      if (fy !== selectedFy) return false;
      if (selectedMonth !== 'ALL') {
        const m = new Date(inv.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
        if (m !== selectedMonth) return false;
      }
      return true;
    });
  }, [invoices, selectedFy, selectedMonth]);

  const monthsInFy = useMemo(() => {
    const s = new Set<string>();
    for (const inv of invoices) {
      if ((inv.financialYear || getIndianFinancialYear(inv.date)) === selectedFy) {
        s.add(new Date(inv.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7));
      }
    }
    return Array.from(s).sort().reverse();
  }, [invoices, selectedFy]);

  const summary = useMemo(() => {
    let taxablePaise = 0;
    let cgstPaise = 0;
    let sgstPaise = 0;
    let igstPaise = 0;
    let cnAdjustPaise = 0;

    for (const inv of filtered) {
      const t = inv.gstTotalsPaise;
      const sign = inv.documentType === 'credit_note' ? -1 : 1;
      if (t) {
        taxablePaise += sign * t.taxablePaise;
        cgstPaise += sign * t.cgstPaise;
        sgstPaise += sign * t.sgstPaise;
        igstPaise += sign * t.igstPaise;
        if (inv.documentType === 'credit_note') cnAdjustPaise += t.grandTotalPaise;
      } else {
        taxablePaise += sign * rupeesToPaise(inv.totalAmount || 0);
      }
    }
    return { taxablePaise, cgstPaise, sgstPaise, igstPaise, cnAdjustPaise, count: filtered.length };
  }, [filtered]);

  const handleExportGstr1Csv = () => {
    // VERIFY WITH CA: B2B, B2CL (> ₹2,50,000 inter-state), B2CS, CDNR structure
    const headers = [
      'Section', 'Invoice Number', 'Date', 'Document Type', 'Reverse Charge', 'Buyer GSTIN',
      'Place of Supply', 'SAC', 'Rate %', 'Taxable Value (INR)', 'CGST (INR)', 'SGST (INR)', 'IGST (INR)', 'Invoice Total (INR)',
    ];
    const rows = [headers.map(csvCell).join(',')];

    for (const inv of filtered) {
      const buyerGstin = inv.gstSnapshot?.client?.gstin || '';
      const isInter = inv.taxMode === 'inter_igst';
      const isExport = inv.documentType === 'export_invoice' || inv.taxMode === 'export_lut';
      const totalInr = (inv.gstTotalsPaise?.grandTotalPaise ?? rupeesToPaise(inv.totalAmount || 0)) / 100;
      const section =
        isExport
          ? 'EXP-WOPAY'
          : inv.documentType === 'credit_note' || inv.documentType === 'debit_note'
            ? 'CDNR'
            : buyerGstin
              ? 'B2B'
              : isInter && totalInr > GSTR1_B2C_LARGE_THRESHOLD_INR
                ? 'B2CL'
                : 'B2CS';

      const pos = inv.placeOfSupplyStateCode ? `${inv.placeOfSupplyStateCode}-${inv.placeOfSupplyStateName || ''}` : '';
      const buckets = inv.gstTotalsPaise?.byRate || [{
        gstRate: 0,
        taxablePaise: rupeesToPaise(inv.totalAmount || 0),
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
      }];
      const sacList = Array.from(new Set(inv.reels.map((r) => r.sacCode).filter(Boolean))).join(';');

      for (const b of buckets) {
        rows.push([
          section,
          inv.invoiceNumber || inv.id,
          fmtDateIn(inv.date),
          inv.documentType || 'invoice',
          inv.reverseCharge ? 'Y' : 'N',
          buyerGstin,
          pos,
          sacList,
          b.gstRate,
          (b.taxablePaise / 100).toFixed(2),
          (b.cgstPaise / 100).toFixed(2),
          (b.sgstPaise / 100).toFixed(2),
          (b.igstPaise / 100).toFixed(2),
          totalInr.toFixed(2),
        ].map(csvCell).join(','));
      }
    }

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CrestFlow_GSTR1_FY${selectedFy}_${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl bg-bg-surface border border-border-default p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-text-primary">GST summary &amp; GSTR-1 export</h3>
          <p className="text-xs text-text-secondary">CrestFlow does not file GST returns. Share this CSV with your CA.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <SelectDropdown
            value={selectedFy}
            onChange={(val) => { setSelectedFy(val); setSelectedMonth('ALL'); }}
            showPlaceholderOption={false}
            ariaLabel="Financial year"
            className="!w-auto min-w-[108px] h-9 !py-0 bg-bg-surface-raised"
            options={availableFys.map((fy) => ({ value: fy, label: `FY ${fy}` }))}
          />
          <SelectDropdown
            value={selectedMonth}
            onChange={setSelectedMonth}
            showPlaceholderOption={false}
            ariaLabel="Month filter"
            className="!w-auto min-w-[116px] h-9 !py-0 bg-bg-surface-raised"
            options={[
              { value: 'ALL', label: 'All months' },
              ...monthsInFy.map((m) => ({ value: m, label: m })),
            ]}
          />
          <button
            type="button"
            onClick={handleExportGstr1Csv}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-bg-surface-raised hover:bg-btn-secondary-hover border border-border-default text-xs font-semibold text-text-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download size={14} />
            <span>Export GSTR-1 CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 tabular-nums">
        <div className="rounded-lg bg-bg-surface-raised border border-border-default p-3.5 flex flex-col justify-between">
          <div className="text-[11px] text-text-secondary">Taxable value</div>
          <div className="mt-1.5 text-base font-bold font-mono text-text-primary">{formatPaiseInr(summary.taxablePaise)}</div>
        </div>
        <div className="rounded-lg bg-bg-surface-raised border border-border-default p-3.5 flex flex-col justify-between">
          <div className="text-[11px] text-text-secondary">CGST</div>
          <div className="mt-1.5 text-base font-bold font-mono text-text-primary">{formatPaiseInr(summary.cgstPaise)}</div>
        </div>
        <div className="rounded-lg bg-bg-surface-raised border border-border-default p-3.5 flex flex-col justify-between">
          <div className="text-[11px] text-text-secondary">SGST</div>
          <div className="mt-1.5 text-base font-bold font-mono text-text-primary">{formatPaiseInr(summary.sgstPaise)}</div>
        </div>
        <div className="rounded-lg bg-bg-surface-raised border border-border-default p-3.5 flex flex-col justify-between">
          <div className="text-[11px] text-text-secondary">IGST</div>
          <div className="mt-1.5 text-base font-bold font-mono text-text-primary">{formatPaiseInr(summary.igstPaise)}</div>
        </div>
        <div className="rounded-lg bg-bg-surface-raised border border-border-default p-3.5 flex flex-col justify-between col-span-2 lg:col-span-1">
          <div className="text-[11px] text-text-secondary">Credit note adj. ({summary.count} docs)</div>
          <div className="mt-1.5 text-base font-bold font-mono text-text-primary">{formatPaiseInr(summary.cnAdjustPaise)}</div>
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-text-secondary">
        <AlertCircle size={13} />
        <span>CrestFlow does not file GST returns. B2CL threshold (₹2,50,000) and HSN/SAC splits should be verified with your CA.</span>
      </p>
    </div>
  );
};
