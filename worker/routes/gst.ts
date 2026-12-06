import { Env } from '../types';
import { getFirestoreDoc, getGoogleAccessToken, setFirestoreDoc, toFirestoreValue, fromFirestoreValue } from '../firestore';
import { requireEntitlement } from '../entitlements';
import { jsonResponse } from './subscription';
import { getGstStateByCode } from '../../src/config/gstConfig';
import {
  getIndianFinancialYear,
  isValidGstInvoiceNumber,
  isValidGstRateSlab,
  validateRule46ForIssue,
} from '../../src/shared/gstValidation';
import { calculateGstInvoiceTotals, paiseToRupees, resolveTaxMode, rupeesToPaise } from '../../src/shared/gstMath';
import { GstDocumentType } from '../../src/types/gst';

export { handleSaveGstProfile } from './gstProfile';

const ALLOWED_DOC_TYPES: ReadonlySet<string> = new Set<GstDocumentType>([
  'invoice',
  'tax_invoice',
  'bill_of_supply',
  'export_invoice',
  'credit_note',
  'debit_note',
]);

/**
 * POST /api/gst/issue-invoice (also supports /api/gst/issue-note for CN/DN)
 * Strictly validates Indian CGST Rules 46/48/49/96A & Sections 10/25/32/34,
 * allocates a gap-free per-FY invoice number inside a Firestore transaction, and locks snapshot.
 */
export async function handleIssueGstInvoice(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => null)) as Record<string, any> | null;
  if (!body || typeof body.invoiceId !== 'string' || !body.invoiceId.trim() || !body.client) {
    return jsonResponse({ error: 'Missing invoiceId or client' }, 400, request, env);
  }

  const invoicePath = `invoices/${body.invoiceId.trim()}`;
  const existingInv = await getFirestoreDoc(gate.creds, invoicePath);
  if (existingInv) {
    if (existingInv.userId && existingInv.userId !== gate.user.uid) {
      return jsonResponse({ error: 'Forbidden' }, 403, request, env);
    }
    if (existingInv.lifecycleStatus === 'issued' || existingInv.lifecycleStatus === 'cancelled') {
      return jsonResponse(
        { error: 'Issued or cancelled GST invoices are legally locked under CGST Rule 46.' },
        409,
        request,
        env,
      );
    }
  }

  const privateSettings = (await getFirestoreDoc(gate.creds, `profiles/${gate.user.uid}/private/settings`)) || {};
  const publicProfile = (await getFirestoreDoc(gate.creds, `profiles/${gate.user.uid}`)) || {};
  const regType = privateSettings.gstRegistrationType || 'unregistered';
  const isNonInr = String(body.client.currency || 'INR').toUpperCase() !== 'INR';
  const isExportUnderLut =
    regType === 'regular' &&
    (Boolean(body.isExportUnderLut) || (isNonInr && Boolean(privateSettings.lutNumber)));

  const defaultDocType: GstDocumentType = isExportUnderLut
    ? 'export_invoice'
    : regType === 'regular'
      ? 'tax_invoice'
      : regType === 'composition'
        ? 'bill_of_supply'
        : 'invoice';

  const docType = (body.documentType || defaultDocType) as GstDocumentType;
  if (!ALLOWED_DOC_TYPES.has(docType)) {
    return jsonResponse({ error: 'Invalid GST document type' }, 400, request, env);
  }

  const isNote = docType === 'credit_note' || docType === 'debit_note';
  const issueTime = Number(body.date) || Date.now();
  const posCode = isExportUnderLut
    ? '97'
    : String(body.placeOfSupplyStateCode || body.client.stateCode || privateSettings.stateCode || '').trim();

  const rawLines = Array.isArray(body.reels) ? body.reels : [];
  if (rawLines.length === 0) {
    return jsonResponse({ error: 'At least one line item is required' }, 400, request, env);
  }

  const effectiveDefaultRate = regType === 'regular' && !isExportUnderLut ? Number(privateSettings.defaultGstRate ?? 18) : 0;
  const lineInputsForValidation = rawLines.map((r: any) => ({
    title: String(r.title || ''),
    sacCode: typeof r.sacCode === 'string' ? r.sacCode : undefined,
    quantity: Number(r.quantity) || 0,
    rate: Number(r.rate) || 0,
    gstRate: regType === 'regular' && !isExportUnderLut ? Number(r.gstRate ?? effectiveDefaultRate) : 0,
  }));

  const violations = validateRule46ForIssue({
    gstProfile: privateSettings,
    client: body.client,
    placeOfSupplyStateCode: posCode,
    lines: lineInputsForValidation,
    isGstDocument: regType !== 'unregistered' || docType !== 'invoice',
    documentType: docType,
    strictCompliance: true,
    issueTimeMs: issueTime,
    originalInvoiceNumber: body.originalInvoiceNumber,
    noteReason: body.noteReason,
  });

  if (violations.length > 0) {
    return jsonResponse({ error: violations[0].label, violations }, 400, request, env);
  }

  if (isNote && body.originalInvoiceId) {
    const origDoc = await getFirestoreDoc(gate.creds, `invoices/${String(body.originalInvoiceId).trim()}`);
    if (!origDoc || origDoc.userId !== gate.user.uid) {
      return jsonResponse({ error: 'Original invoice not found for Credit/Debit Note (Section 34).' }, 404, request, env);
    }
  }

  if (regType === 'regular' && !isExportUnderLut && lineInputsForValidation.some((l) => !isValidGstRateSlab(l.gstRate))) {
    return jsonResponse({ error: 'Line GST rate must be an official slab (0%, 5%, 12%, 18%, or 28%).' }, 400, request, env);
  }

  const series = docType === 'credit_note' ? 'CN' : docType === 'debit_note' ? 'DN' : (privateSettings.invoicePrefix || 'INV').slice(0, 5);
  const fy = getIndianFinancialYear(issueTime);
  const isTaxable = regType === 'regular' && (docType === 'tax_invoice' || isNote) && !isExportUnderLut;
  const taxMode = resolveTaxMode({
    isTaxableDocument: isTaxable,
    isExportUnderLut,
    supplierStateCode: privateSettings.stateCode,
    placeOfSupplyStateCode: posCode,
  });

  const { lines: computedLines, totals } = calculateGstInvoiceTotals({
    lines: rawLines.map((r: any, idx: number) => ({
      quantity: lineInputsForValidation[idx].quantity,
      unitPricePaise: rupeesToPaise(lineInputsForValidation[idx].rate),
      discountPaise: Number(r.discountPaise) || 0,
      gstRate: lineInputsForValidation[idx].gstRate,
    })),
    taxMode,
    pricesIncludeGst: Boolean(body.pricesIncludeGst),
  });

  const mergedLines = rawLines.map((r: any, idx: number) => ({ ...r, ...computedLines[idx] }));
  const token = await getGoogleAccessToken(gate.creds);
  const baseApi = `https://firestore.googleapis.com/v1/projects/${gate.creds.project_id}/databases/(default)/documents`;
  const counterPath = `gst_counters/${gate.user.uid}_${fy}_${series}`;

  for (let attempt = 0; attempt < 4; attempt++) {
    const beginRes = await fetch(`${baseApi}:beginTransaction`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ options: { readWrite: {} } }),
    });
    const { transaction } = (await beginRes.json()) as { transaction: string };

    const counterRes = await fetch(`${baseApi}/${counterPath}?transaction=${encodeURIComponent(transaction)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    let nextSeq = 1;
    if (counterRes.ok) {
      const cDoc = (await counterRes.json()) as { fields?: Record<string, any> };
      const curr = cDoc.fields?.lastSequence ? Number(fromFirestoreValue(cDoc.fields.lastSequence)) : 0;
      nextSeq = curr + 1;
    }

    const invoiceNumber = `${series}/${fy}/${String(nextSeq).padStart(4, '0')}`.slice(0, 16);
    if (!isValidGstInvoiceNumber(invoiceNumber)) {
      return jsonResponse({ error: 'Generated invoice number exceeded 16 characters' }, 400, request, env);
    }

    const supplierSnap = {
      legalName: privateSettings.legalName || publicProfile.name || 'Freelancer',
      tradeName: privateSettings.tradeName || '',
      gstin: privateSettings.gstin || '',
      pan: privateSettings.pan || '',
      lutNumber: privateSettings.lutNumber || '',
      lutFinancialYear: privateSettings.lutFinancialYear || '',
      address: privateSettings.registeredAddress || undefined,
      stateCode: privateSettings.stateCode || '',
      stateName: privateSettings.stateName || '',
      email: publicProfile.email || '',
      phone: publicProfile.phone || '',
    };
    const clientSnap = {
      legalName: body.client.legalName || body.client.name,
      gstin: body.client.gstin || '',
      address: body.client.billingAddress || undefined,
      stateCode: body.client.stateCode || '',
      stateName: getGstStateByCode(body.client.stateCode)?.name || '',
      email: body.client.email || '',
      phone: body.client.phone || '',
    };

    const invoiceDoc = {
      ...body,
      id: body.invoiceId.trim(),
      userId: gate.user.uid,
      invoiceNumber,
      documentType: docType,
      lifecycleStatus: 'issued',
      financialYear: fy,
      sequenceNumber: nextSeq,
      date: issueTime,
      issuedAt: Date.now(),
      placeOfSupplyStateCode: posCode,
      placeOfSupplyStateName: getGstStateByCode(posCode)?.name || '',
      taxMode,
      reels: mergedLines,
      totalAmount: paiseToRupees(totals.grandTotalPaise),
      gstTotalsPaise: totals,
      gstSnapshot: { supplier: supplierSnap, client: clientSnap, lines: mergedLines, gstRegistrationType: regType },
      status: body.status || 'Pending',
    };

    const commitRes = await fetch(`${baseApi}:commit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transaction,
        writes: [
          {
            update: {
              name: `projects/${gate.creds.project_id}/databases/(default)/documents/${counterPath}`,
              fields: {
                userId: toFirestoreValue(gate.user.uid),
                financialYear: toFirestoreValue(fy),
                series: toFirestoreValue(series),
                lastSequence: toFirestoreValue(nextSeq),
                updatedAt: toFirestoreValue(Date.now()),
              },
            },
          },
          {
            update: {
              name: `projects/${gate.creds.project_id}/databases/(default)/documents/${invoicePath}`,
              fields: toFirestoreValue(invoiceDoc).mapValue.fields,
            },
          },
        ],
      }),
    });

    if (commitRes.ok) {
      return jsonResponse({ success: true, invoice: invoiceDoc }, 201, request, env);
    }
    if (commitRes.status !== 409 && commitRes.status !== 400) {
      const errTxt = await commitRes.text();
      return jsonResponse({ error: `Failed to issue invoice: ${errTxt}` }, 500, request, env);
    }
  }

  return jsonResponse({ error: 'Could not allocate invoice number due to concurrent requests. Retry.' }, 409, request, env);
}

/**
 * POST /api/gst/cancel-invoice
 * Marks an issued invoice as cancelled with reason while preserving its number and snapshot.
 */
export async function handleCancelGstInvoice(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => null)) as { invoiceId?: string; reason?: string } | null;
  if (!body?.invoiceId || !body.reason?.trim()) {
    return jsonResponse({ error: 'Invoice ID and cancellation reason are required' }, 400, request, env);
  }

  const path = `invoices/${body.invoiceId}`;
  const existing = await getFirestoreDoc(gate.creds, path);
  if (!existing || existing.userId !== gate.user.uid) {
    return jsonResponse({ error: 'Invoice not found' }, 404, request, env);
  }
  if (existing.lifecycleStatus === 'cancelled') {
    return jsonResponse({ error: 'Invoice is already cancelled' }, 400, request, env);
  }

  const updated = {
    ...existing,
    lifecycleStatus: 'cancelled',
    cancellationReason: body.reason.trim(),
    cancelledAt: Date.now(),
  };
  await setFirestoreDoc(gate.creds, path, updated);
  return jsonResponse({ success: true, invoice: updated }, 200, request, env);
}
