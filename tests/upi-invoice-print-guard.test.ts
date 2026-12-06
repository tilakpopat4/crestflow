import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveConfiguredUpiId,
  assertInvoiceUpiConfigured,
  UpiNotConfiguredError,
  UPI_REQUIRED_MESSAGE,
} from '../src/lib/upiQr';
import { generateOffscreenPdfBlob, printDocumentHtml } from '../src/lib/invoiceRenderer';

describe('Strict UPI ID Invoice Print & PDF Guard', () => {
  it('1. Rejects missing, placeholder, and malformed UPI IDs', () => {
    assert.equal(resolveConfiguredUpiId(null, ''), '');
    assert.equal(resolveConfiguredUpiId({ upiId: '' }, ''), '');
    assert.equal(resolveConfiguredUpiId({ upiId: 'Not specified' }, ''), '');
    assert.equal(resolveConfiguredUpiId({ upiId: 'invalid-upi' }, ''), '');
    assert.equal(resolveConfiguredUpiId({ upiId: 'user@123' }, 'bad'), '');

    assert.throws(
      () => assertInvoiceUpiConfigured({ upiId: '' }, ''),
      (err: unknown) => err instanceof UpiNotConfiguredError && err.message === UPI_REQUIRED_MESSAGE,
    );
  });

  it('2. Accepts valid profile UPI ID or valid custom UPI override', () => {
    assert.equal(resolveConfiguredUpiId({ upiId: 'creator@okicici' }, ''), 'creator@okicici');
    assert.equal(resolveConfiguredUpiId({ upiId: '' }, 'studio.pay@upi'), 'studio.pay@upi');
    assert.equal(assertInvoiceUpiConfigured({ upiId: 'creator@okicici' }), 'creator@okicici');
  });

  it('3. printDocumentHtml throws UpiNotConfiguredError when UPI ID is missing', () => {
    assert.throws(
      () => printDocumentHtml('<div>Invoice without UPI</div>', 'Invoice', ''),
      UpiNotConfiguredError,
    );
    assert.throws(
      () => printDocumentHtml('<div>Invoice without UPI</div>', 'Invoice'),
      UpiNotConfiguredError,
    );
  });

  it('4. generateOffscreenPdfBlob strictly rejects printing/PDF generation when UPI ID is unconfigured', async () => {
    await assert.rejects(
      () =>
        generateOffscreenPdfBlob({
          invoice: {
            id: 'inv_1',
            clientId: 'c_1',
            clientName: 'Acme',
            date: Date.now(),
            reels: [{ id: 'r1', title: 'Edit', quantity: 1, rate: 5000 }],
            totalAmount: 5000,
            status: 'Pending',
          },
          client: {
            id: 'c_1',
            name: 'Acme',
            email: 'acme@example.com',
            phone: '',
            defaultRate: 5000,
            createdAt: Date.now(),
          },
          profile: null,
          customUpiId: '',
        }),
      UpiNotConfiguredError,
    );
  });
});
