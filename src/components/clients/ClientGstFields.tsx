import React, { useState } from 'react';
import { GST_STATES, getGstStateByCode } from '../../config/gstConfig';
import { validateGstin } from '../../shared/gstValidation';
import { GstAddress } from '../../types';

interface ClientGstFieldsProps {
  clientType: 'business' | 'individual';
  setClientType: (v: 'business' | 'individual') => void;
  gstin: string;
  setGstin: (v: string) => void;
  legalName: string;
  setLegalName: (v: string) => void;
  stateCode: string;
  setStateCode: (v: string) => void;
  billingAddress: GstAddress;
  setBillingAddress: (v: GstAddress) => void;
}

const inputCls =
  'w-full px-3 py-2 bg-bg-surface border border-border-default rounded-lg text-xs text-text-primary placeholder:text-text-secondary focus:border-border-default outline-none';

/**
 * Optional client GSTIN, legal name, state, and billing address fields for ClientFormModal.
 */
export const ClientGstFields: React.FC<ClientGstFieldsProps> = ({
  clientType,
  setClientType,
  gstin,
  setGstin,
  legalName,
  setLegalName,
  stateCode,
  setStateCode,
  billingAddress,
  setBillingAddress,
}) => {
  const [gstinError, setGstinError] = useState('');

  const handleGstinChange = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
    setGstin(clean);
    if (clean.length >= 2) {
      const st = getGstStateByCode(clean.slice(0, 2));
      if (st) setStateCode(st.code);
    }
    if (!clean) {
      setGstinError('');
    } else if (clean.length === 15) {
      const check = validateGstin(clean, clean.slice(0, 2));
      setGstinError(check.valid ? '' : check.error || 'Invalid GSTIN.');
    } else {
      setGstinError('GSTIN is 15 characters, e.g. 24ABCDE1234F1Z5.');
    }
  };

  return (
    <div className="md:col-span-2 pt-3 border-t border-border-default space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-text-primary">GST &amp; billing details (optional)</span>
        <select
          value={clientType}
          onChange={(e) => setClientType(e.target.value as 'business' | 'individual')}
          aria-label="Client type"
          className="px-2.5 py-1 bg-bg-surface border border-border-default rounded-lg text-xs text-text-primary"
        >
          <option value="business">Business (B2B)</option>
          <option value="individual">Individual (B2C)</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <input
            type="text"
            maxLength={15}
            value={gstin}
            onChange={(e) => handleGstinChange(e.target.value)}
            placeholder="Client GSTIN (optional)"
            aria-label="Client GSTIN"
            className={`${inputCls} font-mono uppercase`}
          />
          {gstinError && <p className="mt-1 text-[11px] text-accent-critical-status">{gstinError}</p>}
        </div>

        <select
          value={stateCode}
          onChange={(e) => setStateCode(e.target.value)}
          aria-label="Client billing state"
          className={inputCls}
        >
          <option value="">Billing state (for GST)</option>
          {GST_STATES.map((s) => (
            <option key={s.code} value={s.code}>
              {s.code} — {s.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={legalName}
          onChange={(e) => setLegalName(e.target.value)}
          placeholder="Client legal name (if different)"
          aria-label="Client legal name"
          className={inputCls}
        />

        <input
          type="text"
          value={billingAddress.line1}
          onChange={(e) => setBillingAddress({ ...billingAddress, line1: e.target.value })}
          placeholder="Billing address line 1"
          aria-label="Billing address line 1"
          className={inputCls}
        />

        <input
          type="text"
          value={billingAddress.city}
          onChange={(e) => setBillingAddress({ ...billingAddress, city: e.target.value })}
          placeholder="Billing city"
          aria-label="Billing city"
          className={inputCls}
        />

        <input
          type="text"
          maxLength={6}
          value={billingAddress.pincode}
          onChange={(e) =>
            setBillingAddress({ ...billingAddress, pincode: e.target.value.replace(/\D/g, '') })
          }
          placeholder="Billing pincode"
          aria-label="Billing pincode"
          className={`${inputCls} font-mono`}
        />
      </div>
    </div>
  );
};
