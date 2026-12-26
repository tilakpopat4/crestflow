import { useState, useMemo } from 'react';
import { User } from 'firebase/auth';
import { Invoice, Client, WorkItem, UserProfile } from '../types';
import { useFirestore } from './useFirestore';
import { useAccess } from './useAccess';
import { useToast } from '../context/ToastContext';
import { SAMPLE_CLIENTS, SAMPLE_INVOICES, SAMPLE_WORK_ITEMS } from '../data/sampleWorkspaceData';
import { generateUUID } from '../lib/utils';
import { resolveConfiguredUpiId, UPI_REQUIRED_MESSAGE, UpiNotConfiguredError } from '../lib/upiQr';
import { formatInvoiceNumber, getNextInvoiceNumber } from '../lib/invoiceUtils';
import { generateInvoiceEmailDetails } from '../lib/paymentUtils';
import { generateOffscreenPdfBlob } from '../lib/invoiceRenderer';
import { createInvoiceDigitalSignature } from '../lib/invoiceDigitalSignature';
import { SubscriptionState } from './useSubscription';
import { useInvoicePdfOperations } from './useInvoicePdfOperations';
import { useInvoiceFormState } from './useInvoiceFormState';
import { useInvoiceShareActions } from './useInvoiceShareActions';
import { IMMUTABLE_INVOICE_MESSAGE, isInvoiceLocked, validateInvoiceDraftForGst } from '../lib/gstInvoiceGuard';
import { scrollToEditTop } from '../lib/scrollReset';

interface UseInvoiceTabOptions {
  user: User | null;
  profile: UserProfile | null;
  initialSearchQuery?: string;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
}

/**
 * Encapsulates state, calculations, and mutations for the Invoices tab.
 */
export function useInvoiceTab({
  user,
  profile,
  initialSearchQuery = '',
}: UseInvoiceTabOptions) {
  const access = useAccess();
  const { showToast } = useToast();
  const isExploring = access.state === 'none';
  const liveUid = !isExploring ? user?.uid : undefined;

  const { data: fsClients, loading: fsClientsLoading, addOrUpdateItem: updateClient } = useFirestore<Client>('clients', liveUid);
  const { data: fsInvoices, loading: fsInvoicesLoading, addOrUpdateItem: addInvoice, removeItem: deleteInvoice } = useFirestore<Invoice>('invoices', liveUid);
  const { data: fsWorkItems, loading: fsWorkLoading, addOrUpdateItem: updateWorkItem } = useFirestore<WorkItem>('workItems', liveUid);

  const clients = isExploring ? SAMPLE_CLIENTS : fsClients;
  const invoices = isExploring ? SAMPLE_INVOICES : fsInvoices;
  const workItems = isExploring ? SAMPLE_WORK_ITEMS : fsWorkItems;
  const clientsLoading = isExploring ? false : fsClientsLoading;
  const invoicesLoading = isExploring ? false : fsInvoicesLoading;
  const workLoading = isExploring ? false : fsWorkLoading;

  const [showClosed, setShowClosed] = useState(false);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState(initialSearchQuery);
  const [isGenerating, setIsGenerating] = useState(false);
  const [deletingInvoiceId, setDeletingInvoiceId] = useState<string | null>(null);
  const [confirmingClaimId, setConfirmingClaimId] = useState<string | null>(null);
  const [upiMissingError, setUpiMissingError] = useState<string | null>(null);
  const [emailModalData, setEmailModalData] = useState<any>(null);
  const [paymentModalState, setPaymentModalState] = useState<{ invoiceId: string | null; isOpen: boolean }>({ invoiceId: null, isOpen: false });
  const { sharedLinks, shareLoadingId, handleCreateShareLink, handleRevokeShareLink } = useInvoiceShareActions(user);

  const closedClientIds = useMemo(() => new Set(clients.filter((c) => c.isClosed).map((c) => c.id)), [clients]);
  const closedClientNames = useMemo(() => new Set(clients.filter((c) => c.isClosed).map((c) => c.name.toLowerCase())), [clients]);

  const activeInvoices = useMemo(() => invoices.filter((inv) => !closedClientIds.has(inv.clientId) && !closedClientNames.has(inv.clientName.toLowerCase())), [invoices, closedClientIds, closedClientNames]);
  const displayedInvoices = useMemo(() => invoices.filter((inv) => {
    const isClosed = closedClientIds.has(inv.clientId) || closedClientNames.has(inv.clientName.toLowerCase());
    return !showClosed && isClosed ? false : true;
  }), [invoices, closedClientIds, closedClientNames, showClosed]);

  const totalEarnedTillToday = activeInvoices.filter((inv) => inv.status === 'Paid').reduce((acc, inv) => acc + (inv.totalAmount || 0), 0);
  const pendingAmount = activeInvoices.filter((inv) => inv.status === 'Pending').reduce((acc, inv) => acc + (inv.totalAmount || 0), 0);
  const totalInvoicedAmount = activeInvoices.reduce((acc, inv) => acc + (inv.totalAmount || 0), 0);
  const paidInvoicesCount = activeInvoices.filter((inv) => inv.status === 'Paid').length;

  const currentMonthInvoicesCount = useMemo(() => {
    const now = new Date();
    return invoices.filter((inv) => inv.date && new Date(inv.date).getFullYear() === now.getFullYear() && new Date(inv.date).getMonth() === now.getMonth()).length;
  }, [invoices]);

  const formState = useInvoiceFormState({ clients, workItems });

  const payeeName = profile?.name || user?.displayName || 'Creator';
  const activeUpi = resolveConfiguredUpiId(profile, formState.customUpiId);

  const { downloadingPdfId, isSendingGmail, handleRedownloadPdf, handleDownloadDeliverables, handleSendGmailManual } = useInvoicePdfOperations({
    profile,
    customUpiId: formState.customUpiId,
    invoices,
    clients,
    workItems,
    emailModalData,
    setEmailModalData,
    onUpiMissing: (msg) => setUpiMissingError(msg),
  });

  const handleDeleteInvoice = async (invoiceId: string) => {
    if (deletingInvoiceId === invoiceId) return;
    if (!access.requireAccess('create_invoice', 'Modify or remove existing invoices.')) return;
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) return;

    if (inv.lifecycleStatus === 'issued') {
      const reason = window.prompt(`Cancel Invoice ${inv.invoiceNumber || formatInvoiceNumber(inv, invoices)}?\nEnter cancellation reason (invoice number is preserved):`);
      if (!reason || !reason.trim()) return;
      setDeletingInvoiceId(invoiceId);
      try {
        const token = await user?.getIdToken();
        const res = await fetch('/api/gst/cancel-invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ invoiceId, reason: reason.trim() }),
        });
        if (!res.ok) throw new Error('Failed to cancel invoice');
        showToast('Invoice cancelled. Number preserved.', 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to cancel invoice.', 'error');
      } finally {
        setDeletingInvoiceId(null);
      }
      return;
    }

    if (!window.confirm(`Delete Invoice ${formatInvoiceNumber(inv, invoices)} for ${inv.clientName}?`)) return;
    setDeletingInvoiceId(invoiceId);
    try {
      await deleteInvoice(invoiceId);
      if (inv.linkedWorkItemIds?.length) {
        for (const wId of inv.linkedWorkItemIds) {
          const w = workItems.find((item) => item.id === wId);
          if (w && w.invoiceId === invoiceId) await updateWorkItem({ ...w, status: 'Uninvoiced', invoiceId: undefined });
        }
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to delete invoice.', 'error');
    } finally {
      setDeletingInvoiceId(null);
    }
  };

  const toggleInvoiceStatus = (id: string) => {
    if (!access.requireAccess('create_invoice', 'Mark invoices Paid or Pending.')) return;
    setPaymentModalState({ invoiceId: id, isOpen: true });
  };

  const handleConfirmPaymentDate = async (invoiceId: string, timestamp: number | null) => {
    if (!access.requireAccess('create_invoice', 'Mark invoices Paid or Pending.')) return;
    const inv = invoices.find((i) => i.id === invoiceId);
    try {
      if (inv) {
        const nextStatus = timestamp ? 'Paid' : 'Pending';
        const pDate = timestamp || undefined;
        await addInvoice({
          ...inv,
          status: nextStatus,
          lastPaymentDate: pDate,
          ...(nextStatus === 'Paid' ? { paymentClaim: undefined } : {}),
        });
        if (nextStatus === 'Paid') {
          const clientObj = clients.find((c) => c.id === inv.clientId || c.name === inv.clientName);
          if (clientObj?.id) await updateClient({ ...clientObj, lastPaymentDate: pDate || Date.now() });
        }
      }
      setPaymentModalState({ invoiceId: null, isOpen: false });
    } catch (err: any) {
      console.error('Failed to update payment status:', err);
      showToast(err?.message || 'Failed to update payment status.', 'error');
      throw err;
    }
  };

  const handleConfirmClaim = async (inv: Invoice) => {
    if (confirmingClaimId === inv.id) return;
    setConfirmingClaimId(inv.id);
    try {
      await handleConfirmPaymentDate(inv.id, Date.now());
    } finally {
      setConfirmingClaimId(null);
    }
  };

  const handleEditInvoice = (inv: Invoice) => {
    if (!access.requireAccess('create_invoice', 'Edit existing invoice items and totals.')) return;
    if (isInvoiceLocked(inv)) {
      showToast(IMMUTABLE_INVOICE_MESSAGE, 'warning');
      return;
    }
    formState.setSelectedClientId(inv.clientId);
    formState.setReels(inv.reels.map((r) => ({ ...r, id: generateUUID() })));
    const isRetainer = inv.invoiceType === 'monthly_retainer' || (inv.reels.length === 1 && inv.reels[0].title.toLowerCase().includes('retainer'));
    formState.setInvoiceBillingMode(isRetainer ? 'monthly_retainer' : 'per_reel');
    if (isRetainer) {
      formState.setMonthlyRetainerInput(String(inv.reels[0]?.rate || inv.totalAmount));
      formState.setMonthlyServiceDescription(inv.reels[0]?.title || '');
    }
    formState.setDiscountAmount(inv.discountAmount !== undefined ? String(inv.discountAmount) : '');
    formState.setDiscountDescription(inv.discountDescription || '');
    formState.setExtraCostAmount(inv.extraCostAmount !== undefined ? String(inv.extraCostAmount) : '');
    formState.setExtraCostDescription(inv.extraCostDescription || '');
    formState.setDirectGrandTotalInput(String(inv.totalAmount));
    formState.setEditingInvoiceId(inv.id);
    scrollToEditTop('invoice-editor-section');
  };

  const handleGenerateInvoice = async () => {
    if (!access.requireAccess('create_invoice', 'Generate GST-ready PDFs and UPI QR invoices in seconds.')) {
      return;
    }
    if (!formState.selectedClient) {
      showToast('Please select a client first.', 'warning');
      return;
    }
    const candidateUpi = resolveConfiguredUpiId(profile, formState.customUpiId);
    if (!candidateUpi) {
      setUpiMissingError(UPI_REQUIRED_MESSAGE);
      showToast(UPI_REQUIRED_MESSAGE, 'warning');
      return;
    }
    setUpiMissingError(null);

    const targetReels = formState.invoiceBillingMode === 'monthly_retainer' ? formState.effectiveReels : formState.reels;
    if (targetReels.length === 0 || targetReels.some((r) => !r.title.trim())) {
      showToast('Please provide a title for invoice items.', 'warning');
      return;
    }
    if (formState.invoiceBillingMode === 'monthly_retainer' && (!formState.monthlyRetainerInput || Number(formState.monthlyRetainerInput) <= 0)) {
      showToast('Please enter a valid monthly fixed amount.', 'warning');
      return;
    }

    const editingTarget = formState.editingInvoiceId ? invoices.find((i) => i.id === formState.editingInvoiceId) : null;
    if (isInvoiceLocked(editingTarget)) {
      showToast(IMMUTABLE_INVOICE_MESSAGE, 'warning');
      return;
    }

    const gstViolations = validateInvoiceDraftForGst({
      profile,
      client: formState.selectedClient,
      reels: targetReels,
    });
    if (gstViolations.length > 0) {
      showToast(gstViolations[0].label, 'warning');
      return;
    }

    setIsGenerating(true);
    try {
      const deliverablesSnapshot = formState.currentBillingDeliverables.map((d) => ({ id: d.id, title: d.title, quantity: d.quantity, videoUrl: d.videoUrl, date: d.date, subClientName: d.subClientName }));
      const resolvedLinkedIds = editingTarget
        ? (editingTarget.linkedWorkItemIds || [])
        : formState.invoiceBillingMode === 'monthly_retainer' && formState.linkedWorkItemIds.length === 0
        ? (deliverablesSnapshot.map((d) => d.id).filter(Boolean) as string[])
        : [...formState.linkedWorkItemIds];

      const newInvoice: Invoice = {
        id: editingTarget ? editingTarget.id : generateUUID(),
        invoiceNumber: editingTarget?.invoiceNumber || getNextInvoiceNumber(invoices),
        date: editingTarget ? editingTarget.date : Date.now(),
        clientId: formState.selectedClient.id,
        clientEmail: formState.selectedClient.email?.toLowerCase().trim(),
        clientName: formState.selectedClient.name,
        payeeName: payeeName || profile?.name,
        payeeUpiId: activeUpi || profile?.upiId,
        reels: [...targetReels],
        totalAmount: formState.grandTotal,
        status: editingTarget ? editingTarget.status : 'Pending',
        ...(editingTarget?.lastPaymentDate ? { lastPaymentDate: editingTarget.lastPaymentDate } : {}),
        ...(editingTarget?.shareEnabled !== undefined ? { shareEnabled: editingTarget.shareEnabled } : {}),
        invoiceType: formState.invoiceBillingMode,
        billingMonth: editingTarget?.billingMonth || new Date(formState.dateFrom).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        linkedWorkItemIds: resolvedLinkedIds,
        deliverables: formState.invoiceBillingMode === 'monthly_retainer'
          ? (deliverablesSnapshot.length > 0 ? deliverablesSnapshot : editingTarget?.deliverables)
          : undefined,
        ...(formState.discount > 0 ? { discountAmount: formState.discount, discountDescription: formState.discountDescription.trim() || 'Discount' } : {}),
        ...(formState.extraCost > 0 ? { extraCostAmount: formState.extraCost, extraCostDescription: formState.extraCostDescription.trim() || 'Extra Expenses' } : {}),
      };
      newInvoice.digitalSignature = await createInvoiceDigitalSignature(
        newInvoice,
        payeeName || profile?.name || 'Freelancer'
      );

      const filename = `Invoice_${formState.selectedClient.name.replace(/\s+/g, '_')}_${new Date().toLocaleDateString('en-IN').replace(/\//g, '-')}.pdf`;
      const deliverablesArg = formState.invoiceBillingMode === 'monthly_retainer' ? deliverablesSnapshot : undefined;
      const pdfBlob = await generateOffscreenPdfBlob({
        invoice: newInvoice,
        client: formState.selectedClient,
        profile,
        workItems,
        dateFrom: formState.dateFrom,
        dateTo: formState.dateTo,
        customUpiId: formState.customUpiId,
        deliverables: deliverablesArg,
      });
      const downloadUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);

      await addInvoice(newInvoice);
      for (const wId of resolvedLinkedIds) {
        const item = workItems.find((w) => w.id === wId);
        if (item) await updateWorkItem({ ...item, status: 'Invoiced', invoiceId: newInvoice.id });
      }

      formState.resetForm(true);

      const emailDetails = generateInvoiceEmailDetails(formState.selectedClient, newInvoice, profile, formState.dateFrom, formState.dateTo);
      setEmailModalData({
        isOpen: true,
        clientName: formState.selectedClient.name,
        clientEmail: formState.selectedClient.email?.trim() || '',
        subject: emailDetails.subject,
        body: emailDetails.body,
        mailtoLink: emailDetails.mailtoLink,
        invoiceNo: emailDetails.invoiceNo,
        totalAmount: formState.grandTotal,
        pdfBlob,
        pdfFilename: filename,
        invoiceObj: newInvoice,
        clientObj: formState.selectedClient,
      });
    } catch (err: any) {
      if (err instanceof UpiNotConfiguredError) {
        setUpiMissingError(err.message);
        showToast(err.message, 'warning');
      } else {
        console.error(err);
        showToast('Error generating invoice: ' + (err?.message || String(err)), 'error');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGatedSendGmail = async () => {
    if (!access.requireAccess('send_invoice', 'Send this invoice with an offline UPI QR directly via Gmail.')) return;
    await handleSendGmailManual();
  };

  return {
    isExploring,
    canWrite: access.canWrite,
    hasValidUpi: Boolean(activeUpi),
    upiMissingError,
    setUpiMissingError,
    sharedLinks,
    shareLoadingId,
    handleCreateShareLink,
    handleRevokeShareLink,
    clients,
    invoices,
    workItems,
    clientsLoading,
    invoicesLoading,
    workLoading,
    showClosed,
    setShowClosed,
    invoiceSearchQuery,
    setInvoiceSearchQuery,
    displayedInvoices,
    totalEarnedTillToday,
    pendingAmount,
    totalInvoicedAmount,
    paidInvoicesCount,
    ...formState,
    downloadingPdfId,
    deletingInvoiceId,
    confirmingClaimId,
    isGenerating,
    isSendingGmail,
    emailModalData,
    setEmailModalData,
    paymentModalState,
    setPaymentModalState,
    handleDeleteInvoice,
    toggleInvoiceStatus,
    handleConfirmPaymentDate,
    handleConfirmClaim,
    handleEditInvoice,
    handleGenerateInvoice,
    handleRedownloadPdf,
    handleDownloadDeliverables,
    handleSendGmailManual: handleGatedSendGmail,
  };
}
