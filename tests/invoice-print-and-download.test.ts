import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { buildUpiPaymentUri, isValidUpiId } from '../src/lib/upiQr';
import { renderDocumentHtml } from '../src/lib/invoiceRenderer';
import { createInvoiceDigitalSignature, verifyInvoiceDigitalSignature } from '../src/lib/invoiceDigitalSignature';

describe('Invoice Printing & Offscreen PDF Generation Suite', () => {
  const invoiceRendererSource = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/invoiceRenderer.ts'),
    'utf-8'
  );

  test('1. printDocumentHtml has an idempotent hasPrinted guard preventing double print dialog', () => {
    // Verify hasPrinted variable exists in printDocumentHtml
    assert.match(
      invoiceRendererSource,
      /let\s+hasPrinted\s*=\s*false/,
      'printDocumentHtml must declare a hasPrinted flag'
    );

    // Verify triggerPrint checks hasPrinted and sets it immediately
    assert.match(
      invoiceRendererSource,
      /if\s*\(\s*hasPrinted\s*\)\s*return;\s*hasPrinted\s*=\s*true;/,
      'triggerPrint must return early if hasPrinted is true and immediately set it to true'
    );

    // Verify fallbackTimer is cleared when all images load
    assert.match(
      invoiceRendererSource,
      /clearTimeout\(fallbackTimer\)/,
      'fallbackTimer must be cleared when images finish loading'
    );
  });

  test('2. generateOffscreenPdfBlob positions container strictly offscreen to prevent on-screen invoice flash', () => {
    // Verify container is styled with offscreen coordinates
    assert.match(
      invoiceRendererSource,
      /container\.style\.left\s*=\s*['"]-99999px['"]/,
      'Container must be placed far offscreen at -99999px to prevent on-screen flash'
    );

    assert.match(
      invoiceRendererSource,
      /container\.style\.zIndex\s*=\s*['"]-99999['"]/,
      'Container must have negative zIndex behind the root viewport'
    );

    // Verify onclone restores positive relative position in the cloned document
    assert.match(
      invoiceRendererSource,
      /clonedContainer\.style\.left\s*=\s*['"]0px['"]/,
      'onclone must normalize coordinates inside html2canvas cloned iframe'
    );
  });

  test('3. fluid browser print CSS respects user page size and repeating table headers', () => {
    assert.doesNotMatch(
      invoiceRendererSource,
      /<table\s+style="[^"]*height:\s*100%/,
      'Invoice table must not have height: 100%'
    );
    assert.doesNotMatch(
      invoiceRendererSource,
      /@page\s*\{[^}]*size:\s*A4/i,
      '@page must not lock paper size to A4 so user can choose page size in browser print dialog'
    );
    assert.match(
      invoiceRendererSource,
      /display:\s*table-header-group/,
      'Print CSS must repeat table headers across page breaks'
    );
  });

  test('4. eliminate developer UPI ID defaults and enforce UPI VPA validation', () => {
    const invoiceTabSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/InvoiceTab.tsx'),
      'utf-8'
    );

    // Verify zero occurrences of developer personal UPI ID
    assert.doesNotMatch(
      invoiceRendererSource,
      /tilakpopat2007-1@okaxis/,
      'invoiceRenderer must never contain developer personal UPI ID'
    );
    assert.doesNotMatch(
      invoiceTabSource,
      /tilakpopat2007-1@okaxis/,
      'InvoiceTab must never contain developer personal UPI ID'
    );

    // Verify buildUpiPaymentUri returns empty string when upiId is invalid or absent
    assert.strictEqual(buildUpiPaymentUri('', 'Payee', 100), '');
    assert.strictEqual(buildUpiPaymentUri('invalid-upi', 'Payee', 100), '');
    assert.strictEqual(
      buildUpiPaymentUri('freelancer@okhdfcbank', 'Payee', 100),
      'upi://pay?pa=freelancer@okhdfcbank&pn=Payee&tn=Invoice%20Payment&am=100&cu=INR'
    );

    // Verify VPA regex validation
    assert.strictEqual(isValidUpiId('creator@bank'), true);
    assert.strictEqual(isValidUpiId('john.doe12@okaxis'), true);
    assert.strictEqual(isValidUpiId('not-a-vpa'), false);
    assert.strictEqual(isValidUpiId(''), false);
    assert.strictEqual(isValidUpiId(null), false);
  });

  test('5. monthly fixed amount invoice lists work log deliverables with fixed total', () => {
    const html = renderDocumentHtml({
      invoice: {
        id: 'inv-retainer-1',
        invoiceNumber: 'INV-105',
        date: Date.now(),
        clientId: 'c-retainer',
        clientName: 'Roots & Stories',
        reels: [{ id: 'ret-1', title: 'Monthly Fixed Amount', quantity: 1, rate: 25000 }],
        totalAmount: 25000,
        status: 'Pending',
        invoiceType: 'monthly_retainer',
        deliverables: [
          { id: 'deliv-1', title: 'Instagram Reel #1 - Brand Story', quantity: 1, date: Date.now() },
          { id: 'deliv-2', title: 'YouTube Short #2 - Product Showcase', quantity: 1, date: Date.now() }
        ]
      },
      client: {
        id: 'c-retainer',
        name: 'Roots & Stories',
        currency: 'INR',
        defaultRate: 25000,
        paymentBasis: 'monthly_retainer',
        isClosed: false
      },
      profile: null,
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30'
    });

    assert.ok(html.includes('Instagram Reel #1 - Brand Story'), 'Work log deliverable 1 must be listed');
    assert.ok(html.includes('YouTube Short #2 - Product Showcase'), 'Work log deliverable 2 must be listed');
    assert.ok(html.includes('Included'), 'Deliverables under monthly fixed amount must display Included');
    assert.ok(html.includes('25,000'), 'Total must reflect fixed monthly amount (25,000)');
  });

  test('6. Template 1 (GST) renders GST columns, CGST/SGST or IGST, and Payment Details when GST is enabled', () => {
    const baseInvoice = {
      id: 'inv-gst-1',
      invoiceNumber: 'CF-00010',
      date: Date.now(),
      clientId: 'c-gst',
      clientName: 'Acme Pvt Ltd',
      payeeUpiId: 'creator@okaxis',
      reels: [{ id: 'r1', title: 'Launch Film', quantity: 1, rate: 10000, gstRate: 18, videoUrl: 'https://crestflow.space/work/1' }],
      totalAmount: 11800,
      discountAmount: 500,
      discountDescription: 'Loyalty',
      status: 'Pending' as const,
      invoiceType: 'per_reel' as const,
    };
    const gstProfile: any = {
      name: 'Tilak Popat',
      legalName: 'Tilak Popat Studio',
      gstRegistrationType: 'regular',
      gstin: '24ABCDE1234F1Z5',
      stateCode: '24',
      defaultGstRate: 18,
      upiId: 'creator@okaxis',
    };

    const intraHtml = renderDocumentHtml({
      invoice: baseInvoice,
      client: { id: 'c-gst', name: 'Acme Pvt Ltd', defaultRate: 10000, stateCode: '24', isClosed: false },
      profile: gstProfile,
      qrDataUrl: 'data:image/png;base64,AAA',
    });
    assert.ok(intraHtml.includes('GST %'), 'GST template must include GST % column');
    assert.ok(intraHtml.includes('Tax Amt'), 'GST template must include Tax Amt column');
    assert.ok(intraHtml.includes('CGST (9%)'), 'Intra-state GST must show CGST (9%)');
    assert.ok(intraHtml.includes('SGST (9%)'), 'Intra-state GST must show SGST (9%)');
    assert.ok(intraHtml.includes('Deduction/Additional Cost'), 'Discount row must render when discount is applied');
    assert.ok(intraHtml.includes('Grand Total (Incl. GST)'), 'GST template must show Grand Total (Incl. GST)');
    assert.ok(intraHtml.includes('https://crestflow.space/work/1'), 'Deliverable link must be clickable');

    const interHtml = renderDocumentHtml({
      invoice: baseInvoice,
      client: { id: 'c-gst', name: 'Acme Pvt Ltd', defaultRate: 10000, stateCode: '27', isClosed: false },
      profile: gstProfile,
    });
    assert.ok(interHtml.includes('IGST (18%)'), 'Interstate GST must show IGST (18%)');
  });

  test('7. Template 2 (Deliverables List) omits all payment, rate, tax, and UPI details', () => {
    const html = renderDocumentHtml({
      invoice: {
        id: 'inv-deliv-1',
        invoiceNumber: 'CF-00011',
        date: Date.now(),
        clientId: 'c1',
        clientName: 'Client Co',
        reels: [{ id: 'r1', title: 'Edit #1', quantity: 1, rate: 5000, videoUrl: 'https://crestflow.space/v1' }],
        totalAmount: 5000,
        status: 'Pending',
        invoiceType: 'per_reel',
      },
      profile: { name: 'Tilak', upiId: 'creator@okaxis' } as any,
      hideFinance: true,
    });
    assert.ok(html.includes('DELIVERABLES'), 'Deliverables template heading must be DELIVERABLES');
    assert.ok(html.includes('doc#CF-00011'), 'Deliverables template must show doc# number');
    assert.ok(html.includes('Date Of Delivery / Status'), 'Deliverables template must show Date Of Delivery / Status');
    assert.ok(!html.includes('Payment Details'), 'Deliverables template must omit Payment Details');
    assert.ok(!html.includes('Grand Total'), 'Deliverables template must omit Grand Total');
    assert.ok(!html.includes('creator@okaxis'), 'Deliverables template must omit UPI ID');
  });

  test('8. Template 3 (Normal Invoice) renders non-GST invoice without GST columns', () => {
    const html = renderDocumentHtml({
      invoice: {
        id: 'inv-norm-1',
        invoiceNumber: 'CF-00012',
        date: Date.now(),
        clientId: 'c1',
        clientName: 'Client Co',
        reels: [{ id: 'r1', title: 'Edit #1', quantity: 1, rate: 5000 }],
        totalAmount: 5000,
        status: 'Pending',
        invoiceType: 'per_reel',
      },
      profile: { name: 'Tilak', gstRegistrationType: 'unregistered', upiId: 'creator@okaxis' } as any,
    });
    assert.ok(html.includes('INVOICE'), 'Normal template must show INVOICE');
    assert.ok(html.includes('Total Amount:'), 'Normal template must show Total Amount');
    assert.ok(html.includes('Grand Total:'), 'Normal template must show Grand Total');
    assert.ok(!html.includes('GST %'), 'Normal template must not show GST % column');
    assert.ok(!html.includes('Deduction/Additional Cost'), 'Discount row must be omitted when no discount/extra cost');
    assert.ok(html.includes('data-crestflow-signature-id='), 'Normal invoice must embed hidden digital signature metadata');
    assert.ok(!html.includes('Digitally Signed by'), 'Digital signature must not be visibly printed on the invoice');
    assert.ok(html.includes('N/A'), 'Items without a link must print N/A');
  });

  test('10. Resolves work log links onto invoice items and prints N/A when missing', () => {
    const html = renderDocumentHtml({
      invoice: {
        id: 'inv-work-links',
        invoiceNumber: 'CF-00100',
        date: Date.now(),
        clientId: 'c1',
        clientName: 'Client Co',
        linkedWorkItemIds: ['w1', 'w2'],
        reels: [
          { id: 'r1', title: 'Reel With Link', quantity: 1, rate: 2000 },
          { id: 'r2', title: 'Reel Without Link', quantity: 1, rate: 2000 },
        ],
        totalAmount: 4000,
        status: 'Pending',
        invoiceType: 'per_reel',
      },
      workItems: [
        { id: 'w1', clientId: 'c1', clientName: 'Client Co', description: 'Reel With Link', quantity: 1, rate: 2000, videoUrl: 'https://drive.google.com/file/d/abc', date: Date.now(), status: 'Invoiced' },
        { id: 'w2', clientId: 'c1', clientName: 'Client Co', description: 'Reel Without Link', quantity: 1, rate: 2000, videoUrl: '', date: Date.now(), status: 'Invoiced' },
      ],
      profile: { name: 'Tilak', gstRegistrationType: 'unregistered', upiId: 'creator@okaxis' } as any,
    });
    assert.ok(html.includes('https://drive.google.com/file/d/abc'), 'Work log link must be clickable in printed invoice');
    assert.ok(html.includes('N/A'), 'Item without work log link must render N/A');
  });

  test('9. Digital signature seals invoice payload and detects tampering', async () => {
    const invoice: any = {
      id: 'inv-sig-1',
      invoiceNumber: 'CF-00099',
      date: 1766400000000,
      clientId: 'c1',
      clientName: 'Client Co',
      payeeName: 'Tilak Popat',
      payeeUpiId: 'creator@okaxis',
      reels: [{ id: 'r1', title: 'Edit #1', quantity: 1, rate: 5000 }],
      totalAmount: 5000,
      status: 'Pending',
      invoiceType: 'per_reel',
    };
    const sig = await createInvoiceDigitalSignature(invoice, 'Tilak Popat');
    invoice.digitalSignature = sig;
    assert.ok(sig.signatureId.startsWith('CF-SIG-'), 'Signature ID must use CF-SIG- prefix');
    assert.strictEqual(sig.algorithm, 'SHA-256');
    assert.strictEqual(sig.digestHex.length, 64);

    const validCheck = await verifyInvoiceDigitalSignature(invoice);
    assert.strictEqual(validCheck.valid, true, 'Untampered invoice signature must verify as valid');

    const tampered = { ...invoice, totalAmount: 100 };
    const tamperedCheck = await verifyInvoiceDigitalSignature(tampered);
    assert.strictEqual(tamperedCheck.valid, false, 'Tampered invoice amount must fail signature verification');
  });
});
