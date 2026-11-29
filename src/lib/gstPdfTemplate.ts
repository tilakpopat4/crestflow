import { COMPOSITION_DECLARATION_TEXT, LUT_EXPORT_DECLARATION_TEXT } from '../config/gstConfig';
import { amountInWordsInr, formatPaiseInr, paiseToRupees, rupeesToPaise } from '../shared/gstMath';
import { Client, Invoice, Reel, UserProfile, UserProfilePrivate } from '../types';

function esc(str?: string | null): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(ms?: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function resolveDocHeading(docType?: Invoice['documentType']): string {
  switch (docType) {
    case 'tax_invoice': return 'TAX INVOICE';
    case 'bill_of_supply': return 'BILL OF SUPPLY';
    case 'export_invoice': return 'EXPORT INVOICE';
    case 'credit_note': return 'CREDIT NOTE';
    case 'debit_note': return 'DEBIT NOTE';
    default: return 'INVOICE';
  }
}

/**
 * Generates an A4 print-safe Rule 46 GST PDF HTML document (1 to 60+ lines with repeating headers).
 */
export function renderGstDocumentHtml(params: {
  invoice: Invoice;
  client?: Client;
  profile: (UserProfile & Partial<UserProfilePrivate>) | null;
  qrDataUrl?: string;
}): string {
  const { invoice, client, profile, qrDataUrl } = params;
  const snap = invoice.gstSnapshot;
  const supplier = snap?.supplier || {
    legalName: profile?.legalName || profile?.name || 'Freelancer',
    tradeName: profile?.tradeName || '',
    gstin: profile?.gstin || '',
    stateCode: profile?.stateCode || '',
    stateName: profile?.stateName || '',
    address: profile?.registeredAddress,
    email: profile?.email || '',
    phone: profile?.phone || '',
  };
  const buyer = snap?.client || {
    legalName: client?.legalName || client?.name || invoice.clientName,
    gstin: client?.gstin || '',
    stateCode: client?.stateCode || '',
    stateName: client?.stateName || '',
    address: client?.billingAddress,
    email: client?.email || '',
    phone: client?.phone || '',
  };

  const lines: Reel[] = snap?.lines?.length ? snap.lines : invoice.reels || [];
  const totals = invoice.gstTotalsPaise;
  const grandTotalPaise = totals?.grandTotalPaise ?? rupeesToPaise(invoice.totalAmount || 0);
  const taxablePaise = totals?.taxablePaise ?? grandTotalPaise;
  const isCancelled = invoice.lifecycleStatus === 'cancelled';
  const heading = resolveDocHeading(invoice.documentType);
  const isBillOfSupply = invoice.documentType === 'bill_of_supply';
  const isExport = invoice.documentType === 'export_invoice' || Boolean(invoice.isExportUnderLut);
  const isNote = invoice.documentType === 'credit_note' || invoice.documentType === 'debit_note';
  const posText = invoice.placeOfSupplyStateCode
    ? `${invoice.placeOfSupplyStateName || ''} (${invoice.placeOfSupplyStateCode})`
    : '—';

  const rowsHtml = lines
    .map((line, idx) => {
      const ratePaise = rupeesToPaise(line.rate || 0);
      const discPaise = line.discountPaise || 0;
      const lineTaxable = line.taxablePaise ?? Math.max(0, (line.quantity || 1) * ratePaise - discPaise);
      const lineTax = (line.cgstPaise || 0) + (line.sgstPaise || 0) + (line.igstPaise || 0);
      const lineTotal = line.totalPaise ?? lineTaxable + lineTax;
      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td>${esc(line.title)}</td>
          <td class="mono">${esc(line.sacCode || '—')}</td>
          <td class="num">${line.quantity || 1} ${esc(line.unit || 'nos')}</td>
          <td class="num">${formatPaiseInr(ratePaise)}</td>
          <td class="num">${discPaise > 0 ? formatPaiseInr(discPaise) : '—'}</td>
          <td class="num">${formatPaiseInr(lineTaxable)}</td>
          <td class="num">${line.gstRate ?? 0}%</td>
          <td class="num">${formatPaiseInr(lineTax)}</td>
          <td class="num strong">${formatPaiseInr(lineTotal)}</td>
        </tr>
      `;
    })
    .join('');

  const rateSummaryRows = (totals?.byRate || [])
    .map(
      (b) => `
      <tr>
        <td class="num">${b.gstRate}%</td>
        <td class="num">${formatPaiseInr(b.taxablePaise)}</td>
        <td class="num">${formatPaiseInr(b.cgstPaise)}</td>
        <td class="num">${formatPaiseInr(b.sgstPaise)}</td>
        <td class="num">${formatPaiseInr(b.igstPaise)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: 'Inter', 'Noto Sans', Arial, sans-serif; color: #0f172a; background: #fff; margin: 0; font-size: 11px; line-height: 1.45; }
    .doc { position: relative; max-width: 190mm; margin: 0 auto; }
    .watermark { position: fixed; top: 42%; left: 16%; font-size: 72px; font-weight: 800; color: rgba(220, 38, 38, 0.14); transform: rotate(-28deg); pointer-events: none; z-index: 10; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; }
    .title { font-size: 20px; font-weight: 800; letter-spacing: 0.03em; margin: 0; }
    .tag { font-size: 9px; font-weight: 700; letter-spacing: 0.08em; color: #475569; margin-top: 2px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 12px; }
    .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; }
    .box h4 { margin: 0 0 4px 0; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-variant-numeric: tabular-nums; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th { background: #f1f5f9; border-bottom: 1px solid #94a3b8; padding: 6px 5px; font-size: 9.5px; text-transform: uppercase; text-align: left; }
    td { border-bottom: 1px solid #e2e8f0; padding: 6px 5px; vertical-align: top; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .mono { font-family: monospace; }
    .strong { font-weight: 700; }
    .totals-row { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 14px; align-items: start; page-break-inside: avoid; }
    .qr-box { display: flex; align-items: center; gap: 10px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; }
    .footer { margin-top: 18px; border-top: 1px solid #cbd5e1; padding-top: 10px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 10px; color: #475569; page-break-inside: avoid; }
  </style>
</head>
<body>
  <div class="doc">
    ${isCancelled ? '<div class="watermark">CANCELLED</div>' : ''}
    <div class="top">
      <div>
        <div style="font-size: 15px; font-weight: 700;">${esc(supplier.legalName)}</div>
        ${supplier.tradeName ? `<div style="color:#475569;">${esc(supplier.tradeName)}</div>` : ''}
        ${supplier.address?.line1 ? `<div>${esc(supplier.address.line1)} ${esc(supplier.address.line2)}, ${esc(supplier.address.city)} - ${esc(supplier.address.pincode)}</div>` : ''}
        <div>State: ${esc(supplier.stateName)} (${esc(supplier.stateCode)}) ${supplier.gstin ? `· GSTIN: <span class="mono strong">${esc(supplier.gstin)}</span>` : ''}</div>
        <div>${esc(supplier.email)} ${supplier.phone ? `· ${esc(supplier.phone)}` : ''}</div>
      </div>
      <div style="text-align: right;">
        <h1 class="title">${heading}</h1>
        <div class="tag">ORIGINAL FOR RECIPIENT</div>
      </div>
    </div>

    <div class="grid2">
      <div class="box">
        <h4>Bill To</h4>
        <div class="strong">${esc(buyer.legalName)}</div>
        ${buyer.address?.line1 ? `<div>${esc(buyer.address.line1)}, ${esc(buyer.address.city)} - ${esc(buyer.address.pincode)}</div>` : ''}
        ${buyer.stateCode ? `<div>State: ${esc(buyer.stateName)} (${esc(buyer.stateCode)})</div>` : ''}
        ${buyer.gstin ? `<div>GSTIN: <span class="mono strong">${esc(buyer.gstin)}</span></div>` : ''}
      </div>
      <div class="box">
        <h4>Document Details</h4>
        <div><strong>Number:</strong> <span class="mono">${esc(invoice.invoiceNumber || invoice.id)}</span></div>
        <div><strong>Date:</strong> ${fmtDate(invoice.date)}${invoice.dueDate ? ` · <strong>Due:</strong> ${fmtDate(invoice.dueDate)}` : ''}</div>
        <div><strong>Place of Supply:</strong> ${esc(posText)}</div>
        <div><strong>Reverse Charge:</strong> ${invoice.reverseCharge ? 'Yes (Tax payable on reverse charge)' : 'No'}</div>
        ${isExport && (invoice.lutNumber || supplier.lutNumber) ? `<div><strong>LUT No.:</strong> <span class="mono">${esc(invoice.lutNumber || supplier.lutNumber)}</span></div>` : ''}
        ${invoice.irn ? `<div><strong>IRN:</strong> <span class="mono">${esc(invoice.irn)}</span></div>` : ''}
        ${invoice.ackNumber ? `<div><strong>Ack No.:</strong> <span class="mono">${esc(invoice.ackNumber)}</span></div>` : ''}
        ${invoice.eWayBillNumber ? `<div><strong>E-Way Bill:</strong> <span class="mono">${esc(invoice.eWayBillNumber)}</span></div>` : ''}
        ${isNote && invoice.originalInvoiceNumber ? `<div><strong>Original Invoice:</strong> <span class="mono">${esc(invoice.originalInvoiceNumber)}</span> (${esc(invoice.adjustmentReason)})</div>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="num">#</th>
          <th>Description</th>
          <th>SAC</th>
          <th class="num">Qty</th>
          <th class="num">Rate</th>
          <th class="num">Disc.</th>
          <th class="num">Taxable</th>
          <th class="num">GST %</th>
          <th class="num">Tax</th>
          <th class="num">Total</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div class="totals-row">
      <div>
        ${rateSummaryRows ? `
          <table>
            <thead>
              <tr><th class="num">Rate</th><th class="num">Taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">IGST</th></tr>
            </thead>
            <tbody>${rateSummaryRows}</tbody>
          </table>` : ''}
        <div style="margin-bottom: 8px;"><strong>Amount in words:</strong> ${esc(amountInWordsInr(grandTotalPaise))}</div>
        ${isBillOfSupply ? `<div style="font-size:10px; color:#334155;">${esc(COMPOSITION_DECLARATION_TEXT)}</div>` : ''}
        ${isExport ? `<div style="font-size:10px; color:#334155;">${esc(LUT_EXPORT_DECLARATION_TEXT)}</div>` : ''}
      </div>

      <div class="box">
        <div style="display:flex; justify-content:space-between;"><span>Taxable Value</span><span class="mono">${formatPaiseInr(taxablePaise)}</span></div>
        ${totals?.cgstPaise ? `<div style="display:flex; justify-content:space-between;"><span>CGST</span><span class="mono">${formatPaiseInr(totals.cgstPaise)}</span></div>` : ''}
        ${totals?.sgstPaise ? `<div style="display:flex; justify-content:space-between;"><span>SGST</span><span class="mono">${formatPaiseInr(totals.sgstPaise)}</span></div>` : ''}
        ${totals?.igstPaise ? `<div style="display:flex; justify-content:space-between;"><span>IGST</span><span class="mono">${formatPaiseInr(totals.igstPaise)}</span></div>` : ''}
        ${totals?.roundOffPaise ? `<div style="display:flex; justify-content:space-between;"><span>Round Off</span><span class="mono">${paiseToRupees(totals.roundOffPaise).toFixed(2)}</span></div>` : ''}
        <div style="display:flex; justify-content:space-between; border-top:1px solid #cbd5e1; margin-top:6px; padding-top:6px; font-size:13px;" class="strong">
          <span>Grand Total</span><span class="mono">${formatPaiseInr(grandTotalPaise)}</span>
        </div>
      </div>
    </div>

    <div class="footer">
      <div>
        ${qrDataUrl ? `<div class="qr-box"><img src="${qrDataUrl}" alt="UPI QR" style="width:74px;height:74px;" /><div><div class="strong">Scan to pay</div><div class="mono">${esc(invoice.payeeUpiId || profile?.upiId)}</div></div></div>` : ''}
        <div style="margin-top:6px;">This is a computer-generated invoice.</div>
      </div>
      <div style="text-align:right;">
        <div style="height:28px;"></div>
        <div class="strong">Authorised signatory</div>
        <div>${esc(supplier.legalName)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}
