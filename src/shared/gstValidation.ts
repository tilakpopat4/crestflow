import { VALID_GST_STATE_CODES, getGstStateByCode } from '../config/gstConfig';
import { isValidSacCode } from '../config/sacCodes';
import { Client, GstAddress, UserProfilePrivate } from '../types';

const MOD36_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface GstinValidationResult {
  valid: boolean;
  normalized: string;
  stateCode?: string;
  stateName?: string;
  pan?: string;
  error?: string;
}

/**
 * Validates an Indian 15-character GSTIN including state code, embedded PAN,
 * 13th entity digit/letter, 'Z' at position 14, and mod-36 check digit.
 */
export function validateGstin(raw?: string | null, selectedStateCode?: string | null): GstinValidationResult {
  const normalized = (raw || '').trim().toUpperCase();
  if (!normalized) {
    return { valid: false, normalized: '', error: 'GSTIN is required (15 characters, e.g. 24ABCDE1234F1Z5).' };
  }
  if (normalized.length !== 15) {
    return { valid: false, normalized, error: 'GSTIN is 15 characters, e.g. 24ABCDE1234F1Z5.' };
  }
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(normalized)) {
    return { valid: false, normalized, error: 'Invalid GSTIN format. Example: 24ABCDE1234F1Z5.' };
  }

  const stateCode = normalized.slice(0, 2);
  if (!VALID_GST_STATE_CODES.has(stateCode)) {
    return { valid: false, normalized, error: `Invalid GST state code "${stateCode}" in GSTIN.` };
  }

  // Standard GSTIN mod-36 checksum verification
  let factor = 1;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const codePoint = MOD36_CHARS.indexOf(normalized[i]);
    if (codePoint === -1) {
      return { valid: false, normalized, error: 'Invalid character in GSTIN.' };
    }
    const digit = factor * codePoint;
    factor = factor === 2 ? 1 : 2;
    sum += Math.floor(digit / 36) + (digit % 36);
  }
  const checkCodePoint = (36 - (sum % 36)) % 36;
  const expectedCheckChar = MOD36_CHARS[checkCodePoint];
  if (normalized[14] !== expectedCheckChar) {
    return { valid: false, normalized, error: 'GSTIN checksum is invalid. Please re-check the 15 characters.' };
  }

  if (selectedStateCode && selectedStateCode.trim() !== stateCode) {
    return {
      valid: false,
      normalized,
      stateCode,
      error: `GSTIN state code (${stateCode}) does not match selected state (${selectedStateCode}).`,
    };
  }

  const state = getGstStateByCode(stateCode);
  return {
    valid: true,
    normalized,
    stateCode,
    stateName: state?.name,
    pan: normalized.slice(2, 12),
  };
}

/**
 * Returns Indian Financial Year label (e.g. "25-26") in IST (April 1 - March 31).
 */
export function getIndianFinancialYear(timestampMs: number = Date.now()): string {
  const istStr = new Date(timestampMs).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [yearStr, monthStr] = istStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
}

export function isValidGstInvoiceNumber(num?: string | null): boolean {
  if (!num) return false;
  const clean = num.trim();
  return clean.length >= 1 && clean.length <= 16 && /^[A-Za-z0-9/-]+$/.test(clean);
}

export interface Rule46MissingField {
  field: string;
  label: string;
  targetId?: string;
}

/**
 * Validates mandatory Rule 46 fields before issuing a GST Tax Invoice or Bill of Supply.
 */
export function validateRule46ForIssue(params: {
  gstProfile?: UserProfilePrivate | null;
  client?: Client | null;
  placeOfSupplyStateCode?: string;
  lines: Array<{ title: string; sacCode?: string; quantity: number; rate: number }>;
  isGstDocument: boolean;
}): Rule46MissingField[] {
  const missing: Rule46MissingField[] = [];
  const { gstProfile, client, placeOfSupplyStateCode, lines, isGstDocument } = params;

  if (!client) {
    missing.push({ field: 'client', label: 'Select a client', targetId: 'invoice-client-select' });
  }
  if (lines.length === 0 || lines.some((l) => !l.title.trim() || l.quantity <= 0)) {
    missing.push({ field: 'lines', label: 'Add at least one line item with description and quantity', targetId: 'invoice-lines-table' });
  }

  if (!isGstDocument) return missing;

  const regType = gstProfile?.gstRegistrationType || 'unregistered';
  if (regType !== 'unregistered') {
    if (!gstProfile?.gstin || !validateGstin(gstProfile.gstin, gstProfile.stateCode).valid) {
      missing.push({ field: 'supplier.gstin', label: 'Valid supplier GSTIN in Settings', targetId: 'gst-settings-link' });
    }
    if (!gstProfile?.legalName?.trim()) {
      missing.push({ field: 'supplier.legalName', label: 'Supplier legal name in Settings', targetId: 'gst-settings-link' });
    }
    const addr: Partial<GstAddress> = gstProfile?.registeredAddress || {};
    if (!addr.line1?.trim() || !addr.city?.trim() || !addr.pincode?.trim()) {
      missing.push({ field: 'supplier.address', label: 'Supplier registered address in Settings', targetId: 'gst-settings-link' });
    }
    if (!gstProfile?.stateCode || !VALID_GST_STATE_CODES.has(gstProfile.stateCode)) {
      missing.push({ field: 'supplier.state', label: 'Supplier state in Settings', targetId: 'gst-settings-link' });
    }
  }

  if (client) {
    const isNonInr = (client.currency || 'INR').toUpperCase() !== 'INR';
    if (isNonInr && !gstProfile?.lutNumber?.trim()) {
      missing.push({
        field: 'client.currency',
        label: 'Add your LUT Number in Settings to issue zero-rated Export Invoices for non-INR clients',
        targetId: 'gst-settings-link',
      });
    }
    if (!placeOfSupplyStateCode || !VALID_GST_STATE_CODES.has(placeOfSupplyStateCode)) {
      missing.push({ field: 'placeOfSupply', label: 'Place of supply state', targetId: 'invoice-pos-select' });
    }
    if (client.gstin?.trim() && !validateGstin(client.gstin, client.stateCode).valid) {
      missing.push({ field: 'client.gstin', label: 'Client GSTIN is invalid', targetId: 'invoice-client-select' });
    }
    if (lines.some((l) => l.sacCode && !isValidSacCode(l.sacCode))) {
      missing.push({ field: 'lines.sacCode', label: 'SAC code must be 6 digits', targetId: 'invoice-lines-table' });
    }
  }

  return missing;
}
