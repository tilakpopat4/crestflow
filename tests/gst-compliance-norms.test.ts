import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getIndianFinancialYearFull,
  validateGstin,
  validateGstProfileForSave,
  validateIndianPincode,
  validateLutArn,
  validateRule46ForIssue,
} from '../src/shared/gstValidation';
import { isInvoiceLocked, validateInvoiceDraftForGst } from '../src/lib/gstInvoiceGuard';
import { Client, UserProfile, UserProfilePrivate } from '../src/types';

// 2026-06-15 IST -> FY 2026-27
const FY_26_27_MS = Date.parse('2026-06-15T10:00:00Z');

const VALID_REGULAR_PROFILE: UserProfilePrivate = {
  gstRegistrationType: 'regular',
  gstin: '27AAPFU0939F1ZV',
  legalName: 'Crest Studio LLP',
  stateCode: '27',
  registeredAddress: { line1: '101 Andheri West', city: 'Mumbai', pincode: '400053' },
  defaultGstRate: 18,
  invoicePrefix: 'INV',
  lutNumber: 'AD270426000123A',
  lutFinancialYear: '2026-27',
  gstDeclarationAccepted: true,
};

const VALID_COMPOSITION_PROFILE: UserProfilePrivate = {
  gstRegistrationType: 'composition',
  gstin: '27AAPFU0939F1ZV',
  legalName: 'Crest Studio LLP',
  stateCode: '27',
  registeredAddress: { line1: '101 Andheri West', city: 'Mumbai', pincode: '400053' },
  defaultGstRate: 0,
  invoicePrefix: 'BOS',
  gstDeclarationAccepted: true,
};

const IN_CLIENT_B2B: Client = {
  id: 'c-b2b',
  name: 'Acme Media Pvt Ltd',
  phone: '',
  email: 'ap@acme.in',
  currency: 'INR',
  defaultRate: 5000,
  createdAt: 1,
  stateCode: '27',
  gstin: '27AAACR5055K1Z5',
};

describe('Indian CGST Statutory Compliance & Legal Verification Suite', () => {
  test('1. GSTIN validates official 4th-char PAN entity code and rejects invalid entity letters', () => {
    const validFirm = validateGstin('27AAPFU0939F1ZV', '27');
    assert.strictEqual(validFirm.valid, true);
    assert.strictEqual(validFirm.entityTypeCode, 'F');
    assert.strictEqual(validFirm.entityTypeLabel, 'Partnership Firm / LLP');

    // Construct a GSTIN with invalid 4th PAN char 'X' (not in P,C,H,F,A,T,B,L,J,G)
    const invalidEntity = validateGstin('27AAPXU0939F1Z5', '27');
    assert.strictEqual(invalidEntity.valid, false);
    assert.ok(invalidEntity.error?.includes('PAN entity code'));
  });

  test('2. Indian PIN code validator enforces 6 digits without leading zero', () => {
    assert.strictEqual(validateIndianPincode('400053').valid, true);
    assert.strictEqual(validateIndianPincode('012345').valid, false);
    assert.strictEqual(validateIndianPincode('40005').valid, false);
    assert.strictEqual(validateIndianPincode('40005A').valid, false);
  });

  test('3. Rule 96A LUT ARN validates format, supplier state match, and active Financial Year', () => {
    assert.strictEqual(getIndianFinancialYearFull(FY_26_27_MS), '2026-27');

    const ok = validateLutArn({
      lutNumber: 'AD270426000123A',
      supplierStateCode: '27',
      lutFinancialYear: '2026-27',
      referenceTimeMs: FY_26_27_MS,
      requireFinancialYear: true,
    });
    assert.strictEqual(ok.valid, true);

    const wrongState = validateLutArn({
      lutNumber: 'AD240426000123A',
      supplierStateCode: '27',
      lutFinancialYear: '2026-27',
      referenceTimeMs: FY_26_27_MS,
      requireFinancialYear: true,
    });
    assert.strictEqual(wrongState.valid, false);
    assert.ok(wrongState.error?.includes('state code'));

    const expiredFy = validateLutArn({
      lutNumber: 'AD270425000123A',
      supplierStateCode: '27',
      lutFinancialYear: '2025-26',
      referenceTimeMs: FY_26_27_MS,
      requireFinancialYear: true,
    });
    assert.strictEqual(expiredFy.valid, false);
    assert.ok(expiredFy.error?.includes('expires March 31'));
  });

  test('4. Profile save strictly requires CGST Section 32/122 declaration, valid slabs, and blocks Composition LUT', () => {
    const noDecl = validateGstProfileForSave({
      ...VALID_REGULAR_PROFILE,
      gstDeclarationAccepted: false,
      referenceTimeMs: FY_26_27_MS,
    });
    assert.strictEqual(noDecl.valid, false);
    assert.ok(noDecl.error?.includes('declaration'));

    const badSlab = validateGstProfileForSave({
      ...VALID_REGULAR_PROFILE,
      defaultGstRate: 15,
      referenceTimeMs: FY_26_27_MS,
    });
    assert.strictEqual(badSlab.valid, false);
    assert.ok(badSlab.error?.includes('official Indian GST slab'));

    const compWithLut = validateGstProfileForSave({
      ...VALID_COMPOSITION_PROFILE,
      lutNumber: 'AD270426000123A',
      lutFinancialYear: '2026-27',
      referenceTimeMs: FY_26_27_MS,
    });
    assert.strictEqual(compWithLut.valid, false);
    assert.ok(compWithLut.error?.includes('Composition'));

    const compValid = validateGstProfileForSave({
      ...VALID_COMPOSITION_PROFILE,
      defaultGstRate: 18,
      referenceTimeMs: FY_26_27_MS,
    });
    assert.strictEqual(compValid.valid, true);
    assert.strictEqual(compValid.effectiveDefaultRate, 0);
  });

  test('5. Section 10 Composition blocks inter-state supply, Tax Invoices, and Export LUT', () => {
    const interState = validateRule46ForIssue({
      gstProfile: VALID_COMPOSITION_PROFILE,
      client: { ...IN_CLIENT_B2B, gstin: '', stateCode: '24' },
      placeOfSupplyStateCode: '24',
      lines: [{ title: 'Video edit', quantity: 1, rate: 5000, gstRate: 0 }],
      isGstDocument: true,
      documentType: 'bill_of_supply',
      strictCompliance: true,
      issueTimeMs: FY_26_27_MS,
    });
    assert.ok(interState.some((v) => v.field === 'composition.interState'));

    const taxInv = validateRule46ForIssue({
      gstProfile: VALID_COMPOSITION_PROFILE,
      client: { ...IN_CLIENT_B2B, gstin: '', stateCode: '27' },
      placeOfSupplyStateCode: '27',
      lines: [{ title: 'Video edit', quantity: 1, rate: 5000, gstRate: 0 }],
      isGstDocument: true,
      documentType: 'tax_invoice',
      strictCompliance: true,
      issueTimeMs: FY_26_27_MS,
    });
    assert.ok(taxInv.some((v) => v.field === 'composition.docType'));

    const usdExport = validateRule46ForIssue({
      gstProfile: VALID_COMPOSITION_PROFILE,
      client: { ...IN_CLIENT_B2B, gstin: '', currency: 'USD', stateCode: '97' },
      placeOfSupplyStateCode: '97',
      lines: [{ title: 'Video edit', quantity: 1, rate: 500, gstRate: 0 }],
      isGstDocument: true,
      documentType: 'bill_of_supply',
      strictCompliance: true,
      issueTimeMs: FY_26_27_MS,
    });
    assert.ok(usdExport.some((v) => v.field === 'composition.export'));
  });

  test('6. Section 25(4) blocks self-GSTIN invoicing and Notification 78/2020 enforces 6-digit SAC on B2B & >5Cr', () => {
    const selfGstin = validateRule46ForIssue({
      gstProfile: VALID_REGULAR_PROFILE,
      client: { ...IN_CLIENT_B2B, gstin: '27AAPFU0939F1ZV', stateCode: '27' },
      placeOfSupplyStateCode: '27',
      lines: [{ title: 'Edit', sacCode: '998386', quantity: 1, rate: 5000, gstRate: 18 }],
      isGstDocument: true,
      documentType: 'tax_invoice',
      strictCompliance: true,
      issueTimeMs: FY_26_27_MS,
    });
    assert.ok(selfGstin.some((v) => v.field === 'client.gstin.self'));

    const b2bMissingSac = validateRule46ForIssue({
      gstProfile: VALID_REGULAR_PROFILE,
      client: IN_CLIENT_B2B,
      placeOfSupplyStateCode: '27',
      lines: [{ title: 'Edit', quantity: 1, rate: 5000, gstRate: 18 }],
      isGstDocument: true,
      documentType: 'tax_invoice',
      strictCompliance: true,
      issueTimeMs: FY_26_27_MS,
    });
    assert.ok(b2bMissingSac.some((v) => v.field === 'lines.sacCode.required'));

    const over5CrB2cMissingSac = validateRule46ForIssue({
      gstProfile: { ...VALID_REGULAR_PROFILE, turnoverOver5CrConfirmed: true },
      client: { ...IN_CLIENT_B2B, gstin: '' },
      placeOfSupplyStateCode: '27',
      lines: [{ title: 'Edit', quantity: 1, rate: 5000, gstRate: 18 }],
      isGstDocument: true,
      documentType: 'tax_invoice',
      strictCompliance: true,
      issueTimeMs: FY_26_27_MS,
    });
    assert.ok(over5CrB2cMissingSac.some((v) => v.field === 'lines.sacCode.required'));
  });

  test('7. Section 32 blocks unregistered Tax Invoices and Section 34 requires CN/DN original invoice + reason', () => {
    const unregTax = validateRule46ForIssue({
      gstProfile: { gstRegistrationType: 'unregistered' },
      client: { ...IN_CLIENT_B2B, gstin: '' },
      placeOfSupplyStateCode: '27',
      lines: [{ title: 'Edit', quantity: 1, rate: 1000 }],
      isGstDocument: true,
      documentType: 'tax_invoice',
      strictCompliance: true,
    });
    assert.ok(unregTax.some((v) => v.field === 'supplier.regType'));

    const cnMissingRef = validateRule46ForIssue({
      gstProfile: VALID_REGULAR_PROFILE,
      client: IN_CLIENT_B2B,
      placeOfSupplyStateCode: '27',
      lines: [{ title: 'Discount adjustment', sacCode: '998386', quantity: 1, rate: 1000, gstRate: 18 }],
      isGstDocument: true,
      documentType: 'credit_note',
      strictCompliance: true,
      issueTimeMs: FY_26_27_MS,
    });
    assert.ok(cnMissingRef.some((v) => v.field === 'note.reference'));
  });

  test('8. Client guard enforces immutability and strict compliance before PDF/save', () => {
    assert.strictEqual(isInvoiceLocked({ lifecycleStatus: 'issued' }), true);
    assert.strictEqual(isInvoiceLocked({ lifecycleStatus: 'cancelled' }), true);
    assert.strictEqual(isInvoiceLocked({ lifecycleStatus: 'draft' }), false);

    const profileUnverified = {
      ...VALID_REGULAR_PROFILE,
      gstDeclarationAccepted: false,
      name: 'Creator',
      email: 'c@test.in',
      upiId: 'c@okaxis',
    } as UserProfile;

    const violations = validateInvoiceDraftForGst({
      profile: profileUnverified,
      client: IN_CLIENT_B2B,
      reels: [{ id: '1', title: 'Reel', quantity: 1, rate: 5000, sacCode: '998386', gstRate: 18 }],
      issueTimeMs: FY_26_27_MS,
    });
    assert.ok(violations.some((v) => v.field === 'supplier.declaration'));
  });
});
