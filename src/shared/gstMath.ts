/**
 * Pure integer-paise GST calculation module.
 * All money values are computed in integer paise (1 INR = 100 paise) — never floating-point rupees.
 */

export type GstTaxMode = 'intra_cgst_sgst' | 'inter_igst' | 'export_lut' | 'none';

export interface GstLineInput {
  quantity: number;
  unitPricePaise: number;
  discountPaise?: number;
  gstRate: number;
}

export interface GstLineComputed {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  lineTotalPaise: number;
  gstRate: number;
}

export interface GstRateBucket {
  gstRate: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

export interface GstInvoiceTotals {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  preRoundTotalPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  byRate: GstRateBucket[];
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatPaiseInr(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function resolveTaxMode(params: {
  isTaxableDocument: boolean;
  isExportUnderLut?: boolean;
  supplierStateCode?: string;
  placeOfSupplyStateCode?: string;
}): GstTaxMode {
  if (params.isExportUnderLut) return 'export_lut';
  if (!params.isTaxableDocument) return 'none';
  if (!params.supplierStateCode || !params.placeOfSupplyStateCode) return 'intra_cgst_sgst';
  return params.supplierStateCode === params.placeOfSupplyStateCode ? 'intra_cgst_sgst' : 'inter_igst';
}

export function calculateGstLinePaise(
  input: GstLineInput,
  taxMode: GstTaxMode,
  pricesIncludeGst: boolean,
): GstLineComputed {
  const qty = Math.max(0, Math.round(input.quantity));
  const unitPaise = Math.max(0, Math.round(input.unitPricePaise));
  const discountPaise = Math.max(0, Math.round(input.discountPaise || 0));
  const grossPaise = Math.max(0, qty * unitPaise - discountPaise);
  const effectiveRate = taxMode === 'none' || taxMode === 'export_lut' ? 0 : Math.max(0, input.gstRate);

  let taxablePaise = grossPaise;
  if (pricesIncludeGst && effectiveRate > 0) {
    taxablePaise = Math.round((grossPaise * 100) / (100 + effectiveRate));
  }

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (taxMode === 'intra_cgst_sgst' && effectiveRate > 0) {
    const totalLineTax = Math.round((taxablePaise * effectiveRate) / 100);
    cgstPaise = Math.floor(totalLineTax / 2);
    sgstPaise = totalLineTax - cgstPaise;
  } else if (taxMode === 'inter_igst' && effectiveRate > 0) {
    igstPaise = Math.round((taxablePaise * effectiveRate) / 100);
  }

  const totalTaxPaise = cgstPaise + sgstPaise + igstPaise;
  return {
    taxablePaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalTaxPaise,
    lineTotalPaise: taxablePaise + totalTaxPaise,
    gstRate: effectiveRate,
  };
}

export function calculateGstInvoiceTotals(params: {
  lines: GstLineInput[];
  taxMode: GstTaxMode;
  pricesIncludeGst: boolean;
}): { lines: GstLineComputed[]; totals: GstInvoiceTotals } {
  const computedLines = params.lines.map((line) =>
    calculateGstLinePaise(line, params.taxMode, params.pricesIncludeGst),
  );

  const bucketMap = new Map<number, GstRateBucket>();
  let taxablePaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  for (const line of computedLines) {
    taxablePaise += line.taxablePaise;
    cgstPaise += line.cgstPaise;
    sgstPaise += line.sgstPaise;
    igstPaise += line.igstPaise;

    const existing = bucketMap.get(line.gstRate) || {
      gstRate: line.gstRate,
      taxablePaise: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
    };
    existing.taxablePaise += line.taxablePaise;
    existing.cgstPaise += line.cgstPaise;
    existing.sgstPaise += line.sgstPaise;
    existing.igstPaise += line.igstPaise;
    bucketMap.set(line.gstRate, existing);
  }

  const totalTaxPaise = cgstPaise + sgstPaise + igstPaise;
  const preRoundTotalPaise = taxablePaise + totalTaxPaise;
  const grandTotalPaise = Math.round(preRoundTotalPaise / 100) * 100;
  const roundOffPaise = grandTotalPaise - preRoundTotalPaise;

  return {
    lines: computedLines,
    totals: {
      taxablePaise,
      cgstPaise,
      sgstPaise,
      igstPaise,
      totalTaxPaise,
      preRoundTotalPaise,
      roundOffPaise,
      grandTotalPaise,
      byRate: Array.from(bucketMap.values()).sort((a, b) => a.gstRate - b.gstRate),
    },
  };
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const hundred = Math.floor((num % 1000) / 100);
  const rem = num % 100;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));
  return parts.join(' ');
}

/**
 * Formats integer paise in Indian Rupees & Paise words (Lakh / Crore system).
 */
export function amountInWordsInr(paise: number): string {
  const safe = Math.max(0, Math.round(paise));
  const rupees = Math.floor(safe / 100);
  const remPaise = safe % 100;
  const rupeeWords = `Rupees ${integerToIndianWords(rupees)}`;
  if (remPaise > 0) {
    return `${rupeeWords} and ${twoDigitsToWords(remPaise)} Paise Only`;
  }
  return `${rupeeWords} Only`;
}
