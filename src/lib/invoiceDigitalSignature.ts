import { Invoice } from '../types';
import { formatInvoiceNumber } from './invoiceUtils';

export interface InvoiceDigitalSignature {
  signatureId: string;
  algorithm: 'SHA-256';
  digestHex: string;
  signedAt: number;
  signedBy: string;
}

/**
 * Builds a deterministic canonical string from the invoice's legal & financial fields
 * so any tampering with amounts, line items, or parties changes the SHA-256 digest.
 */
export function buildCanonicalInvoicePayload(invoice: Invoice, signerName: string): string {
  const normalizedReels = (invoice.reels || []).map((r) => ({
    title: String(r.title || '').trim(),
    quantity: Number(r.quantity) || 1,
    rate: Number(r.rate) || 0,
    gstRate: typeof r.gstRate === 'number' ? r.gstRate : null,
  }));

  const payload = {
    id: invoice.id,
    invoiceNumber: formatInvoiceNumber(invoice),
    date: invoice.date,
    clientId: invoice.clientId,
    clientName: String(invoice.clientName || '').trim(),
    payeeName: String(signerName || invoice.payeeName || '').trim(),
    payeeUpiId: String(invoice.payeeUpiId || '').trim(),
    invoiceType: invoice.invoiceType || 'per_reel',
    totalAmount: Number(invoice.totalAmount) || 0,
    discountAmount: Number(invoice.discountAmount) || 0,
    extraCostAmount: Number(invoice.extraCostAmount) || 0,
    supplierGstin: invoice.gstSnapshot?.supplier?.gstin || '',
    clientGstin: invoice.gstSnapshot?.client?.gstin || '',
    reels: normalizedReels,
  };

  return JSON.stringify(payload);
}

/**
 * Computes a SHA-256 hex digest using Web Crypto API (supported in browsers and Node 20+).
 */
export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatSignatureId(digestHex: string): string {
  const upper = digestHex.toUpperCase();
  return `CF-SIG-${upper.slice(0, 4)}-${upper.slice(4, 8)}-${upper.slice(8, 12)}`;
}

/**
 * Creates a cryptographic SHA-256 digital signature record for an invoice.
 */
export async function createInvoiceDigitalSignature(
  invoice: Invoice,
  signerName: string
): Promise<InvoiceDigitalSignature> {
  const cleanSigner = String(signerName || invoice.payeeName || 'Freelancer').trim();
  const canonical = buildCanonicalInvoicePayload(invoice, cleanSigner);
  const digestHex = await sha256Hex(canonical);
  return {
    signatureId: formatSignatureId(digestHex),
    algorithm: 'SHA-256',
    digestHex,
    signedAt: invoice.digitalSignature?.signedAt || invoice.date || Date.now(),
    signedBy: cleanSigner,
  };
}

/**
 * Resolves the stored digital signature or computes one deterministically for legacy invoices.
 */
export async function resolveInvoiceDigitalSignature(
  invoice: Invoice,
  signerName: string
): Promise<InvoiceDigitalSignature> {
  if (invoice.digitalSignature?.digestHex && invoice.digitalSignature?.signatureId) {
    return invoice.digitalSignature;
  }
  return createInvoiceDigitalSignature(invoice, signerName);
}

/**
 * Verifies whether an invoice's stored digital signature still matches its canonical payload.
 */
export async function verifyInvoiceDigitalSignature(
  invoice: Invoice,
  signerName?: string
): Promise<{ valid: boolean; signature: InvoiceDigitalSignature }> {
  const targetSigner = invoice.digitalSignature?.signedBy || signerName || invoice.payeeName || 'Freelancer';
  const expectedDigest = await sha256Hex(buildCanonicalInvoicePayload(invoice, targetSigner));
  if (!invoice.digitalSignature?.digestHex) {
    return {
      valid: true,
      signature: {
        signatureId: formatSignatureId(expectedDigest),
        algorithm: 'SHA-256',
        digestHex: expectedDigest,
        signedAt: invoice.date || Date.now(),
        signedBy: targetSigner,
      },
    };
  }
  return {
    valid: invoice.digitalSignature.digestHex === expectedDigest,
    signature: invoice.digitalSignature,
  };
}
