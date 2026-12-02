import React from 'react';
import { Check } from 'lucide-react';

interface ProfileInvoicingSectionProps {
  upiId: string;
  setUpiId: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  servicesDescription: string;
  setServicesDescription: (val: string) => void;
  userId: string;
  handle?: string;
  isSaving: boolean;
  isSaved: boolean;
  isDirty: boolean;
  upiError?: string;
  onSave: () => void;
  onDiscard: () => void;
}

/**
 * Invoicing & Payout Rails settings section.
 * Enforces UPI ID as required for invoice QR generation.
 */
export const ProfileInvoicingSection: React.FC<ProfileInvoicingSectionProps> = ({
  upiId,
  setUpiId,
  phone,
  setPhone,
  servicesDescription,
  setServicesDescription,
  isSaving,
  isSaved,
  isDirty,
  upiError,
  onSave,
  onDiscard,
}) => {
  return (
    <section id="section-invoicing" className="grid grid-cols-1 gap-x-8 gap-y-4 pt-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold text-text-primary">
          Invoicing &amp; payouts
        </h2>
        <p className="mt-1 text-xs text-text-secondary leading-relaxed">
          UPI destination and default invoice details.
        </p>
      </div>

      <div className="rounded-xl bg-bg-surface border border-border-default overflow-hidden">
        <div className="grid grid-cols-1 gap-x-4 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">
          {/* UPI ID / VPA - Required for generating invoices */}
          <div className="sm:col-span-2">
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label htmlFor="invoicing-upi" className="block text-xs font-semibold text-text-primary">
                UPI ID / VPA <span className="text-accent-critical-critical">*</span>
              </label>
              <span className="text-[11px] font-medium text-text-primary">Required for invoices</span>
            </div>
            <input
              id="invoicing-upi"
              type="text"
              required
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g. yourname@okicici"
              className={`block h-10 w-full rounded-lg bg-bg-surface-raised px-3 text-sm text-text-primary border ${
                upiError ? 'border-input-border-error focus:border-input-border-error' : 'border-border-default focus:border-border-strong'
              } placeholder:text-text-secondary outline-none transition-colors`}
            />
            {upiError ? (
              <p className="mt-1 text-xs text-accent-critical-critical font-medium">{upiError}</p>
            ) : (
              <p className="mt-1 text-[11px] text-text-secondary">
                Printed as a scannable payment QR code on every PDF and shareable client invoice.
              </p>
            )}
          </div>

          {/* Contact Phone */}
          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label htmlFor="invoicing-phone" className="block text-xs font-semibold text-text-primary">
                Phone number
              </label>
              <span className="text-[11px] text-text-secondary">Optional</span>
            </div>
            <input
              id="invoicing-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +91 98765 43210"
              className="block h-10 w-full rounded-lg bg-bg-surface-raised px-3 text-sm text-text-primary border border-border-default placeholder:text-text-secondary focus:border-border-strong outline-none transition-colors"
            />
          </div>

          {/* Default Services Description */}
          <div className="sm:col-span-2">
            <label htmlFor="invoicing-services" className="mb-1.5 block text-xs font-semibold text-text-primary">
              Default invoice item
            </label>
            <input
              id="invoicing-services"
              type="text"
              value={servicesDescription}
              onChange={(e) => setServicesDescription(e.target.value)}
              placeholder="e.g. Video Editing Services"
              className="block h-10 w-full rounded-lg bg-bg-surface-raised px-3 text-sm text-text-primary border border-border-default placeholder:text-text-secondary focus:border-border-strong outline-none transition-colors"
            />
          </div>
        </div>

        {/* Section Action Bar */}
        <div className="flex min-h-14 flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-border-default px-5 py-3 sm:px-6">
          <p className="mr-auto flex items-center gap-1.5 text-xs text-text-secondary">
            {isSaved ? (
              <span className="inline-flex items-center gap-1 text-text-primary font-medium">
                <Check size={13} />
                <span>Saved</span>
              </span>
            ) : isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-text-primary font-medium">
                <span className="size-1.5 rounded-full bg-bg-surface-raised" />
                <span>Unsaved changes</span>
              </span>
            ) : (
              <span>Up to date</span>
            )}
          </p>

          {isDirty && (
            <button
              type="button"
              disabled={isSaving}
              onClick={onDiscard}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-bg-surface-raised hover:bg-bg-surface-raised border border-border-default px-3.5 text-xs font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
            >
              Discard
            </button>
          )}

          <button
            type="button"
            disabled={isSaving || !isDirty}
            onClick={onSave}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg text-text-primary px-4 text-xs font-semibold cursor-pointer"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </section>
  );
};

export default ProfileInvoicingSection;
