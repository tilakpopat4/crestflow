import { GST_RATE_SLABS, VALID_GST_STATE_CODES, getGstStateByCode } from '../config/gstConfig';
import { GstAddress, GstRegistrationType } from '../types';

const MOD36_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Official Income Tax / GSTN 4th PAN character taxpayer entity classification.
 */
export const GST_PAN_ENTITY_TYPES: Record<string, string> = {
  P: 'Individual / Sole Proprietor',
  C: 'Company (Pvt / Public Ltd)',
  H: 'Hindu Undivided Family (HUF)',
  F: 'Partnership Firm / LLP',
  A: 'Association of Persons (AOP)',
  T: 'Trust',
  B: 'Body of Individuals (BOI)',
  L: 'Local Authority',
  J: 'Artificial Juridical Person',
  G: 'Government Body',
};

export interface GstinValidationResult {
  valid: boolean;
  normalized: string;
  stateCode?: string;
  stateName?: string;
  pan?: string;
  entityTypeCode?: string;
  entityTypeLabel?: string;
  error?: string;
}

/**
 * Validates an Indian 15-character GSTIN per Section 25 CGST Act / Form GST REG-06:
 * state code, embedded PAN with official 4th-char entity code, entity count, 'Z', and mod-36 check digit.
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

  const pan = normalized.slice(2, 12);
  const entityTypeCode = pan[3];
  const entityTypeLabel = GST_PAN_ENTITY_TYPES[entityTypeCode];
  if (!entityTypeLabel) {
    return {
      valid: false,
      normalized,
      error: `Invalid PAN entity code "${entityTypeCode}" in GSTIN (must be P, C, H, F, A, T, B, L, J, or G).`,
    };
  }

  let factor = 1;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const codePoint = MOD36_CHARS.indexOf(normalized[i]);
    if (codePoint === -1) return { valid: false, normalized, error: 'Invalid character in GSTIN.' };
    const digit = factor * codePoint;
    factor = factor === 2 ? 1 : 2;
    sum += Math.floor(digit / 36) + (digit % 36);
  }
  const expectedCheckChar = MOD36_CHARS[(36 - (sum % 36)) % 36];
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
  return { valid: true, normalized, stateCode, stateName: state?.name, pan, entityTypeCode, entityTypeLabel };
}

/** Validates an Indian 6-digit postal PIN code (cannot start with 0). */
export function validateIndianPincode(raw?: string | null): { valid: boolean; normalized: string; error?: string } {
  const normalized = (raw || '').trim();
  if (!/^[1-9]\d{5}$/.test(normalized)) {
    return { valid: false, normalized, error: 'Enter a valid 6-digit Indian PIN code (cannot start with 0).' };
  }
  return { valid: true, normalized };
}

/** Returns Indian Financial Year short label (e.g. "26-27") in IST (April 1 - March 31). */
export function getIndianFinancialYear(timestampMs: number = Date.now()): string {
  const istStr = new Date(timestampMs).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [yearStr, monthStr] = istStr.split('-');
  const startYear = Number(monthStr) >= 4 ? Number(yearStr) : Number(yearStr) - 1;
  return `${String(startYear).slice(-2)}-${String(startYear + 1).slice(-2)}`;
}

/** Returns full Indian Financial Year label (e.g. "2026-27") in IST for LUT / statutory filings. */
export function getIndianFinancialYearFull(timestampMs: number = Date.now()): string {
  const istStr = new Date(timestampMs).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [yearStr, monthStr] = istStr.split('-');
  const startYear = Number(monthStr) >= 4 ? Number(yearStr) : Number(yearStr) - 1;
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}

/**
 * Validates Form GST RFD-11 Export LUT ARN (CGST Rule 96A) and current Financial Year validity.
 */
export function validateLutArn(params: {
  lutNumber?: string | null;
  supplierStateCode?: string | null;
  lutFinancialYear?: string | null;
  referenceTimeMs?: number;
  requireFinancialYear?: boolean;
}): { valid: boolean; normalized: string; normalizedFy: string; error?: string } {
  const normalized = (params.lutNumber || '').trim().toUpperCase();
  const normalizedFy = (params.lutFinancialYear || '').trim();
  if (!normalized) return { valid: true, normalized: '', normalizedFy: '' };

  if (!/^A[A-Z]\d{2}(0[1-9]|1[0-2])\d{2}\d{6}[0-9A-Z]$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      normalizedFy,
      error: 'Invalid LUT ARN format (15 chars from Form GST RFD-11, e.g. AD270426000123A).',
    };
  }
  const arnState = normalized.slice(2, 4);
  if (params.supplierStateCode && arnState !== params.supplierStateCode.trim()) {
    return {
      valid: false,
      normalized,
      normalizedFy,
      error: `LUT ARN state code (${arnState}) must match supplier GSTIN state (${params.supplierStateCode}).`,
    };
  }
  if (params.requireFinancialYear || normalizedFy) {
    const activeFy = getIndianFinancialYearFull(params.referenceTimeMs);
    if (!/^\d{4}-\d{2}$/.test(normalizedFy)) {
      return { valid: false, normalized, normalizedFy, error: `Enter LUT Financial Year in YYYY-YY format (current FY: ${activeFy}).` };
    }
    if (normalizedFy !== activeFy) {
      return {
        valid: false,
        normalized,
        normalizedFy,
        error: `LUT under Rule 96A expires March 31 each year. Active FY must be ${activeFy}.`,
      };
    }
  }
  return { valid: true, normalized, normalizedFy };
}

export function isValidGstRateSlab(rate: number): boolean {
  return (GST_RATE_SLABS as readonly number[]).includes(Number(rate));
}

export function isValidGstInvoiceNumber(num?: string | null): boolean {
  if (!num) return false;
  const clean = num.trim();
  return clean.length >= 1 && clean.length <= 16 && /^[A-Za-z0-9/-]+$/.test(clean);
}

export interface GstProfileSaveValidation {
  valid: boolean;
  error?: string;
  normalizedGstin: string;
  resolvedStateCode: string;
  pan: string;
  entityTypeLabel: string;
  effectiveDefaultRate: number;
  normalizedPrefix: string;
  normalizedLut: string;
  normalizedLutFy: string;
}

/**
 * Validates a GST profile before persisting to private settings (shared by client and Worker).
 */
export function validateGstProfileForSave(body: {
  gstRegistrationType?: GstRegistrationType;
  gstin?: string;
  legalName?: string;
  registeredAddress?: Partial<GstAddress>;
  stateCode?: string;
  defaultGstRate?: number;
  invoicePrefix?: string;
  lutNumber?: string;
  lutFinancialYear?: string;
  gstDeclarationAccepted?: boolean;
  referenceTimeMs?: number;
}): GstProfileSaveValidation {
  const regType = body.gstRegistrationType || 'unregistered';
  const baseFail = (error: string): GstProfileSaveValidation => ({
    valid: false, error, normalizedGstin: '', resolvedStateCode: '', pan: '',
    entityTypeLabel: '', effectiveDefaultRate: 0, normalizedPrefix: 'INV', normalizedLut: '', normalizedLutFy: '',
  });
  if (!['unregistered', 'regular', 'composition'].includes(regType)) {
    return baseFail('Invalid GST registration type.');
  }

  const rawPrefix = String(body.invoicePrefix || 'INV').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (!/^[A-Z0-9]{1,5}$/.test(rawPrefix)) {
    return baseFail('Invoice prefix must be 1 to 5 letters/numbers (CGST Rule 46(b)).');
  }

  if (regType === 'unregistered') {
    return {
      valid: true, normalizedGstin: '', resolvedStateCode: '', pan: '',
      entityTypeLabel: '', effectiveDefaultRate: 0, normalizedPrefix: rawPrefix, normalizedLut: '', normalizedLutFy: '',
    };
  }

  const gstinCheck = validateGstin(body.gstin, body.stateCode || undefined);
  if (!gstinCheck.valid) return baseFail(gstinCheck.error || 'Invalid GSTIN.');

  const legalName = String(body.legalName || '').trim();
  if (legalName.length < 2 || legalName.length > 160) {
    return baseFail('Legal name as per GST Registration Certificate (REG-06) is required.');
  }
  const addr = body.registeredAddress || {};
  if (!String(addr.line1 || '').trim() || !String(addr.city || '').trim()) {
    return baseFail('Complete registered business address (line 1 and city) is required under Rule 46.');
  }
  const pinCheck = validateIndianPincode(addr.pincode);
  if (!pinCheck.valid) return baseFail(pinCheck.error!);

  if (body.gstDeclarationAccepted !== true) {
    return baseFail('You must confirm the statutory CGST declaration (Section 32 & 122) before saving.');
  }

  const rawRate = Number(body.defaultGstRate ?? (regType === 'composition' ? 0 : 18));
  if (regType === 'composition') {
    if (String(body.lutNumber || '').trim()) {
      return baseFail('Composition Scheme dealers (Section 10) cannot file Export LUTs.');
    }
    return {
      valid: true, normalizedGstin: gstinCheck.normalized, resolvedStateCode: gstinCheck.stateCode!,
      pan: gstinCheck.pan!, entityTypeLabel: gstinCheck.entityTypeLabel || '',
      effectiveDefaultRate: 0, normalizedPrefix: rawPrefix, normalizedLut: '', normalizedLutFy: '',
    };
  }

  if (!isValidGstRateSlab(rawRate)) {
    return baseFail('Default GST rate must be an official Indian GST slab (0%, 5%, 12%, 18%, or 28%).');
  }

  const lutCheck = validateLutArn({
    lutNumber: body.lutNumber,
    supplierStateCode: gstinCheck.stateCode,
    lutFinancialYear: body.lutFinancialYear,
    referenceTimeMs: body.referenceTimeMs,
    requireFinancialYear: Boolean(String(body.lutNumber || '').trim()),
  });
  if (!lutCheck.valid) return baseFail(lutCheck.error!);

  return {
    valid: true, normalizedGstin: gstinCheck.normalized, resolvedStateCode: gstinCheck.stateCode!,
    pan: gstinCheck.pan!, entityTypeLabel: gstinCheck.entityTypeLabel || '',
    effectiveDefaultRate: rawRate, normalizedPrefix: rawPrefix,
    normalizedLut: lutCheck.normalized, normalizedLutFy: lutCheck.normalizedFy,
  };
}

export { validateRule46ForIssue } from './gstRule46Validation';
export type { Rule46MissingField } from './gstRule46Validation';
