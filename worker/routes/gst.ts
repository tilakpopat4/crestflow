import { Env } from '../types';
import { getFirestoreDoc, getGoogleAccessToken, setFirestoreDoc, toFirestoreValue, fromFirestoreValue } from '../firestore';
import { requireEntitlement } from '../entitlements';
import { jsonResponse } from './subscription';
import { getGstStateByCode } from '../../src/config/gstConfig';
import { getIndianFinancialYear, isValidGstInvoiceNumber, validateGstin } from '../../src/shared/gstValidation';
import { calculateGstInvoiceTotals, paiseToRupees, resolveTaxMode, rupeesToPaise } from '../../src/shared/gstMath';

function maskLast4(val?: string): string {
  const clean = (val || '').trim();
  if (!clean) return 'none';
  return `***${clean.slice(-4)}`;
}

/**
 * POST /api/gst/profile
 * Validates supplier GSTIN (mod-36 + state match) and saves private GST settings with audit trail.
 */
export async function handleSaveGstProfile(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => null)) as Record<string, any> | null;
  if (!body) return jsonResponse({ error: 'Invalid JSON payload' }, 400, request, env);

  const regType = body.gstRegistrationType || 'unregistered';
  if (!['unregistered', 'regular', 'composition'].includes(regType)) {
    return jsonResponse({ error: 'Invalid GST registration type' }, 400, request, env);
  }

  let normalizedGstin = '';
  let resolvedStateCode = String(body.stateCode || '').trim();
  let pan = String(body.pan || '').trim().toUpperCase();

  if (regType !== 'unregistered') {
    const check = validateGstin(body.gstin, resolvedStateCode || undefined);
    if (!check.valid) {
      return jsonResponse({ error: check.error || 'Invalid GSTIN' }, 400, request, env);
    }
    normalizedGstin = check.normalized;
    resolvedStateCode = check.stateCode!;
    pan = check.pan!;
    const addr = body.registeredAddress || {};
    if (!String(body.legalName || '').trim() || !String(addr.line1 || '').trim() || !String(addr.city || '').trim() || !String(addr.pincode || '').trim()) {
      return jsonResponse({ error: 'Legal name and complete registered address are required' }, 400, request, env);
    }
  }

  const path = `profiles/${gate.user.uid}/private/settings`;
  const existing = (await getFirestoreDoc(gate.creds, path)) || {};
  const auditTrail = Array.isArray(existing.gstAuditTrail) ? [...existing.gstAuditTrail] : [];
  if (existing.gstin !== normalizedGstin && (existing.gstin || normalizedGstin)) {
    auditTrail.push({
      changedAt: Date.now(),
      changedByUid: gate.user.uid,
      field: 'gstin',
      oldLast4Hash: maskLast4(existing.gstin),
    });
  }

  const stateEntry = getGstStateByCode(resolvedStateCode);
  const updated = {
    ...existing,
    gstRegistrationType: regType,
    gstin: normalizedGstin,
    legalName: String(body.legalName || '').trim(),
    tradeName: String(body.tradeName || '').trim(),
    registeredAddress: {
      line1: String(body.registeredAddress?.line1 || '').trim(),
      line2: String(body.registeredAddress?.line2 || '').trim(),
      city: String(body.registeredAddress?.city || '').trim(),
      pincode: String(body.registeredAddress?.pincode || '').trim(),
    },
    stateCode: resolvedStateCode,
    stateName: stateEntry?.name || '',
    pan,
    defaultGstRate: Number(body.defaultGstRate ?? 18),
    invoicePrefix: String(body.invoicePrefix || 'INV').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'INV',
    turnoverOver5CrConfirmed: Boolean(body.turnoverOver5CrConfirmed),
    lutNumber: String(body.lutNumber || '').trim().toUpperCase(),
    lutFinancialYear: String(body.lutFinancialYear || '').trim(),
    showGstinOnPublicProfile: Boolean(body.showGstinOnPublicProfile),
    gstAuditTrail: auditTrail.slice(-25),
    updatedAt: Date.now(),
  };

  await setFirestoreDoc(gate.creds, path, updated);
  return jsonResponse({ success: true, gstProfile: updated }, 200, request, env);
}

/**
 * POST /api/gst/issue-invoice (also supports /api/gst/issue-note for CN/DN)
 * Allocates gap-free per-FY invoice number inside a Firestore transaction and freezes snapshot.
 */
export async function handleIssueGstInvoice(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => null)) as Record<string, any> | null;
  if (!body || !body.invoiceId || !body.client) {
    return jsonResponse({ error: 'Missing invoiceId or client' }, 400, request, env);
  }

  const privateSettings = (await getFirestoreDoc(gate.creds, `profiles/${gate.user.uid}/private/settings`)) || {};
  const publicProfile = (await getFirestoreDoc(gate.creds, `profiles/${gate.user.uid}`)) || {};
  const regType = privateSettings.gstRegistrationType || 'unregistered';
  const isExportUnderLut = Boolean(body.isExportUnderLut) || ((body.client.currency || 'INR').toUpperCase() !== 'INR' && regType === 'regular' && Boolean(privateSettings.lutNumber));
  const docType = body.documentType || (isExportUnderLut ? 'export_invoice' : regType === 'regular' ? 'tax_invoice' : regType === 'composition' ? 'bill_of_supply' : 'invoice');
  const isNote = docType === 'credit_note' || docType === 'debit_note';
  const series = docType === 'credit_note' ? 'CN' : docType === 'debit_note' ? 'DN' : (privateSettings.invoicePrefix || 'INV').slice(0, 5);

  const issueTime = Number(body.date) || Date.now();
  const fy = getIndianFinancialYear(issueTime);
  const posCode = isExportUnderLut ? '97' : String(body.placeOfSupplyStateCode || body.client.stateCode || privateSettings.stateCode || '');
  const isTaxable = (regType === 'regular') && (docType === 'tax_invoice' || isNote) && !isExportUnderLut;
  const taxMode = resolveTaxMode({ isTaxableDocument: isTaxable, isExportUnderLut, supplierStateCode: privateSettings.stateCode, placeOfSupplyStateCode: posCode });

  const rawLines = Array.isArray(body.reels) ? body.reels : [];
  if (rawLines.length === 0) {
    return jsonResponse({ error: 'At least one line item is required' }, 400, request, env);
  }

  const { lines: computedLines, totals } = calculateGstInvoiceTotals({
    lines: rawLines.map((r: any) => ({
      quantity: Number(r.quantity) || 0,
      unitPricePaise: rupeesToPaise(Number(r.rate) || 0),
      discountPaise: Number(r.discountPaise) || 0,
      gstRate: Number(r.gstRate ?? privateSettings.defaultGstRate ?? 18),
    })),
    taxMode,
    pricesIncludeGst: Boolean(body.pricesIncludeGst),
  });

  const mergedLines = rawLines.map((r: any, idx: number) => ({
    ...r,
    ...computedLines[idx],
  }));

  const token = await getGoogleAccessToken(gate.creds);
  const baseApi = `https://firestore.googleapis.com/v1/projects/${gate.creds.project_id}/databases/(default)/documents`;
  const counterPath = `gst_counters/${gate.user.uid}_${fy}_${series}`;
  const invoicePath = `invoices/${body.invoiceId}`;

  // Retry up to 4 times on Firestore transaction contention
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
      id: body.invoiceId,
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
      gstSnapshot: {
        supplier: supplierSnap,
        client: clientSnap,
        lines: mergedLines,
        gstRegistrationType: regType,
      },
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
