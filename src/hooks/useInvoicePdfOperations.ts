import { useState } from 'react';
import { Invoice, Client, UserProfile, WorkItem } from '../types';
import { generateOffscreenPdfBlob } from '../lib/invoiceRenderer';
import { sendEmailWithPdfAttachment } from '../lib/gmailService';
import { formatInvoiceNumber } from '../lib/invoiceUtils';
import { resolveConfiguredUpiId, UPI_REQUIRED_MESSAGE, UpiNotConfiguredError } from '../lib/upiQr';
import { useToast } from '../context/ToastContext';

interface UseInvoicePdfOperationsOptions {
  profile: UserProfile | null;
  customUpiId: string;
  invoices: Invoice[];
  clients: Client[];
  workItems?: WorkItem[];
  emailModalData: any;
  setEmailModalData: (val: any) => void;
  onUpiMissing?: (message: string) => void;
}

/**
 * Handles offscreen PDF generation, downloads, and Gmail dispatch for invoices.
 * Strictly blocks printing/downloading any invoice unless a valid UPI ID is configured.
 */
export function useInvoicePdfOperations({
  profile,
  customUpiId,
  invoices,
  clients,
  workItems,
  emailModalData,
  setEmailModalData,
  onUpiMissing,
}: UseInvoicePdfOperationsOptions) {
  const { showToast } = useToast();
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);
  const [isSendingGmail, setIsSendingGmail] = useState(false);

  const handleDownloadDocument = async (inv: Invoice, hideFinance: boolean) => {
    if (!hideFinance) {
      const configuredUpi = resolveConfiguredUpiId(profile, customUpiId);
      if (!configuredUpi) {
        onUpiMissing?.(UPI_REQUIRED_MESSAGE);
        showToast(UPI_REQUIRED_MESSAGE, 'warning');
        return;
      }
    }

    const clientObj = clients.find((c) => c.id === inv.clientId) || {
      id: inv.clientId,
      name: inv.clientName,
      email: '',
      phone: '',
      defaultRate: 0,
      createdAt: 0,
    };
    setDownloadingPdfId(inv.id);
    try {
      const pdfBlob = await generateOffscreenPdfBlob({
        invoice: inv,
        client: clientObj,
        profile,
        workItems,
        customUpiId,
        hideFinance,
        deliverables: inv.deliverables,
      });
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      const prefix = hideFinance ? 'Deliverables' : 'Invoice';
      a.href = url;
      a.download = `${prefix}_${formatInvoiceNumber(inv, invoices)}_${inv.clientName.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      if (e instanceof UpiNotConfiguredError) {
        onUpiMissing?.(e.message);
        showToast(e.message, 'warning');
      } else {
        console.error(e);
        showToast(hideFinance ? 'Failed to download deliverables PDF.' : 'Failed to download invoice PDF.', 'error');
      }
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleRedownloadPdf = (inv: Invoice) => handleDownloadDocument(inv, false);
  const handleDownloadDeliverables = (inv: Invoice) => handleDownloadDocument(inv, true);

  const handleSendGmailManual = async () => {
    if (!emailModalData?.clientEmail?.trim()) {
      showToast('Please enter a recipient email address.', 'warning');
      return;
    }
    setIsSendingGmail(true);
    setEmailModalData((prev: any) => (prev ? { ...prev, gmailStatus: { sending: true } } : null));
    try {
      let pdfBlob: Blob | undefined = emailModalData.pdfBlob;
      let pdfFilename: string = emailModalData.pdfFilename || 'Invoice.pdf';
      if (!pdfBlob && emailModalData.invoiceObj) {
        const inv: Invoice = emailModalData.invoiceObj;
        const clientObj: Client = emailModalData.clientObj || clients.find((c) => c.id === inv.clientId) || {
          id: inv.clientId,
          name: inv.clientName,
          email: '',
          phone: '',
          defaultRate: 0,
          createdAt: 0,
        };
        pdfFilename = `Invoice_${formatInvoiceNumber(inv, invoices)}_${inv.clientName.replace(/\s+/g, '_')}.pdf`;
        pdfBlob = await generateOffscreenPdfBlob({
          invoice: inv,
          client: clientObj,
          profile,
          workItems,
          customUpiId,
          deliverables: inv.deliverables,
        });
      }
      const res = await sendEmailWithPdfAttachment({
        to: emailModalData.clientEmail.trim(),
        subject: emailModalData.subject,
        bodyText: emailModalData.body,
        pdfBlob,
        pdfFilename,
      });
      setEmailModalData((prev: any) =>
        prev
          ? {
              ...prev,
              ...(pdfBlob ? { pdfBlob, pdfFilename } : {}),
              gmailStatus: { sending: false, success: res.success, error: res.error, messageId: res.id },
            }
          : null
      );
    } catch (e: any) {
      setEmailModalData((prev: any) =>
        prev ? { ...prev, gmailStatus: { sending: false, success: false, error: e?.message || String(e) } } : null
      );
    } finally {
      setIsSendingGmail(false);
    }
  };

  return {
    downloadingPdfId,
    isSendingGmail,
    handleRedownloadPdf,
    handleDownloadDeliverables,
    handleSendGmailManual,
  };
}
