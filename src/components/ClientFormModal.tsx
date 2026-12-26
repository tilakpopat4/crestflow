import React from 'react';
import { X, Mail } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { getCurrencySymbol } from '../lib/currencyUtils';
import { RatesCurrencySelector } from './RatesCurrencySelector';
import { RatesBasisSelector } from './RatesBasisSelector';
import { ClientGstFields } from './clients/ClientGstFields';
import { GstAddress } from '../types';
import { FreelancerCraftConfig, getFreelancerCraftConfig } from '../lib/freelancerCraft';
import './clients/client-card-g2.css';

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
  isSubmitting?: boolean;
  formData: ClientFormData;
  setFormData: React.Dispatch<React.SetStateAction<ClientFormData>>;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  craftConfig?: FreelancerCraftConfig;
}

const inputCls =
  'cf-client-form-input w-full px-3.5 py-2.5 text-xs placeholder:text-text-secondary outline-none';

export const ClientFormModal: React.FC<ClientFormModalProps> = ({
  isOpen,
  isEditing,
  isSubmitting = false,
  formData,
  setFormData,
  onSubmit,
  onClose,
  craftConfig: providedCraftConfig,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const craftConfig = providedCraftConfig || getFreelancerCraftConfig(null);

  if (!isOpen) return null;

  const currencySymbol = getCurrencySymbol(formData.currency);

  const update = (key: keyof ClientFormData, val: any) =>
    setFormData((prev) => ({ ...prev, [key]: val }));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto cursor-pointer select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cf-client-form-dialog max-w-2xl w-full p-5 sm:p-6 space-y-5 animate-in fade-in zoom-in-95 cursor-default max-h-[92vh] overflow-y-auto"
      >
        <div className="flex justify-between items-center border-b border-border-default/60 pb-3.5">
          <h3 className="text-base sm:text-lg font-bold tracking-[-0.02em] text-text-primary">
            {isEditing ? 'Edit Client Profile' : 'Add New Client Profile'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close client form"
            className="cf-client-action-bubble p-2 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">Client Name *</label>
            <input required type="text" value={formData.name} onChange={(e) => update('name', e.target.value)} className={inputCls} placeholder="e.g. Acme Media Studio" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">Phone Number *</label>
            <input required type="tel" value={formData.phone} onChange={(e) => update('phone', e.target.value)} className={inputCls} placeholder="+91 98765 43210" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">Email Address (Optional)</label>
            <input type="email" value={formData.email} onChange={(e) => update('email', e.target.value)} className={inputCls} placeholder="client@example.com" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">Instagram (Optional)</label>
            <input type="text" value={formData.instagram} onChange={(e) => update('instagram', e.target.value)} className={inputCls} placeholder="@username or link" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">Acquisition Source</label>
            <input type="text" value={formData.clientFrom} onChange={(e) => update('clientFrom', e.target.value)} className={inputCls} placeholder="e.g. LinkedIn, Referral" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">Work Experience (Optional)</label>
            <input type="text" value={formData.workExperience} onChange={(e) => update('workExperience', e.target.value)} className={inputCls} placeholder="e.g. 6 months, 20+ videos" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">Last Payment Received Date *</label>
            <input required type="date" value={formData.lastPaymentDate} onChange={(e) => update('lastPaymentDate', e.target.value)} className={inputCls} />
          </div>

          {/* Payment Currency Switcher */}
          <div className="space-y-1 md:col-span-2">
            <RatesCurrencySelector
              currency={formData.currency || 'INR'}
              onChange={(curr) => update('currency', curr)}
              shouldReduceMotion={shouldReduceMotion}
            />
            <p className="text-[11px] text-text-secondary">
              Selected currency applies to invoices, work items, and rate calculations for this client.
            </p>
          </div>

          {/* Payment Basis Switcher - Borderless, clean light button backgrounds */}
          <div className="md:col-span-2">
            <RatesBasisSelector
              paymentBasis={formData.paymentBasis}
              onChange={(basis) => update('paymentBasis', basis)}
              shouldReduceMotion={shouldReduceMotion}
              craftConfig={craftConfig}
            />
          </div>

          {formData.paymentBasis === 'monthly_retainer' ? (
            <div className="cf-client-form-section space-y-1.5 md:col-span-2 p-4">
              <label className="block text-xs font-semibold text-text-primary">
                Fixed Monthly Amount ({currencySymbol}) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-secondary">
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
                  className={`${inputCls} pl-8 tabular-nums !bg-bg-surface`}
                  placeholder="25000"
                />
              </div>
              <p className="text-[11px] text-text-secondary mt-1">
                Invoices for this client will automatically bill this exact fixed amount each month.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-secondary">
                {craftConfig.defaultRateLabel} ({currencySymbol}) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-secondary">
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

          {craftConfig.showShootRate && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-secondary">
                On Site Shoot Rate ({currencySymbol})
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-secondary">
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
          )}

          <div className={`space-y-1.5 ${craftConfig.showShootRate ? 'md:col-span-2' : ''}`}>
            <label className="block text-xs font-semibold text-text-secondary">
              {craftConfig.websiteRateLabel} ({currencySymbol})
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-secondary">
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

          <div className="cf-client-form-section md:col-span-2 p-3.5 sm:p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="cf-client-action-bubble h-9 w-9 inline-flex items-center justify-center shrink-0 text-text-primary">
                <Mail size={16} />
              </span>
              <div className="min-w-0">
                <label
                  htmlFor="emailRemindersModalToggle"
                  className="text-xs font-semibold text-text-primary cursor-pointer block"
                >
                  Enable Overdue Payment Email Reminders
                </label>
                <p className="text-[11px] text-text-secondary">
                  Automatically draft email reminders and alerts when payment is due.
                </p>
              </div>
            </div>
            <input
              id="emailRemindersModalToggle"
              type="checkbox"
              checked={formData.emailRemindersEnabled}
              onChange={(e) => update('emailRemindersEnabled', e.target.checked)}
              className="w-4 h-4 accent-text-primary rounded cursor-pointer shrink-0"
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

          <div className="md:col-span-2 flex justify-end gap-2.5 pt-3.5 border-t border-border-default/60">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="cf-client-action-bubble px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cf-client-form-btn-primary px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Client Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ClientFormModal;
