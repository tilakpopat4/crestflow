import React from 'react';
import { X, Mail } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { getCurrencySymbol } from '../lib/currencyUtils';
import { RatesCurrencySelector } from './RatesCurrencySelector';
import { RatesBasisSelector } from './RatesBasisSelector';
import { ClientGstFields } from './clients/ClientGstFields';
import { GstAddress } from '../types';

export interface ClientFormData {
  name: string;
  phone: string;
  email: string;
  currency?: string;
  logoUrl: string;
  instagram: string;
  clientFrom: string;
  workExperience: string;
  paymentBasis: 'per_reel' | 'monthly_retainer';
  monthlyRetainerAmount: string;
  defaultRate: string;
  onSiteShootRate: string;
  websiteMakingRate: string;
  lastPaymentDate: string;
  emailRemindersEnabled: boolean;
  clientType?: 'business' | 'individual';
  gstin?: string;
  legalName?: string;
  stateCode?: string;
  billingAddress?: GstAddress;
}

interface ClientFormModalProps {
  isOpen: boolean;
  isEditing: string | null;
  formData: ClientFormData;
  setFormData: React.Dispatch<React.SetStateAction<ClientFormData>>;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

const inputCls =
  'w-full border border-surface-400 rounded-lg px-3.5 py-2 text-xs bg-surface-800 text-text-primary placeholder:text-text-muted outline-none transition-colors focus:border-surface-300';

export const ClientFormModal: React.FC<ClientFormModalProps> = ({
  isOpen,
  isEditing,
  formData,
  setFormData,
  onSubmit,
  onClose,
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (!isOpen) return null;

  const currencySymbol = getCurrencySymbol(formData.currency);

  const update = (key: keyof ClientFormData, val: any) =>
    setFormData((prev) => ({ ...prev, [key]: val }));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/25 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto cursor-pointer select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface-700 rounded-xl border border-surface-400 text-text-primary shadow-2xl max-w-2xl w-full p-5 sm:p-6 space-y-5 animate-in fade-in zoom-in-95 cursor-default max-h-[92vh] overflow-y-auto"
      >
        <div className="flex justify-between items-center border-b border-surface-400/80 pb-3">
          <h3 className="text-base sm:text-lg font-bold text-text-primary">
            {isEditing ? 'Edit Client Profile' : 'Add New Client Profile'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-text-muted hover:text-text-primary p-1 rounded-lg cursor-pointer border-0 bg-transparent transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#A1A1AA] dark:text-[#A1A1AA]">Client Name *</label>
            <input required type="text" value={formData.name} onChange={(e) => update('name', e.target.value)} className={inputCls} placeholder="e.g. Acme Media Studio" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#A1A1AA] dark:text-[#A1A1AA]">Phone Number *</label>
            <input required type="tel" value={formData.phone} onChange={(e) => update('phone', e.target.value)} className={inputCls} placeholder="+91 98765 43210" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#A1A1AA] dark:text-[#A1A1AA]">Email Address (Optional)</label>
            <input type="email" value={formData.email} onChange={(e) => update('email', e.target.value)} className={inputCls} placeholder="client@example.com" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#A1A1AA] dark:text-[#A1A1AA]">Logo URL (Optional)</label>
            <input type="url" value={formData.logoUrl} onChange={(e) => update('logoUrl', e.target.value)} className={inputCls} placeholder="https://example.com/logo.png" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#A1A1AA] dark:text-[#A1A1AA]">Instagram (Optional)</label>
            <input type="text" value={formData.instagram} onChange={(e) => update('instagram', e.target.value)} className={inputCls} placeholder="@username or link" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#A1A1AA] dark:text-[#A1A1AA]">Acquisition Source</label>
            <input type="text" value={formData.clientFrom} onChange={(e) => update('clientFrom', e.target.value)} className={inputCls} placeholder="e.g. LinkedIn, Referral" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#A1A1AA] dark:text-[#A1A1AA]">Work Experience (Optional)</label>
            <input type="text" value={formData.workExperience} onChange={(e) => update('workExperience', e.target.value)} className={inputCls} placeholder="e.g. 6 months, 20+ videos" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#A1A1AA] dark:text-[#A1A1AA]">Last Payment Received Date *</label>
            <input required type="date" value={formData.lastPaymentDate} onChange={(e) => update('lastPaymentDate', e.target.value)} className={inputCls} />
          </div>

          {/* Payment Currency Switcher */}
          <div className="space-y-1 md:col-span-2">
            <RatesCurrencySelector
              currency={formData.currency || 'INR'}
              onChange={(curr) => update('currency', curr)}
              shouldReduceMotion={shouldReduceMotion}
            />
            <p className="text-[11px] text-[#A1A1AA] dark:text-[#A1A1AA]">
              Selected currency applies to invoices, work items, and rate calculations for this client.
            </p>
          </div>

          {/* Payment Basis Switcher - Borderless, clean light button backgrounds */}
          <div className="md:col-span-2">
            <RatesBasisSelector
              paymentBasis={formData.paymentBasis}
              onChange={(basis) => update('paymentBasis', basis)}
              shouldReduceMotion={shouldReduceMotion}
            />
          </div>

          {formData.paymentBasis === 'monthly_retainer' ? (
            <div className="space-y-1.5 md:col-span-2 p-3.5 bg-[#131318] dark:bg-[#131318]/60 rounded-xl">
              <label className="block text-xs font-semibold text-[#F7F7F8] dark:text-[#F7F7F8]">
                Fixed Monthly Retainer ({currencySymbol}) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#A1A1AA]">
                  {currencySymbol}
                </span>
                <input
                  required
                  type="number"
                  min="0"
                  value={formData.monthlyRetainerAmount || formData.defaultRate}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      monthlyRetainerAmount: e.target.value,
                      defaultRate: e.target.value,
                    }))
                  }
                  className="w-full border border-surface-400 rounded-lg pl-8 pr-3.5 py-2 text-xs bg-surface-800 text-text-primary outline-none focus:border-surface-300 font-mono tabular-nums"
                  placeholder="25000"
                />
              </div>
              <p className="text-[11px] text-text-muted mt-1">
                Invoices for this client will automatically bill this exact fixed amount each month.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-secondary">
                Default Rate per Reel ({currencySymbol}) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-muted">
                  {currencySymbol}
                </span>
                <input
                  required
                  type="number"
                  min="0"
                  value={formData.defaultRate}
                  onChange={(e) => update('defaultRate', e.target.value)}
                  className={`${inputCls} pl-8`}
                  placeholder="1500"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">
              On Site Shoot Rate ({currencySymbol})
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-muted">
                {currencySymbol}
              </span>
              <input
                type="number"
                min="0"
                value={formData.onSiteShootRate}
                onChange={(e) => update('onSiteShootRate', e.target.value)}
                className={`${inputCls} pl-8`}
                placeholder="5000"
              />
            </div>
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-semibold text-text-secondary">
              Website Making Rate ({currencySymbol})
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-muted">
                {currencySymbol}
              </span>
              <input
                type="number"
                min="0"
                value={formData.websiteMakingRate}
                onChange={(e) => update('websiteMakingRate', e.target.value)}
                className={`${inputCls} pl-8`}
                placeholder="15000"
              />
            </div>
          </div>

          <div className="md:col-span-2 p-3 bg-surface-800 border border-surface-400 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Mail size={18} className="text-accent shrink-0" />
              <div>
                <label
                  htmlFor="emailRemindersModalToggle"
                  className="text-xs font-bold text-text-primary cursor-pointer"
                >
                  Enable Overdue Payment Email Reminders
                </label>
                <p className="text-[11px] text-text-muted">
                  Automatically draft email reminders and alerts when payment is due.
                </p>
              </div>
            </div>
            <input
              id="emailRemindersModalToggle"
              type="checkbox"
              checked={formData.emailRemindersEnabled}
              onChange={(e) => update('emailRemindersEnabled', e.target.checked)}
              className="w-4 h-4 accent-accent rounded cursor-pointer shrink-0"
            />
          </div>

          <ClientGstFields
            clientType={formData.clientType || 'business'}
            setClientType={(v) => update('clientType', v)}
            gstin={formData.gstin || ''}
            setGstin={(v) => update('gstin', v)}
            legalName={formData.legalName || ''}
            setLegalName={(v) => update('legalName', v)}
            stateCode={formData.stateCode || ''}
            setStateCode={(v) => update('stateCode', v)}
            billingAddress={formData.billingAddress || { line1: '', city: '', pincode: '' }}
            setBillingAddress={(v) => update('billingAddress', v)}
          />

          <div className="md:col-span-2 flex justify-end gap-2.5 pt-3 border-t border-surface-400/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-600 text-xs font-semibold transition-colors cursor-pointer border-0 bg-transparent"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-accent hover:bg-accent-hover text-white px-5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer border-0 shadow-xs"
            >
              {isEditing ? 'Save Changes' : 'Save Client Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ClientFormModal;
