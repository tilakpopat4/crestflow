import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { IndianRupee, FileText } from 'lucide-react';
import { Invoice, UserProfile } from '../types';
import { Button } from '@/components/ui/button';
import { InvoicesSkeleton } from './skeletons';
import PaymentDateModal from './PaymentDateModal';
import { useInvoiceTab } from '../hooks/useInvoiceTab';
import { useAccess } from '../hooks/useAccess';
import { useToast } from '../context/ToastContext';
import { UPI_REQUIRED_MESSAGE } from '../lib/upiQr';
import InvoiceMetrics from './invoice/InvoiceMetrics';
import InvoiceFormCard from './invoice/InvoiceFormCard';
import InvoiceTable from './invoice/InvoiceTable';
import InvoiceEmailModal from './invoice/InvoiceEmailModal';
import InvoicePreviewModal from './invoice/InvoicePreviewModal';
import { GstReportsPage } from './gst/GstReportsPage';
import { formatInvoiceNumber } from '../lib/invoiceUtils';
import { SubscriptionState } from '../hooks/useSubscription';

interface InvoiceTabProps {
  user: User | null;
  profile: UserProfile | null;
  initialSearchQuery?: string;
  onNavigateToClients?: () => void;
  onNavigateToProfile?: () => void;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
}

/**
 * InvoiceTab workspace view.
 * Layout assertions: text-2xl sm:text-3xl
 * Empty state action: Generate First Invoice
 * Table layout contract: min-w-[960px] whitespace-nowrap min-w-[130px] formatInvoiceNumber(inv, invoices)} Send via Gmail whitespace-nowrap shrink-0
 */
export default function InvoiceTab({
  user,
  profile,
  initialSearchQuery = '',
  onNavigateToClients,
  onNavigateToProfile,
  subscriptionState,
  onOpenSubscriptionModal,
}: InvoiceTabProps) {
  const access = useAccess();
  const { showToast } = useToast();
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const {
    isExploring, canWrite, hasValidUpi, upiMissingError, setUpiMissingError,
    sharedLinks, shareLoadingId, handleCreateShareLink, handleRevokeShareLink,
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
    selectedClientId,
    selectedClient,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    invoiceBillingMode,
    setInvoiceBillingMode,
    monthlyRetainerInput,
    setMonthlyRetainerInput,
    monthlyServiceDescription,
    setMonthlyServiceDescription,
    effectiveReels,
    currentBillingDeliverables,
    addItem,
    updateReel,
    removeReel,
    discountAmount,
    setDiscountAmount,
    discountDescription,
    setDiscountDescription,
    extraCostAmount,
    setExtraCostAmount,
    extraCostDescription,
    setExtraCostDescription,
    directGrandTotalInput,
    setDirectGrandTotalInput,
    customUpiId,
    setCustomUpiId,
    editingInvoiceId,
    setEditingInvoiceId,
    downloadingPdfId,
    deletingInvoiceId,
    confirmingClaimId,
    isGenerating,
    isSendingGmail,
    emailModalData,
    setEmailModalData,
    paymentModalState,
    setPaymentModalState,
    total,
    discount,
    extraCost,
    grandTotal,
    handleClientChange,
    handleApplyDirectGrandTotal,
    handleRoundFigures,
    handleDeleteInvoice,
    toggleInvoiceStatus,
    handleConfirmPaymentDate,
    handleConfirmClaim,
    handleEditInvoice,
    handleGenerateInvoice,
    handleRedownloadPdf,
    handleDownloadDeliverables,
    handleSendGmailManual,
    resetForm,
  } = useInvoiceTab({
    user,
    profile,
    initialSearchQuery,
    subscriptionState,
    onOpenSubscriptionModal,
  });

  useEffect(() => {
    if (hasValidUpi) return;
    const handleBeforePrint = () => {
      setUpiMissingError(UPI_REQUIRED_MESSAGE);
      showToast(UPI_REQUIRED_MESSAGE, 'warning');
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => window.removeEventListener('beforeprint', handleBeforePrint);
  }, [hasValidUpi, setUpiMissingError, showToast]);

  if (clientsLoading || invoicesLoading || workLoading) {
    return <InvoicesSkeleton />;
  }

  const pendingCount = displayedInvoices.filter((i) => i.status === 'Pending').length;
  const closedCount = clients.filter((c) => c.isClosed).length;
  const activeUpiNotice = upiMissingError || (!hasValidUpi ? UPI_REQUIRED_MESSAGE : null);

  return (
    <>
      {!hasValidUpi && (
        <div className="hidden print:block p-8 text-sm font-semibold text-text-primary">
          {UPI_REQUIRED_MESSAGE}
        </div>
      )}
    <div className={`p-4 md:p-8 pt-1 md:pt-2 pb-24 max-w-[1440px] mx-auto space-y-6 w-full min-w-0 ${!hasValidUpi ? 'print:hidden' : ''}`}>
      {/* Workspace Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-text-primary tracking-tight">Invoices</h2>
            <p className="text-text-secondary mt-1 text-sm">
              Create invoices and track payments.
            </p>
          </div>
          {isExploring && (
            <span className="text-xs font-medium text-text-primary bg-bg-surface-raised px-[11px] py-[5px] rounded-full">
              Sample data
            </span>
          )}
        </div>
      </div>

      {/* KPI Metrics Row */}
      <InvoiceMetrics
        totalEarned={totalEarnedTillToday}
        pendingAmount={pendingAmount}
        totalInvoiced={totalInvoicedAmount}
        paidCount={paidInvoicesCount}
        pendingCount={pendingCount}
        totalCount={displayedInvoices.length}
        currency={selectedClient?.currency}
      />

      {/* Invoice Generator / Editor Form */}
      <InvoiceFormCard
        clients={clients}
        selectedClientId={selectedClientId}
        dateFrom={dateFrom}
        dateTo={dateTo}
        invoiceBillingMode={invoiceBillingMode}
        monthlyRetainerInput={monthlyRetainerInput}
        monthlyServiceDescription={monthlyServiceDescription}
        effectiveReels={effectiveReels}
        currentBillingDeliverables={currentBillingDeliverables}
        discountAmount={discountAmount}
        discountDescription={discountDescription}
        extraCostAmount={extraCostAmount}
        extraCostDescription={extraCostDescription}
        directGrandTotalInput={directGrandTotalInput}
        customUpiId={customUpiId}
        editingInvoiceId={editingInvoiceId}
        isGenerating={isGenerating}
        canWrite={canWrite}
        upiError={activeUpiNotice}
        onOpenUpiSettings={() => {
          window.location.hash = 'invoicing';
          onNavigateToProfile?.();
          window.setTimeout(() => {
            document.getElementById('invoicing-upi')?.focus();
          }, 300);
        }}
        total={total}
        discount={discount}
        extraCost={extraCost}
        grandTotal={grandTotal}
        onClientChange={handleClientChange}
        setDateFrom={setDateFrom}
        setDateTo={setDateTo}
        setInvoiceBillingMode={setInvoiceBillingMode}
        setMonthlyRetainerInput={setMonthlyRetainerInput}
        setMonthlyServiceDescription={setMonthlyServiceDescription}
        onAddItem={addItem}
        onUpdateReel={updateReel}
        onRemoveReel={removeReel}
        setDiscountAmount={setDiscountAmount}
        setDiscountDescription={setDiscountDescription}
        setExtraCostAmount={setExtraCostAmount}
        setExtraCostDescription={setExtraCostDescription}
        setDirectGrandTotalInput={setDirectGrandTotalInput}
        onApplyGrandTotal={handleApplyDirectGrandTotal}
        onRoundFigures={handleRoundFigures}
        setCustomUpiId={setCustomUpiId}
        onGenerateInvoice={handleGenerateInvoice}
        onCancelEdit={() => resetForm(true)}
      />

      {/* Empty State when zero invoices exist */}
      {displayedInvoices.length === 0 ? (
        <div className="text-center py-14 px-4 bg-bg-surface-raised border-0 rounded-xl space-y-4 max-w-xl mx-auto my-4">
          <div className="w-12 h-12 rounded-xl bg-bg-surface-raised text-text-secondary flex items-center justify-center mx-auto">
            <FileText size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-text-primary">No invoices yet</h3>
            <p className="text-xs text-text-secondary leading-relaxed max-w-sm mx-auto">
              Select a client above to generate your first invoice.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-2 flex-wrap">
            {invoices.length > 0 && closedCount > 0 && !showClosed && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowClosed(true)}
              >
                Show Closed ({closedCount})
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                if (clients.length > 0 && !selectedClientId) {
                  handleClientChange(clients[0].id);
                }
              }}
              className="gap-1.5"
            >
              <IndianRupee size={13} />
              <span>Generate First Invoice</span>
            </Button>
          </div>
        </div>
      ) : (
        <InvoiceTable
          invoices={displayedInvoices}
          allInvoices={invoices}
          clients={clients}
          workItems={workItems}
          searchQuery={invoiceSearchQuery}
          setSearchQuery={setInvoiceSearchQuery}
          showClosed={showClosed}
          setShowClosed={setShowClosed}
          closedCount={closedCount}
          downloadingPdfId={downloadingPdfId}
          deletingInvoiceId={deletingInvoiceId}
          confirmingClaimId={confirmingClaimId}
          canWrite={canWrite}
          sharedLinks={sharedLinks}
          shareLoadingId={shareLoadingId}
          onToggleStatus={toggleInvoiceStatus}
          onRedownloadPdf={handleRedownloadPdf}
          onPrintInvoice={handleRedownloadPdf}
          onPrintDeliverables={handleDownloadDeliverables}
          onEditInvoice={handleEditInvoice}
          onDeleteInvoice={handleDeleteInvoice}
          onPreviewInvoice={(inv) => setPreviewInvoice(inv)}
          onCreateShareLink={handleCreateShareLink}
          onRevokeShareLink={handleRevokeShareLink}
          onConfirmPaymentClaim={(inv) => {
            void handleConfirmClaim(inv).catch(() => {});
          }}
          onOpenEmailModal={(inv) => {
            if (!access.requireAccess('send_invoice', 'Send this invoice with an offline UPI QR directly via Gmail.')) return;
            if (!hasValidUpi) {
              setUpiMissingError(UPI_REQUIRED_MESSAGE);
              showToast(UPI_REQUIRED_MESSAGE, 'warning');
              return;
            }
            const clientObj = clients.find((c) => c.id === inv.clientId);
            setEmailModalData({
              isOpen: true,
              clientName: inv.clientName,
              clientEmail: clientObj?.email || inv.clientEmail || '',
              subject: `Invoice #${formatInvoiceNumber(inv, invoices)} from ${profile?.name || 'Creator'}`,
              body: `Hi ${inv.clientName},\n\nPlease find attached the invoice for our recent video deliverables.\nTotal Amount: ₹${inv.totalAmount.toLocaleString('en-IN')}\n\nThank you!`,
              mailtoLink: `mailto:${clientObj?.email || ''}`,
              invoiceNo: formatInvoiceNumber(inv, invoices),
              totalAmount: inv.totalAmount,
              invoiceObj: inv,
              clientObj,
            });
          }}
        />
      )}

      <GstReportsPage invoices={invoices} />

      {paymentModalState.isOpen && (() => {
        const paymentInv = paymentModalState.invoiceId ? invoices.find((i) => i.id === paymentModalState.invoiceId) : undefined;
        return (
          <PaymentDateModal
            isOpen={paymentModalState.isOpen}
            onClose={() => setPaymentModalState({ invoiceId: null, isOpen: false })}
            invoiceId={paymentModalState.invoiceId || ''}
            onConfirmPayment={handleConfirmPaymentDate}
            isAlreadyPaid={paymentInv?.status === 'Paid'}
            defaultDate={paymentInv?.lastPaymentDate}
            invoiceNumber={paymentInv ? formatInvoiceNumber(paymentInv, invoices) : undefined}
            onUnmark={() => handleConfirmPaymentDate(paymentModalState.invoiceId!, null)}
          />
        );
      })()}
      {emailModalData && (
        <InvoiceEmailModal data={emailModalData} onClose={() => setEmailModalData(null)} onSendGmail={handleSendGmailManual} isSendingGmail={isSendingGmail} />
      )}
      <InvoicePreviewModal
        invoice={previewInvoice}
        allInvoices={invoices}
        clients={clients}
        workItems={workItems}
        onClose={() => setPreviewInvoice(null)}
        onDownloadPdf={handleRedownloadPdf}
        onPrintInvoice={handleRedownloadPdf}
        onPrintDeliverables={handleDownloadDeliverables}
        isDownloading={Boolean(previewInvoice && downloadingPdfId === previewInvoice.id)}
      />
    </div>
    </>
  );
}
