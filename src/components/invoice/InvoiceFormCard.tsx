import React from 'react';
import { IndianRupee, Loader2, Lock, AlertCircle, ArrowUpRight } from 'lucide-react';
import { Client, Reel, InvoiceDeliverable } from '../../types';
import { Button } from '@/components/ui/button';
import { DateInput } from '../DateInput';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import InvoiceLineItemsEditor from './InvoiceLineItemsEditor';
import InvoiceRetainerDeliverablesList from './InvoiceRetainerDeliverablesList';
import { SelectDropdown } from '../ui/SelectDropdown';

interface InvoiceFormCardProps {
  clients: Client[];
  selectedClientId: string;
  dateFrom: string;
  dateTo: string;
  invoiceBillingMode: 'per_reel' | 'monthly_retainer';
  monthlyRetainerInput: string;
  monthlyServiceDescription: string;
  effectiveReels: Reel[];
  currentBillingDeliverables?: InvoiceDeliverable[];
  discountAmount: string;
  discountDescription: string;
  extraCostAmount: string;
  extraCostDescription: string;
  directGrandTotalInput: string;
  customUpiId: string;
  editingInvoiceId: string | null;
  isGenerating: boolean;
  canWrite?: boolean;
  upiError?: string | null;
  onOpenUpiSettings?: () => void;
  total: number;
  discount: number;
  extraCost: number;
  grandTotal: number;
  onClientChange: (clientId: string) => void;
  setDateFrom: (val: string) => void;
  setDateTo: (val: string) => void;
  setInvoiceBillingMode: (mode: 'per_reel' | 'monthly_retainer') => void;
  setMonthlyRetainerInput: (val: string) => void;
  setMonthlyServiceDescription: (val: string) => void;
  onAddItem: (title: string, rate: number) => void;
  onUpdateReel: (id: string, field: keyof Reel, value: string | number) => void;
  onRemoveReel: (id: string) => void;
  setDiscountAmount: (val: string) => void;
  setDiscountDescription: (val: string) => void;
  setExtraCostAmount: (val: string) => void;
  setExtraCostDescription: (val: string) => void;
  setDirectGrandTotalInput: (val: string) => void;
  onApplyGrandTotal: () => void;
  onRoundFigures: () => void;
  setCustomUpiId: (val: string) => void;
  onGenerateInvoice: () => Promise<void>;
  onCancelEdit: () => void;
}

/**
 * Invoice creator and editor form card.
 */
export function InvoiceFormCard({
  clients,
  selectedClientId,
  dateFrom,
  dateTo,
  invoiceBillingMode,
  monthlyRetainerInput,
  monthlyServiceDescription,
  effectiveReels,
  currentBillingDeliverables,
  discountAmount,
  extraCostAmount,
  customUpiId,
  editingInvoiceId,
  isGenerating,
  canWrite = true,
  upiError,
  onOpenUpiSettings,
  discount,
  grandTotal,
  onClientChange, setDateFrom, setDateTo, setInvoiceBillingMode, setMonthlyRetainerInput,
  setMonthlyServiceDescription, onAddItem, onUpdateReel, onRemoveReel, setDiscountAmount,
  setExtraCostAmount, onRoundFigures, setCustomUpiId, onGenerateInvoice, onCancelEdit,
}: InvoiceFormCardProps) {
  const selectedClient = clients.find((c) => c.id === selectedClientId);

  return (
    <div
      id="invoice-editor-section"
      tabIndex={-1}
      className="bg-bg-surface-raised border-0 p-5 sm:p-6 rounded-xl space-y-5 text-text-primary outline-none scroll-mt-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-text-primary tracking-tight">
          {editingInvoiceId ? 'Edit Invoice' : 'New Invoice'}
        </h3>

        <div className="flex items-center gap-1 bg-bg-surface p-1 rounded-lg border-0 w-fit">
          <button
            type="button"
            onClick={() => setInvoiceBillingMode('per_reel')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border-0 ${
              invoiceBillingMode === 'per_reel'
                ? 'bg-bg-surface-raised text-text-primary'
                : 'bg-transparent text-text-secondary hover:text-text-primary'
            }`}
          >
            Deliverables
          </button>
          <button
            type="button"
            onClick={() => setInvoiceBillingMode('monthly_retainer')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border-0 ${
              invoiceBillingMode === 'monthly_retainer'
                ? 'bg-bg-surface-raised text-text-primary'
                : 'bg-transparent text-text-secondary hover:text-text-primary'
            }`}
          >
            Retainer
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">Client</label>
          <SelectDropdown
            value={selectedClientId}
            onChange={onClientChange}
            placeholder="Select client"
            ariaLabel="Client"
            options={clients
              .filter((c) => !c.isClosed)
              .map((c) => ({
                value: c.id,
                label: c.name,
                meta: c.paymentBasis === 'monthly_retainer' ? 'Retainer' : undefined,
              }))}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">From</label>
          <DateInput
            value={dateFrom}
            onChange={(val) => setDateFrom(val)}
            className="p-2.5 bg-bg-surface text-text-primary border border-border-default rounded-lg outline-none focus:border-border-default text-xs font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">To</label>
          <DateInput
            value={dateTo}
            onChange={(val) => setDateTo(val)}
            className="p-2.5 bg-bg-surface text-text-primary border border-border-default rounded-lg outline-none focus:border-border-default text-xs font-mono"
          />
        </div>
      </div>

      {invoiceBillingMode === 'monthly_retainer' ? (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 bg-bg-surface p-3.5 rounded-lg border-0">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-text-secondary mb-1">
                Description
              </label>
              <input
                type="text"
                value={monthlyServiceDescription}
                onChange={(e) => setMonthlyServiceDescription(e.target.value)}
                placeholder="Monthly fixed amount"
                className="w-full p-2 bg-bg-app border border-border-default rounded-md text-xs text-text-primary outline-none focus:border-border-default"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">
                Amount ({selectedClient?.currency || 'INR'})
              </label>
              <input
                type="number"
                value={monthlyRetainerInput}
                onChange={(e) => setMonthlyRetainerInput(e.target.value)}
                placeholder="25000"
                className="w-full p-2 bg-bg-app border border-border-default rounded-md text-xs text-text-primary font-mono outline-none focus:border-border-default"
              />
            </div>
          </div>
          <InvoiceRetainerDeliverablesList
            deliverables={currentBillingDeliverables || []}
            currency={selectedClient?.currency}
            fixedTotal={grandTotal}
          />
        </div>
      ) : (
        <InvoiceLineItemsEditor
          effectiveReels={effectiveReels}
          defaultRate={selectedClient?.defaultRate || 0}
          onAddItem={onAddItem}
          onUpdateReel={onUpdateReel}
          onRemoveReel={onRemoveReel}
          onRoundFigures={onRoundFigures}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div>
          <label className="block text-[11px] font-medium text-text-secondary mb-1">Discount</label>
          <input
            type="number"
            min="0"
            value={discountAmount}
            onChange={(e) => setDiscountAmount(e.target.value)}
            placeholder="0"
            className="w-full p-2 bg-bg-surface border border-border-default rounded text-xs text-text-primary font-mono outline-none focus:border-border-default"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-text-secondary mb-1">Extra Cost</label>
          <input
            type="number"
            min="0"
            value={extraCostAmount}
            onChange={(e) => setExtraCostAmount(e.target.value)}
            placeholder="0"
            className="w-full p-2 bg-bg-surface border border-border-default rounded text-xs text-text-primary font-mono outline-none focus:border-border-default"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-text-secondary mb-1">UPI ID</label>
          <input
            type="text"
            value={customUpiId}
            onChange={(e) => setCustomUpiId(e.target.value)}
            placeholder="username@bank"
            className="w-full p-2 bg-bg-surface border border-border-default rounded text-xs text-text-primary font-mono outline-none focus:border-border-default"
          />
        </div>
      </div>

      {upiError && (
        <div
          role="alert"
          className="rounded-lg bg-bg-surface border border-input-border-error p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-2 text-accent-critical">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span className="font-medium">{upiError}</span>
          </div>
          {onOpenUpiSettings && (
            <button
              type="button"
              onClick={onOpenUpiSettings}
              className="px-3.5 py-2 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
            >
              <span>Configure UPI ID</span>
              <ArrowUpRight size={13} />
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="flex items-center gap-3">
          <div className="text-xs text-text-secondary font-medium">Total</div>
          <div className="text-xl sm:text-2xl font-bold text-text-primary tabular-figures">
            {formatCurrencyAmount(grandTotal, selectedClient?.currency)}
          </div>
          {discount > 0 && (
            <span className="text-xs text-text-secondary tabular-figures">
              (-{formatCurrencyAmount(discount, selectedClient?.currency)})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {editingInvoiceId && <Button type="button" variant="ghost" size="sm" onClick={onCancelEdit}>Cancel</Button>}
          <Button type="button" variant="primary" size="sm" onClick={onGenerateInvoice} disabled={isGenerating || (canWrite && !selectedClientId)} className="gap-1.5">
            {isGenerating ? <><Loader2 size={13} className="animate-spin" /><span>Generating...</span></> : <>{!canWrite ? <Lock size={12} /> : <IndianRupee size={13} />}<span>{editingInvoiceId ? 'Save' : 'Generate PDF'}</span></>}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default InvoiceFormCard;
