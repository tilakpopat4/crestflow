import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  amountInWordsInr,
  calculateGstInvoiceTotals,
  calculateGstLinePaise,
  resolveTaxMode,
  rupeesToPaise,
} from '../src/shared/gstMath';
import {
  getIndianFinancialYear,
  isValidGstInvoiceNumber,
  validateGstin,
  validateRule46ForIssue,
} from '../src/shared/gstValidation';
import { buildGstNumberingMigrationDryRun } from '../scripts/migrate-gst-numbering-dry-run';

describe('GST Billing, Validation, Tax Math & Immutability Suite', () => {
  test('1. GSTIN mod-36 validator: accepts valid GSTIN, extracts PAN/state, rejects bad checksum/length/mismatch', () => {
    // 27AAPFU0939F1ZV is a well-known valid GSTIN checksum sample
    const valid = validateGstin('27AAPFU0939F1ZV', '27');
    assert.strictEqual(valid.valid, true);
    assert.strictEqual(valid.stateCode, '27');
    assert.strictEqual(valid.pan, 'AAPFU0939F');

    const badChecksum = validateGstin('27AAPFU0939F1Z0', '27');
    assert.strictEqual(badChecksum.valid, false);
    assert.ok(badChecksum.error?.includes('checksum'));

    const stateMismatch = validateGstin('27AAPFU0939F1ZV', '24');
    assert.strictEqual(stateMismatch.valid, false);
    assert.ok(stateMismatch.error?.includes('does not match'));

    const short = validateGstin('27AAPFU0939F');
    assert.strictEqual(short.valid, false);
    assert.ok(short.error?.includes('15 characters'));
  });

  test('2. Tax math (integer paise): intra-state CGST+SGST, inter-state IGST, inclusive, mixed rates, discounts, rounding', () => {
    const intra = calculateGstLinePaise(
      { quantity: 2, unitPricePaise: rupeesToPaise(1000), discountPaise: rupeesToPaise(200), gstRate: 18 },
      'intra_cgst_sgst',
      false,
    );
    assert.strictEqual(intra.taxablePaise, 180000);
    assert.strictEqual(intra.cgstPaise, 16200);
    assert.strictEqual(intra.sgstPaise, 16200);
    assert.strictEqual(intra.igstPaise, 0);
    assert.strictEqual(intra.lineTotalPaise, 212400);

    const inter = calculateGstLinePaise(
      { quantity: 1, unitPricePaise: rupeesToPaise(5000), gstRate: 18 },
      'inter_igst',
      false,
    );
    assert.strictEqual(inter.igstPaise, 90000);
    assert.strictEqual(inter.cgstPaise, 0);

    // Inclusive reverse calculation: 11800 paise @ 18% -> 10000 taxable + 1800 tax
    const inclusive = calculateGstLinePaise(
      { quantity: 1, unitPricePaise: 11800, gstRate: 18 },
      'inter_igst',
      true,
    );
    assert.strictEqual(inclusive.taxablePaise, 10000);
    assert.strictEqual(inclusive.igstPaise, 1800);

    // Mixed rates + nearest-rupee rounding
    const mixed = calculateGstInvoiceTotals({
      lines: [
        { quantity: 1, unitPricePaise: 10000, gstRate: 5 },
        { quantity: 1, unitPricePaise: 10000, gstRate: 18 },
        { quantity: 1, unitPricePaise: 10000, gstRate: 0 },
      ],
      taxMode: 'intra_cgst_sgst',
      pricesIncludeGst: false,
    });
    assert.strictEqual(mixed.totals.byRate.length, 3);
    assert.strictEqual(mixed.totals.grandTotalPaise % 100, 0);
  });

  test('3. Amount in Indian words (Lakh / Crore + Paise)', () => {
    assert.strictEqual(amountInWordsInr(0), 'Rupees Zero Only');
    assert.strictEqual(amountInWordsInr(12500050), 'Rupees One Lakh Twenty Five Thousand and Fifty Paise Only');
    assert.strictEqual(amountInWordsInr(1000000000), 'Rupees One Crore Only');
  });

  test('4. Indian Financial Year (April 1 IST reset) & invoice number format', () => {
    // 31 March 2026 23:00 IST -> FY 25-26
    const mar31 = Date.parse('2026-03-31T17:30:00.000Z');
    // 1 April 2026 00:30 IST -> FY 26-27
    const apr01 = Date.parse('2026-03-31T19:00:00.000Z');
    assert.strictEqual(getIndianFinancialYear(mar31), '25-26');
    assert.strictEqual(getIndianFinancialYear(apr01), '26-27');
    assert.strictEqual(isValidGstInvoiceNumber('INV/25-26/0001'), true);
    assert.strictEqual(isValidGstInvoiceNumber('CN/26-27/0012'), true);
    assert.strictEqual(isValidGstInvoiceNumber('TOO-LONG-INVOICE-NUMBER-123'), false);
  });

  test('5. Rule 46 gate blocks non-INR GST invoices and missing supplier/POS fields', () => {
    const missing = validateRule46ForIssue({
      gstProfile: { gstRegistrationType: 'regular', gstin: '', legalName: '' },
      client: { id: 'c1', name: 'US Client', phone: '', email: '', currency: 'USD', defaultRate: 100, createdAt: 1 },
      placeOfSupplyStateCode: '',
      lines: [{ title: 'Edit', quantity: 1, rate: 100 }],
      isGstDocument: true,
    });
    assert.ok(missing.some((m) => m.field === 'client.currency'));
    assert.ok(missing.some((m) => m.field === 'supplier.gstin'));
    assert.ok(missing.some((m) => m.field === 'placeOfSupply'));
  });

  test('6. Dry-run migration preserves existing numbers and computes next FY sequence', () => {
    const plan = buildGstNumberingMigrationDryRun([
      { id: '1', userId: 'u1', invoiceNumber: 'CF-00003', date: Date.parse('2026-05-10T10:00:00Z') },
      { id: '2', userId: 'u1', invoiceNumber: 'CF-00001', date: Date.parse('2026-04-05T10:00:00Z') },
    ]);
    assert.strictEqual(plan.length, 1);
    assert.strictEqual(plan[0].lastSequence, 3);
    assert.strictEqual(plan[0].nextNumberPreview, 'INV/26-27/0004');
  });

  test('7. Firestore rules enforce gst_counters read-only and issued invoice immutability', () => {
    const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf-8');
    assert.ok(rules.includes('match /gst_counters/{counterId}'), 'Must protect gst_counters');
    assert.ok(rules.includes("resource.data.lifecycleStatus == 'draft'"), 'Delete/edit only allowed for drafts');
    assert.ok(rules.includes("resource.data.lifecycleStatus == 'issued'"), 'Issued invoices restrict updates to payment fields');
    assert.ok(rules.includes("hasOnly(['status', 'lastPaymentDate', 'paymentClaim', 'shareEnabled'])"));
  });

  test('8. Resolve tax mode returns none for unregistered/composition and export_lut for LUT exports', () => {
    assert.strictEqual(resolveTaxMode({ isTaxableDocument: false, supplierStateCode: '24', placeOfSupplyStateCode: '27' }), 'none');
    assert.strictEqual(resolveTaxMode({ isTaxableDocument: true, supplierStateCode: '24', placeOfSupplyStateCode: '27' }), 'inter_igst');
    assert.strictEqual(resolveTaxMode({ isTaxableDocument: true, supplierStateCode: '24', placeOfSupplyStateCode: '24' }), 'intra_cgst_sgst');
    assert.strictEqual(resolveTaxMode({ isTaxableDocument: true, isExportUnderLut: true, supplierStateCode: '24', placeOfSupplyStateCode: '97' }), 'export_lut');
  });

  test('9. Phase 2 Export under LUT computes 0% IGST and Rule 46 permits non-INR when LUT Number is set', () => {
    const exportLine = calculateGstLinePaise(
      { quantity: 1, unitPricePaise: rupeesToPaise(50000), gstRate: 18 },
      'export_lut',
      false,
    );
    assert.strictEqual(exportLine.taxablePaise, 5000000);
    assert.strictEqual(exportLine.igstPaise, 0);
    assert.strictEqual(exportLine.totalTaxPaise, 0);

    const missingWithLut = validateRule46ForIssue({
      gstProfile: {
        gstRegistrationType: 'regular',
        gstin: '27AAPFU0939F1ZV',
        legalName: 'Studio Pvt',
        stateCode: '27',
        lutNumber: 'AD270425000123A',
        registeredAddress: { line1: 'Road 1', city: 'Mumbai', pincode: '400001' },
      },
      client: { id: 'c1', name: 'US Client', phone: '', email: '', currency: 'USD', defaultRate: 100, createdAt: 1 },
      placeOfSupplyStateCode: '97',
      lines: [{ title: 'Edit', quantity: 1, rate: 100 }],
      isGstDocument: true,
    });
    assert.strictEqual(missingWithLut.length, 0);
  });
});
