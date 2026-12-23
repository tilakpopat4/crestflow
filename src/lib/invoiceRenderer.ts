import DOMPurify from 'dompurify';
import { Invoice, Client, UserProfile, UserProfilePrivate, InvoiceDeliverable, WorkItem } from '../types';
import {
  assertInvoiceUpiConfigured,
  generateUpiQrCodeDataUrl,
  isValidUpiId,
  UpiNotConfiguredError,
} from './upiQr';
import { preprocessElementStylesForPdf, replaceUnsupportedColorsWithRgb } from './pdfColorEngine';
import { formatInvoiceNumber } from './invoiceUtils';
import { renderPrintTemplateHtml } from './invoicePrintTemplates';
import { resolveInvoiceDigitalSignature, type InvoiceDigitalSignature } from './invoiceDigitalSignature';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderDocumentHtml(params: {
  invoice: Invoice;
  client?: Client;
  profile: UserProfile | null;
  workItems?: WorkItem[];
  dateFrom?: string;
  dateTo?: string;
  qrDataUrl?: string;
  customUpiId?: string;
  hideFinance?: boolean;
  deliverables?: InvoiceDeliverable[];
  upiAppLabel?: string;
  digitalSignature?: InvoiceDigitalSignature;
}): string {
  return renderPrintTemplateHtml(params);
}

export async function printInvoiceInBrowser(params: {
  invoice: Invoice;
  client?: Client;
  profile: UserProfile | null;
  workItems?: WorkItem[];
  dateFrom?: string;
  dateTo?: string;
  customUpiId?: string;
  hideFinance?: boolean;
  deliverables?: InvoiceDeliverable[];
  upiAppLabel?: string;
}): Promise<void> {
  const isDeliverablesOnly = Boolean(params.hideFinance);
  let upiId = '';
  let qrDataUrl = '';
  let digitalSignature: InvoiceDigitalSignature | undefined;
  if (!isDeliverablesOnly) {
    upiId = assertInvoiceUpiConfigured(params.profile, params.customUpiId);
    const senderName = (params.profile as (UserProfile & Partial<UserProfilePrivate>) | null)?.legalName || params.profile?.name || params.invoice.payeeName || 'Freelancer';
    const grandTotal = Math.max(0, params.invoice.totalAmount);
    const invNo = formatInvoiceNumber(params.invoice);
    digitalSignature = await resolveInvoiceDigitalSignature(params.invoice, senderName);
    try {
      const res = await generateUpiQrCodeDataUrl(upiId, senderName, grandTotal, `Payment for Invoice ${invNo}`);
      if (res?.pngDataUrl) qrDataUrl = res.pngDataUrl;
    } catch (err) {
      console.warn('QR DataURL generation for browser print failed:', err);
    }
  }

  const rawHtml = renderDocumentHtml({ ...params, qrDataUrl, digitalSignature });
  const sanitized = DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: [
      'style',
      'target',
      'rel',
      'colspan',
      'data-crestflow-signature-id',
      'data-crestflow-signature-algorithm',
      'data-crestflow-signature-digest',
      'data-crestflow-signed-by',
      'data-crestflow-signed-at',
    ],
  });
  const docTitle = isDeliverablesOnly
    ? `Deliverables_${formatInvoiceNumber(params.invoice)}_${params.invoice.clientName || 'Client'}`
    : `Invoice_${formatInvoiceNumber(params.invoice)}_${params.invoice.clientName || 'Client'}`;

  printDocumentHtml(sanitized, docTitle, isDeliverablesOnly ? undefined : upiId, {
    allowWithoutUpi: isDeliverablesOnly,
    digitalSignature,
  });
}

export function printDocumentHtml(
  htmlContent: string,
  documentTitle: string = 'Invoice',
  configuredUpiId?: string | null,
  options?: { allowWithoutUpi?: boolean; digitalSignature?: InvoiceDigitalSignature }
) {
  const allowWithoutUpi = Boolean(options?.allowWithoutUpi);
  if (!allowWithoutUpi) {
    const hasValidUpi =
      configuredUpiId !== undefined
        ? isValidUpiId(configuredUpiId)
        : htmlContent.includes('UPI Id / Payment Credential:') || htmlContent.includes('UPI ID:');
    if (!hasValidUpi) {
      throw new UpiNotConfiguredError();
    }
  }

  const printIframe = document.createElement('iframe');
  printIframe.style.position = 'fixed';
  printIframe.style.right = '0';
  printIframe.style.bottom = '0';
  printIframe.style.width = '0';
  printIframe.style.height = '0';
  printIframe.style.border = '0';
  document.body.appendChild(printIframe);

  const doc = printIframe.contentWindow?.document;
  if (!doc) {
    window.print();
    return;
  }

  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${escapeHtml(documentTitle)}</title>
        <meta charset="utf-8" />
        ${
          options?.digitalSignature
            ? `<meta name="crestflow-signature-id" content="${escapeHtml(options.digitalSignature.signatureId)}" />
               <meta name="crestflow-signature-algorithm" content="${escapeHtml(options.digitalSignature.algorithm)}" />
               <meta name="crestflow-signature-digest" content="${escapeHtml(options.digitalSignature.digestHex)}" />
               <meta name="crestflow-signed-by" content="${escapeHtml(options.digitalSignature.signedBy)}" />
               <meta name="crestflow-signed-at" content="${escapeHtml(options.digitalSignature.signedAt)}" />`
            : ''
        }
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
        <style>
          @page {
            margin: 12mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
            color: #111827;
          }
          .print-doc {
            width: 100%;
            max-width: 100%;
            margin: 0 auto;
          }
          .cf-print-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11.5px;
            font-variant-numeric: tabular-nums;
          }
          .cf-print-table thead {
            display: table-header-group;
          }
          .cf-print-table tr {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .cf-print-table th {
            background: #d9d9d9;
            color: #111827;
            font-weight: 700;
            padding: 8px 8px;
            border-top: 1px solid #a3a3a3;
            border-bottom: 1px solid #a3a3a3;
          }
          .cf-print-table td {
            padding: 8px 8px;
            border-bottom: 1px solid #d1d5db;
            color: #111827;
            vertical-align: middle;
          }
          .cf-print-table tr.summary-row td {
            padding: 6px 10px;
            border-bottom: 1px solid #d1d5db;
            font-size: 11.5px;
          }
        </style>
      </head>
      <body>
        ${htmlContent}
      </body>
    </html>
  `);
  doc.close();

  let hasPrinted = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  const triggerPrint = () => {
    if (hasPrinted) return;
    hasPrinted = true;
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    try {
      printIframe.contentWindow?.focus();
      printIframe.contentWindow?.print();
    } catch (err) {
      console.warn('Print iframe trigger error:', err);
    } finally {
      setTimeout(() => {
        if (document.body.contains(printIframe)) {
          document.body.removeChild(printIframe);
        }
      }, 2000);
    }
  };

  const images = Array.from(doc.images || []);
  if (images.length === 0) {
    fallbackTimer = setTimeout(triggerPrint, 350);
  } else {
    let loaded = 0;
    const checkAllLoaded = () => {
      loaded++;
      if (loaded >= images.length) {
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        setTimeout(triggerPrint, 150);
      }
    };
    images.forEach(img => {
      if (img.complete) {
        checkAllLoaded();
      } else {
        img.onload = checkAllLoaded;
        img.onerror = checkAllLoaded;
      }
    });
    // Fallback timer in case an external image fails to trigger onload/onerror
    fallbackTimer = setTimeout(triggerPrint, 1500);
  }
}

export async function generateOffscreenPdfBlob(params: {
  invoice: Invoice;
  client?: Client;
  profile: UserProfile | null;
  workItems?: WorkItem[];
  dateFrom?: string;
  dateTo?: string;
  qrCodeUrl?: string;
  customUpiId?: string;
  hideFinance?: boolean;
  deliverables?: InvoiceDeliverable[];
}): Promise<Blob> {
  const isDeliverablesOnly = Boolean(params.hideFinance);
  const upiId = isDeliverablesOnly ? '' : assertInvoiceUpiConfigured(params.profile, params.customUpiId);

  const container = document.createElement('div');
  container.setAttribute('data-offscreen-pdf-container', 'true');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0px';
  container.style.zIndex = '-99999';
  container.style.width = '794px';
  container.style.backgroundColor = '#ffffff';
  container.style.color = '#0f172a';
  container.style.boxSizing = 'border-box';
  container.style.padding = '0px';
  container.style.fontFamily = 'Inter, system-ui, -apple-system, sans-serif';
  container.style.opacity = '1';
  container.style.visibility = 'visible';
  container.style.pointerEvents = 'none';

  const senderName = (params.profile as (UserProfile & Partial<UserProfilePrivate>) | null)?.legalName || params.profile?.name || params.invoice.payeeName || 'Freelancer';

  const grandTotal = Math.max(0, params.invoice.totalAmount);
  const invNo = formatInvoiceNumber(params.invoice);
  const transactionNote = `Payment for Invoice ${invNo}`;

  let qrDataUrl = '';
  let digitalSignature: InvoiceDigitalSignature | undefined;
  if (!isDeliverablesOnly) {
    digitalSignature = await resolveInvoiceDigitalSignature(params.invoice, senderName);
    if (upiId) {
      try {
        const res = await generateUpiQrCodeDataUrl(upiId, senderName, grandTotal, transactionNote);
        if (res && res.pngDataUrl) {
          qrDataUrl = res.pngDataUrl;
        }
      } catch (e) {
        console.warn('QR DataURL generation for offscreen PDF failed:', e);
      }
    }
  }

  const rawHtml = renderDocumentHtml({
    ...params,
    qrDataUrl,
    digitalSignature,
  });
  container.innerHTML = DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: [
      'style',
      'target',
      'rel',
      'colspan',
      'data-crestflow-signature-id',
      'data-crestflow-signature-algorithm',
      'data-crestflow-signature-digest',
      'data-crestflow-signed-by',
      'data-crestflow-signed-at',
    ],
  });

  document.body.appendChild(container);

  // Ensure all images (if any) and fonts are fully decoded and rendered
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(async (img) => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        } else if (!img.complete) {
          await new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve;
          });
        }
      } catch (err) {
        if (!img.complete) {
          await new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve;
          });
        }
      }
    })
  );

  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch (e) {
      // ignore
    }
  }

  // Pause to allow DOM repaint
  await new Promise(r => setTimeout(r, 200));

  const restoreStyles = preprocessElementStylesForPdf(container);

  // Helper: patch all stylesheets in the cloned document to remove oklch/oklab/color() functions
  function patchClonedDocumentStylesheets(clonedDoc: Document) {
    try {
      const sheets = Array.from(clonedDoc.styleSheets);
      for (const sheet of sheets) {
        let rules: CSSRuleList | null = null;
        try { rules = sheet.cssRules; } catch (e) { continue; }
        if (!rules) continue;
        for (let i = 0; i < rules.length; i++) {
          const rule = rules[i];
          try {
            if (rule instanceof CSSStyleRule || rule instanceof CSSKeyframeRule) {
              const style = (rule as any).style as CSSStyleDeclaration;
              if (!style) continue;
              for (let j = 0; j < style.length; j++) {
                const prop = style[j];
                const val = style.getPropertyValue(prop);
                if (val && (val.includes('oklch') || val.includes('oklab') || val.includes('color('))) {
                  const converted = replaceUnsupportedColorsWithRgb(val);
                  if (converted !== val) {
                    style.setProperty(prop, converted, style.getPropertyPriority(prop));
                  }
                }
              }
            } else if (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule || (rule as any).cssRules) {
              const innerRules = (rule as any).cssRules as CSSRuleList;
              if (innerRules) {
                for (let k = 0; k < innerRules.length; k++) {
                  const inner = innerRules[k];
                  const style = (inner as any).style as CSSStyleDeclaration;
                  if (!style) continue;
                  for (let j = 0; j < style.length; j++) {
                    const prop = style[j];
                    const val = style.getPropertyValue(prop);
                    if (val && (val.includes('oklch') || val.includes('oklab') || val.includes('color('))) {
                      const converted = replaceUnsupportedColorsWithRgb(val);
                      if (converted !== val) {
                        style.setProperty(prop, converted, style.getPropertyPriority(prop));
                      }
                    }
                  }
                }
              }
            }
          } catch (e) {
            // Some rules may throw (e.g. cross-origin), skip
          }
        }
      }
    } catch (err) {
      console.warn('patchClonedDocumentStylesheets failed:', err);
    }
  }

  try {
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);

    const pageElements = Array.from(container.querySelectorAll<HTMLElement>('.pdf-page'));
    const elementsToRender = pageElements.length > 0 ? pageElements : [container];

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    if (digitalSignature) {
      pdf.setProperties({
        title: `${invNo} - ${params.invoice.clientName}`,
        subject: 'Digitally Signed CrestFlow Invoice',
        author: digitalSignature.signedBy,
        keywords: `SignatureID=${digitalSignature.signatureId};Algorithm=${digitalSignature.algorithm};Digest=${digitalSignature.digestHex}`,
        creator: 'CrestFlow',
      });
    }

    const pdfWidth = pdf.internal.pageSize.getWidth(); // 210 mm
    const pdfHeight = pdf.internal.pageSize.getHeight(); // 297 mm
    const a4HeightPx = 1123;

    for (let i = 0; i < elementsToRender.length; i++) {
      const el = elementsToRender[i];
      const fullHeightPx = Math.max(a4HeightPx, el.scrollHeight || a4HeightPx);
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: 794,
        height: fullHeightPx,
        logging: false,
        onclone: (clonedDoc: Document, clonedElement: HTMLElement) => {
          const clonedContainer = (clonedElement.closest('[data-offscreen-pdf-container]') as HTMLElement) || clonedElement.parentElement;
          if (clonedContainer) {
            clonedContainer.style.position = 'static';
            clonedContainer.style.left = '0px';
            clonedContainer.style.top = '0px';
          }
          clonedElement.style.position = 'relative';
          clonedElement.style.left = '0px';
          clonedElement.style.top = '0px';

          patchClonedDocumentStylesheets(clonedDoc);
          preprocessElementStylesForPdf(clonedElement);
        }
      });

      const elRect = el.getBoundingClientRect();
      const scaleX = pdfWidth / (el.offsetWidth || 794);
      const scaleY = pdfHeight / a4HeightPx;
      const linkElements = Array.from(el.querySelectorAll<HTMLAnchorElement>('a[href]'));
      const totalSlices = Math.max(1, Math.ceil(fullHeightPx / a4HeightPx));

      for (let sliceIdx = 0; sliceIdx < totalSlices; sliceIdx++) {
        if (i > 0 || sliceIdx > 0) {
          pdf.addPage();
        }
        const sliceTopPx = sliceIdx * a4HeightPx;
        const sliceHeightPx = Math.min(a4HeightPx, fullHeightPx - sliceTopPx);

        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = Math.round(a4HeightPx * 2);
        const ctx = sliceCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          ctx.drawImage(
            canvas,
            0,
            Math.round(sliceTopPx * 2),
            canvas.width,
            Math.round(sliceHeightPx * 2),
            0,
            0,
            canvas.width,
            Math.round(sliceHeightPx * 2)
          );
        }

        const imgData = sliceCanvas.toDataURL('image/jpeg', 0.98);
        pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

        try {
          for (const a of linkElements) {
            const href = a.getAttribute('href');
            if (!href || href === '#' || href.startsWith('javascript:')) continue;
            const rect = a.getBoundingClientRect();
            const relTop = rect.top - elRect.top;
            if (relTop + rect.height < sliceTopPx || relTop > sliceTopPx + a4HeightPx) continue;
            const x = (rect.left - elRect.left) * scaleX;
            const y = (relTop - sliceTopPx) * scaleY;
            const w = rect.width * scaleX;
            const h = rect.height * scaleY;

            if (w > 0 && h > 0 && typeof (pdf as any).link === 'function') {
              (pdf as any).link(x, y, w, h, { url: href });
            }
          }
        } catch (linkErr) {
          console.warn('Could not attach PDF hyperlinks:', linkErr);
        }
      }
    }

    const pdfBlob = pdf.output('blob');
    return pdfBlob;
  } finally {
    restoreStyles();
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}
