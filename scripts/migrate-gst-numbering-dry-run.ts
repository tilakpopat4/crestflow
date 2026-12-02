/**
 * DRY-RUN ONLY: Computes initial `gst_counters/{uid}_{fy}_{series}` starting sequences
 * from existing invoices without modifying any production data or existing invoice numbers.
 */

import { getIndianFinancialYear } from '../src/shared/gstValidation';

export interface DryRunInvoiceRecord {
  id: string;
  userId: string;
  invoiceNumber?: string;
  date: number;
  documentType?: string;
}

export interface DryRunCounterPlan {
  counterId: string;
  userId: string;
  financialYear: string;
  series: string;
  lastSequence: number;
  nextNumberPreview: string;
}

export function buildGstNumberingMigrationDryRun(invoices: DryRunInvoiceRecord[]): DryRunCounterPlan[] {
  const grouped = new Map<string, DryRunInvoiceRecord[]>();

  for (const inv of invoices) {
    if (!inv.userId) continue;
    const fy = getIndianFinancialYear(inv.date || Date.now());
    const series =
      inv.documentType === 'credit_note' ? 'CN' : inv.documentType === 'debit_note' ? 'DN' : 'INV';
    const key = `${inv.userId}_${fy}_${series}`;
    const list = grouped.get(key) || [];
    list.push(inv);
    grouped.set(key, list);
  }

  const plan: DryRunCounterPlan[] = [];
  for (const [counterId, list] of grouped.entries()) {
    const [userId, financialYear, series] = counterId.split('_');
    let maxSeq = 0;
    for (const inv of list) {
      const m = (inv.invoiceNumber || '').match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
    }
    const lastSequence = Math.max(maxSeq, list.length);
    plan.push({
      counterId,
      userId,
      financialYear,
      series,
      lastSequence,
      nextNumberPreview: `${series}/${financialYear}/${String(lastSequence + 1).padStart(4, '0')}`,
    });
  }
  return plan;
}
