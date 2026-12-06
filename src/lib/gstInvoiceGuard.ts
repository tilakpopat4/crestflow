import { Client, GstDocumentType, Invoice, Reel, UserProfile, UserProfilePrivate } from '../types';
import { Rule46MissingField, validateRule46ForIssue } from '../shared/gstValidation';

export const IMMUTABLE_INVOICE_MESSAGE =
  'Issued or cancelled GST invoices are legally locked under CGST Rule 46. Cancel with a reason or issue a Credit/Debit Note instead.';

/** Returns true if an invoice is legally immutable (already issued or cancelled). */
export function isInvoiceLocked(inv?: Pick<Invoice, 'lifecycleStatus'> | null): boolean {
  return inv?.lifecycleStatus === 'issued' || inv?.lifecycleStatus === 'cancelled';
}

/**
 * Validates an outgoing invoice draft for a GST-registered business against Indian CGST
 * Rules 46, 48, 49, 96A, Notification 78/2020, and Sections 10/25/32 before PDF/save.
 */
export function validateInvoiceDraftForGst(params: {
  profile?: (UserProfile & Partial<UserProfilePrivate>) | null;
  client?: Client | null;
  reels: Reel[];
  issueTimeMs?: number;
}): Rule46MissingField[] {
  const { profile, client, reels, issueTimeMs = Date.now() } = params;
  const regType = profile?.gstRegistrationType || 'unregistered';
  if (regType === 'unregistered') return [];

  const isNonInr = (client?.currency || 'INR').toUpperCase() !== 'INR';
  const isExportUnderLut = regType === 'regular' && isNonInr && Boolean(profile?.lutNumber);
  const posCode = isExportUnderLut ? '97' : (client?.stateCode || profile?.stateCode || '');
  const docType: GstDocumentType = isExportUnderLut
    ? 'export_invoice'
    : regType === 'regular'
      ? 'tax_invoice'
      : 'bill_of_supply';

  return validateRule46ForIssue({
    gstProfile: profile,
    client,
    placeOfSupplyStateCode: posCode,
    lines: reels.map((r) => ({
      title: r.title,
      sacCode: r.sacCode,
      quantity: r.quantity,
      rate: r.rate,
      gstRate: regType === 'regular' && !isExportUnderLut ? (r.gstRate ?? profile?.defaultGstRate ?? 18) : 0,
    })),
    isGstDocument: true,
    documentType: docType,
    strictCompliance: true,
    issueTimeMs,
  });
}
