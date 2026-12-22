import { Invoice, Client, UserProfile, InvoiceDeliverable, UserProfilePrivate, WorkItem } from '../types';
import { formatInvoiceNumber } from './invoiceUtils';
import { formatCurrencyAmount } from './currencyUtils';
import { isValidUpiId } from './upiQr';
import { paiseToRupees } from '../shared/gstMath';

export interface PrintTemplateParams {
  invoice: Invoice;
  client?: Client;
  profile: (UserProfile & Partial<UserProfilePrivate>) | null;
  workItems?: WorkItem[];
  dateFrom?: string;
  dateTo?: string;
  qrDataUrl?: string;
  customUpiId?: string;
  hideFinance?: boolean;
  deliverables?: InvoiceDeliverable[];
  upiAppLabel?: string;
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname.includes('.')) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function fmtDate(ms?: number | string): string {
  if (!ms) return '—';
  const d = typeof ms === 'number' ? new Date(ms) : new Date(ms);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

const LINK_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;flex-shrink:0;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;

function renderActiveLinkCell(link: string | null): string {
  if (!link) return '—';
  return `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;justify-content:center;gap:3px;color:#111111;text-decoration:underline;font-size:11px;font-weight:500;">${LINK_ICON_SVG}<span>Link</span></a>`;
}

/**
 * Returns true when the freelancer has GST enabled and filled details,
 * or when the invoice itself already carries a GST snapshot / tax invoice type.
 */
export function isGstTemplateEligible(
  profile: (UserProfile & Partial<UserProfilePrivate>) | null,
  invoice: Invoice
): boolean {
  const regType = profile?.gstRegistrationType || invoice.gstSnapshot?.gstRegistrationType;
  const hasSupplierGstin = Boolean((profile?.gstin || invoice.gstSnapshot?.supplier?.gstin || '').trim());
  const hasSupplierLegal = Boolean((profile?.legalName || invoice.gstSnapshot?.supplier?.legalName || '').trim());
  if (regType && regType !== 'unregistered' && hasSupplierGstin && hasSupplierLegal) {
    return true;
  }
  return Boolean(
    invoice.gstSnapshot &&
      invoice.gstSnapshot.gstRegistrationType !== 'unregistered' &&
      invoice.gstSnapshot.supplier?.gstin
  );
}

function resolveItems(params: PrintTemplateParams): Array<{
  title: string;
  link: string | null;
  rate: number;
  quantity: number;
  gstRate: number;
  taxAmt: number;
  dateStr: string;
  statusLabel?: string;
  isIncluded: boolean;
}> {
  const { invoice, profile, deliverables, workItems } = params;
  const workById = new Map((workItems || []).map((w) => [w.id, w]));
  const reels = invoice.reels || [];
  const deliverablesList: InvoiceDeliverable[] =
    deliverables && deliverables.length > 0
      ? deliverables
      : invoice.deliverables && invoice.deliverables.length > 0
      ? invoice.deliverables
      : [];

  const isMonthlyFixed = invoice.invoiceType === 'monthly_retainer';
  const defaultGstRate = profile?.gstRegistrationType === 'composition' ? 0 : (profile?.defaultGstRate ?? 18);
  const issueDateStr = fmtDate(invoice.date);

  if (params.hideFinance) {
    const source = deliverablesList.length > 0 ? deliverablesList : reels;
    return source.map((item: any) => {
      const linkedWork = item.workItemId ? workById.get(item.workItemId) : item.id ? workById.get(item.id) : undefined;
      return {
        title: String(item.title || 'Deliverable'),
        link: safeHref(item.videoUrl || linkedWork?.videoUrl),
        rate: 0,
        quantity: Number(item.quantity) || 1,
        gstRate: 0,
        taxAmt: 0,
        dateStr: item.date ? fmtDate(item.date) : issueDateStr,
        statusLabel: item.status || undefined,
        isIncluded: true,
      };
    });
  }

  if (isMonthlyFixed && deliverablesList.length > 0) {
    return deliverablesList.map((d) => {
      const linkedWork = d.id ? workById.get(d.id) : undefined;
      return {
        title: String(d.title || 'Deliverable'),
        link: safeHref(d.videoUrl || linkedWork?.videoUrl),
        rate: 0,
        quantity: Number(d.quantity) || 1,
        gstRate: defaultGstRate,
        taxAmt: 0,
        dateStr: d.date ? fmtDate(d.date) : issueDateStr,
        isIncluded: true,
      };
    });
  }

  const lineSource =
    reels.length > 0
      ? reels
      : [{ id: '1', title: isMonthlyFixed ? 'Monthly Fixed Amount' : 'Creative Services', quantity: 1, rate: invoice.totalAmount }];

  return lineSource.map((r: any) => {
    const linkedWork = r.workItemId ? workById.get(r.workItemId) : undefined;
    const qty = Number(r.quantity) || 1;
    const rate = Number(r.rate) || 0;
    const gstRate = typeof r.gstRate === 'number' ? r.gstRate : defaultGstRate;
    const lineTaxPaise = (r.cgstPaise || 0) + (r.sgstPaise || 0) + (r.igstPaise || 0);
    const computedTax =
      lineTaxPaise > 0
        ? paiseToRupees(lineTaxPaise)
        : Math.round(qty * rate * (gstRate / 100) * 100) / 100;
    return {
      title: String(r.title || 'Deliverable'),
      link: safeHref(r.videoUrl || linkedWork?.videoUrl),
      rate,
      quantity: qty,
      gstRate,
      taxAmt: computedTax,
      dateStr: r.date ? fmtDate(r.date) : issueDateStr,
      isIncluded: isMonthlyFixed && rate === 0,
    };
  });
}

function buildHeaderAndPartyBlock(params: {
  title: string;
  dateLabel: string;
  dateValue: string;
  docLabel: string;
  docNumber: string;
  freelancerName: string;
  freelancerContact: string;
  gstinLine?: string;
  clientName: string;
  clientContactLine: string;
  clientGstinLine?: string;
  rightMetaTop: string;
  rightMetaBottom?: string;
}): string {
  return `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:20px;">
      <div>
        <div style="font-size:28px;font-weight:900;letter-spacing:0.02em;color:#000;line-height:1.05;">${esc(params.title)}</div>
        <div style="font-size:11px;font-weight:700;color:#111;margin-top:4px;">${esc(params.dateLabel)}: <span style="font-weight:500;">${esc(params.dateValue)}</span></div>
      </div>
      <div style="text-align:right;font-size:12px;color:#111;line-height:1.5;">
        <div>Name: <strong>${esc(params.freelancerName)}</strong></div>
        <div>Contact: ${esc(params.freelancerContact)}</div>
        <div>${esc(params.docLabel)}: <strong>${esc(params.docNumber)}</strong></div>
        ${params.gstinLine ? `<div>${params.gstinLine}</div>` : ''}
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:16px;font-size:11.5px;color:#111;line-height:1.5;">
      <div>
        <div style="font-weight:700;font-size:12.5px;">${esc(params.clientName)}</div>
        <div>${esc(params.clientContactLine)}</div>
        ${params.clientGstinLine ? `<div>${params.clientGstinLine}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div>${esc(params.rightMetaTop)}</div>
        ${params.rightMetaBottom ? `<div>${esc(params.rightMetaBottom)}</div>` : ''}
      </div>
    </div>
  `;
}

function buildPaymentDetailsBlock(params: {
  payeeName: string;
  upiId: string;
  payableFormatted: string;
  qrDataUrl?: string;
  scanLabel: string;
}): string {
  return `
    <div class="payment-section" style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;margin-top:24px;break-inside:avoid;page-break-inside:avoid;">
      <div style="font-size:12px;color:#111;line-height:1.7;">
        <div style="font-size:14px;font-weight:800;margin-bottom:8px;color:#000;">Payment Details</div>
        <div>Payee's Name: <strong>${esc(params.payeeName)}</strong></div>
        <div>UPI Id / Payment Credential: <strong>${esc(params.upiId || 'Not configured')}</strong></div>
        <div>Payable Amount: <strong>${esc(params.payableFormatted)}</strong></div>
      </div>
      ${
        params.qrDataUrl
          ? `<div style="text-align:center;flex-shrink:0;">
              <img src="${params.qrDataUrl}" alt="UPI Payment QR" style="width:118px;height:118px;display:block;margin:0 auto;background:#fff;" />
              <div style="font-size:10px;color:#4b5563;margin-top:5px;">${esc(params.scanLabel)}</div>
            </div>`
          : ''
      }
    </div>
  `;
}

export function renderPrintTemplateHtml(params: PrintTemplateParams): string {
  const { invoice, client, profile } = params;
  const currency = client?.currency || 'INR';
  const fmtMoney = (amt: number) => formatCurrencyAmount(amt, currency);

  const printDateStr = fmtDate(Date.now());
  const rawInvNo = formatInvoiceNumber(invoice);
  const invNoLabel = `inv#${rawInvNo}`;
  const docNoLabel = `doc#${rawInvNo}`;

  const freelancerName = profile?.legalName || profile?.name || invoice.payeeName || 'Freelancer';
  const freelancerContact = [profile?.phone, profile?.email].filter(Boolean).join(' | ') || '—';

  const clientName = client?.legalName || client?.name || invoice.clientName || 'Client';
  const clientContactLine =
    [client?.phone, client?.email || invoice.clientEmail].filter(Boolean).join(' | ') || '—';

  const billingCycle =
    params.dateFrom && params.dateTo
      ? `${fmtDate(params.dateFrom)} – ${fmtDate(params.dateTo)}`
      : invoice.billingMonth || fmtDate(invoice.date);

  const prevPaymentStr = invoice.lastPaymentDate
    ? fmtDate(invoice.lastPaymentDate)
    : client?.lastPaymentDate
    ? fmtDate(client.lastPaymentDate)
    : '—';

  const items = resolveItems(params);

  // Template 2: Deliverables List (no payment details)
  if (params.hideFinance) {
    const header = buildHeaderAndPartyBlock({
      title: 'DELIVERABLES',
      dateLabel: 'Date',
      dateValue: printDateStr,
      docLabel: 'Doc No',
      docNumber: docNoLabel,
      freelancerName,
      freelancerContact,
      clientName,
      clientContactLine,
      rightMetaTop: `Project Duration: ${billingCycle}`,
    });

    const rows = items
      .map(
        (item, idx) => `
        <tr>
          <td style="text-align:center;width:44px;">${idx + 1}</td>
          <td style="text-align:center;">${esc(item.title)}</td>
          <td style="text-align:center;width:64px;">${renderActiveLinkCell(item.link)}</td>
          <td style="text-align:center;width:150px;">${esc(item.statusLabel ? `${item.dateStr} (${item.statusLabel})` : item.dateStr)}</td>
        </tr>`
      )
      .join('');

    return `
      <div class="print-doc">
        ${header}
        <table class="cf-print-table">
          <thead>
            <tr>
              <th style="text-align:center;width:44px;">No.</th>
              <th style="text-align:center;">Deliverable Name</th>
              <th style="text-align:center;width:64px;">Link</th>
              <th style="text-align:center;width:150px;">Date Of Delivery / Status</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  // Shared invoice payment & adjustment calculations
  const rawUpi =
    (params.customUpiId && params.customUpiId.trim()) ||
    (invoice.payeeUpiId && invoice.payeeUpiId.trim()) ||
    (profile?.upiId && profile.upiId !== 'Not specified' ? profile.upiId.trim() : '');
  const upiId = isValidUpiId(rawUpi) ? rawUpi : rawUpi;

  const discount = invoice.discountAmount || 0;
  const extraCost = invoice.extraCostAmount || 0;
  const adjustmentNet = extraCost - discount;
  const adjustmentParts: string[] = [];
  if (discount > 0) {
    adjustmentParts.push(`-${fmtMoney(discount)}${invoice.discountDescription ? ` (${invoice.discountDescription})` : ''}`);
  }
  if (extraCost > 0) {
    adjustmentParts.push(`+${fmtMoney(extraCost)}${invoice.extraCostDescription ? ` (${invoice.extraCostDescription})` : ''}`);
  }
  const hasAdjustment = discount > 0 || extraCost > 0;

  const isGst = isGstTemplateEligible(profile, invoice);
  const scanLabel = `Scan With ${params.upiAppLabel?.trim() || 'Any UPI'} App`;

  // Template 1: GST Invoice
  if (isGst) {
    const supplierGstin = profile?.gstin || invoice.gstSnapshot?.supplier?.gstin || '';
    const clientGstin = client?.gstin || invoice.gstSnapshot?.client?.gstin || '';
    const supplierState = profile?.stateCode || invoice.gstSnapshot?.supplier?.stateCode || '';
    const posState = invoice.placeOfSupplyStateCode || client?.stateCode || supplierState;
    const isInterstate = Boolean(supplierState && posState && supplierState !== posState);

    const totals = invoice.gstTotalsPaise;
    const taxableValue = totals
      ? paiseToRupees(totals.taxablePaise)
      : invoice.invoiceType === 'monthly_retainer'
      ? Math.max(0, invoice.totalAmount + discount - extraCost)
      : items.reduce((s, i) => s + i.quantity * i.rate, 0);

    const totalTaxFromLines = items.reduce((s, i) => s + i.taxAmt, 0);
    const cgstAmt = totals ? paiseToRupees(totals.cgstPaise) : isInterstate ? 0 : Math.round((totalTaxFromLines / 2) * 100) / 100;
    const sgstAmt = totals ? paiseToRupees(totals.sgstPaise) : isInterstate ? 0 : Math.round((totalTaxFromLines / 2) * 100) / 100;
    const igstAmt = totals ? paiseToRupees(totals.igstPaise) : isInterstate ? totalTaxFromLines : 0;

    const effectiveRate = items[0]?.gstRate ?? (profile?.defaultGstRate ?? 18);
    const halfRate = effectiveRate / 2;
    const grandTotal = totals
      ? paiseToRupees(totals.grandTotalPaise)
      : Math.max(0, taxableValue + cgstAmt + sgstAmt + igstAmt + adjustmentNet);

    const header = buildHeaderAndPartyBlock({
      title: 'INVOICE',
      dateLabel: 'Billing Date',
      dateValue: printDateStr,
      docLabel: 'Invoice No',
      docNumber: invNoLabel,
      freelancerName,
      freelancerContact,
      clientName,
      clientContactLine,
      rightMetaTop: `Billing Cycle: ${billingCycle}`,
      rightMetaBottom: `Previous Payment Date:${prevPaymentStr}`,
    });

    const rows = items
      .map(
        (item, idx) => `
        <tr>
          <td style="text-align:center;width:36px;">${idx + 1}</td>
          <td style="text-align:center;">${esc(item.title)}</td>
          <td style="text-align:center;width:60px;">${renderActiveLinkCell(item.link)}</td>
          <td style="text-align:center;width:82px;">${item.isIncluded ? 'Included' : esc(fmtMoney(item.rate))}</td>
          <td style="text-align:center;width:54px;">${item.gstRate}%</td>
          <td style="text-align:center;width:78px;">${esc(fmtMoney(item.taxAmt))}</td>
          <td style="text-align:center;width:96px;">${esc(item.dateStr)}</td>
        </tr>`
      )
      .join('');

    return `
      <div class="print-doc">
        ${header}
        <table class="cf-print-table">
          <thead>
            <tr>
              <th style="text-align:center;width:36px;">No.</th>
              <th style="text-align:center;">Deliverable Name</th>
              <th style="text-align:center;width:60px;">Link</th>
              <th style="text-align:center;width:82px;">Rate</th>
              <th style="text-align:center;width:54px;">GST %</th>
              <th style="text-align:center;width:78px;">Tax Amt</th>
              <th style="text-align:center;width:96px;">Date Of Delivery</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
            <tr class="summary-row"><td colspan="7" style="text-align:right;">Subtotal / Taxable Amount: <strong>${esc(fmtMoney(taxableValue))}</strong></td></tr>
            ${
              !isInterstate
                ? `<tr class="summary-row"><td colspan="7" style="text-align:right;">CGST (${halfRate}%): <strong>${esc(fmtMoney(cgstAmt))}</strong></td></tr>
                   <tr class="summary-row"><td colspan="7" style="text-align:right;">SGST (${halfRate}%): <strong>${esc(fmtMoney(sgstAmt))}</strong></td></tr>`
                : `<tr class="summary-row"><td colspan="7" style="text-align:right;">IGST (${effectiveRate}%): <strong>${esc(fmtMoney(igstAmt))}</strong></td></tr>`
            }
            ${
              hasAdjustment
                ? `<tr class="summary-row"><td colspan="7" style="text-align:right;">Deduction/Additional Cost: <strong>${esc(adjustmentParts.join(' | '))}</strong></td></tr>`
                : ''
            }
            <tr class="summary-row"><td colspan="7" style="text-align:right;font-weight:800;">Grand Total (Incl. GST): ${esc(fmtMoney(grandTotal))}</td></tr>
          </tbody>
        </table>
        ${buildPaymentDetailsBlock({
          payeeName: freelancerName,
          upiId,
          payableFormatted: fmtMoney(grandTotal),
          qrDataUrl: params.qrDataUrl,
          scanLabel,
        })}
      </div>
    `;
  }

  // Template 3: Normal Invoice (Non-GST)
  const isMonthlyFixed = invoice.invoiceType === 'monthly_retainer';
  const grandTotal = Math.max(0, invoice.totalAmount);
  const totalOfItems = isMonthlyFixed
    ? Math.max(0, grandTotal + discount - extraCost)
    : items.reduce((s, i) => s + i.quantity * i.rate, 0);

  const header = buildHeaderAndPartyBlock({
    title: 'INVOICE',
    dateLabel: 'Billing Date',
    dateValue: printDateStr,
    docLabel: 'Invoice No',
    docNumber: invNoLabel,
    freelancerName,
    freelancerContact,
    clientName,
    clientContactLine,
    rightMetaTop: `Billing Cycle: ${billingCycle}`,
    rightMetaBottom: `Previous Payment Date: ${prevPaymentStr}`,
  });

  const rows = items
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;width:40px;">${idx + 1}</td>
        <td style="text-align:center;">${esc(item.title)}</td>
        <td style="text-align:center;width:60px;">${renderActiveLinkCell(item.link)}</td>
        <td style="text-align:center;width:105px;">${item.isIncluded ? 'Included' : esc(fmtMoney(item.rate))}</td>
        <td style="text-align:center;width:115px;">${esc(item.dateStr)}</td>
      </tr>`
    )
    .join('');

  return `
    <div class="print-doc">
      ${header}
      <table class="cf-print-table">
        <thead>
          <tr>
            <th style="text-align:center;width:40px;">No.</th>
            <th style="text-align:center;">Deliverable Name</th>
            <th style="text-align:center;width:60px;">Link</th>
            <th style="text-align:center;width:105px;">Rate</th>
            <th style="text-align:center;width:115px;">Date Of Delivery</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
          <tr class="summary-row"><td colspan="5" style="text-align:right;">Total Amount: <strong>${esc(fmtMoney(totalOfItems))}</strong></td></tr>
          ${
            hasAdjustment
              ? `<tr class="summary-row"><td colspan="5" style="text-align:right;">Deduction/Additional Cost: <strong>${esc(adjustmentParts.join(' | '))}</strong></td></tr>`
              : ''
          }
          <tr class="summary-row"><td colspan="5" style="text-align:right;font-weight:800;">Grand Total: ${esc(fmtMoney(grandTotal))}</td></tr>
        </tbody>
      </table>
      ${buildPaymentDetailsBlock({
        payeeName: freelancerName,
        upiId,
        payableFormatted: fmtMoney(grandTotal),
        qrDataUrl: params.qrDataUrl,
        scanLabel,
      })}
    </div>
  `;
}
