import { useState } from 'react';
import { Invoice, Client, UserProfile, WorkItem } from '../types';
import { generateOffscreenPdfBlob, printInvoiceInBrowser } from '../lib/invoiceRenderer';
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

  const handleRedownloadPdf = async (inv: Invoice) => {
    const configuredUpi = resolveConfiguredUpiId(profile, customUpiId);
    if (!configuredUpi) {
      onUpiMissing?.(UPI_REQUIRED_MESSAGE);
      showToast(UPI_REQUIRED_MESSAGE, 'warning');
      return;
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
        customUpiId,
        deliverables: inv.deliverables,
      });
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${formatInvoiceNumber(inv, invoices)}_${inv.clientName.replace(/\s+/g, '_')}.pdf`;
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
        showToast('Failed to generate PDF download.', 'error');
      }
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handlePrintDocument = async (inv: Invoice, hideFinance: boolean) => {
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
      await printInvoiceInBrowser({
        invoice: inv,
        client: clientObj,
        profile,
        workItems,
        customUpiId,
        hideFinance,
        deliverables: inv.deliverables,
      });
    } catch (e) {
      if (e instanceof UpiNotConfiguredError) {
        onUpiMissing?.(e.message);
        showToast(e.message, 'warning');
      } else {
        console.error(e);
        showToast(hideFinance ? 'Failed to open deliverables print dialog.' : 'Failed to open invoice print dialog.', 'error');
      }
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handlePrintInvoice = (inv: Invoice) => handlePrintDocument(inv, false);
  const handlePrintDeliverables = (inv: Invoice) => handlePrintDocument(inv, true);

  const handleSendGmailManual = async () => {
    if (!emailModalData?.clientEmail?.trim()) {
      showToast('Please enter a recipient email address.', 'warning');
      return;
    }
    setIsSendingGmail(true);
    setEmailModalData((prev: any) => (prev ? { ...prev, gmailStatus: { sending: true } } : null));
    try {
      const res = await sendEmailWithPdfAttachment({
        to: emailModalData.clientEmail.trim(),
        subject: emailModalData.subject,
        bodyText: emailModalData.body,
        pdfBlob: emailModalData.pdfBlob,
        pdfFilename: emailModalData.pdfFilename || 'Invoice.pdf',
      });
      setEmailModalData((prev: any) =>
        prev ? { ...prev, gmailStatus: { sending: false, success: res.success, error: res.error, messageId: res.id } } : null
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
    handlePrintInvoice,
    handlePrintDeliverables,
    handleSendGmailManual,
  };
}
