import React from 'react';
import { GST_RATE_SLABS } from '../../config/gstConfig';
import { GstAddress, GstRegistrationType } from '../../types';

interface ProfileGstAddressFieldsProps {
  regType: GstRegistrationType;
  isRegistered: boolean;
  legalName: string;
  setLegalName: (val: string) => void;
  tradeName: string;
  setTradeName: (val: string) => void;
  address: GstAddress;
  setAddress: (val: GstAddress) => void;
  pan: string;
  setPan: (val: string) => void;
  defaultRate: number;
  setDefaultRate: (val: number) => void;
  invoicePrefix: string;
  setInvoicePrefix: (val: string) => void;
  inputCls: string;
}

/**
 * Legal/trade name, registered address, PAN, and default GST rate/prefix fields for GST settings.
 */
export const ProfileGstAddressFields: React.FC<ProfileGstAddressFieldsProps> = ({
  regType,
  isRegistered,
  legalName,
  setLegalName,
  tradeName,
  setTradeName,
  address,
  setAddress,
  pan,
  setPan,
  defaultRate,
  setDefaultRate,
  invoicePrefix,
  setInvoicePrefix,
  inputCls,
}) => (
  <>
    <div>
      <label htmlFor="gst-legal-name" className="block text-xs font-semibold text-text-primary mb-1.5">
        Legal name {isRegistered && <span className="text-accent-critical-critical">*</span>}
      </label>
      <input
        id="gst-legal-name"
        type="text"
        value={legalName}
        disabled={!isRegistered}
        onChange={(e) => setLegalName(e.target.value)}
        placeholder="Legal business or personal name"
        className={`${inputCls} disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
      />
    </div>

    <div>
      <label htmlFor="gst-trade-name" className="block text-xs font-semibold text-text-primary mb-1.5">
        Trade name <span className="text-text-secondary font-normal">(optional)</span>
      </label>
      <input
        id="gst-trade-name"
        type="text"
        value={tradeName}
        disabled={!isRegistered}
        onChange={(e) => setTradeName(e.target.value)}
        placeholder="Studio or brand name"
        className={`${inputCls} disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
      />
    </div>

    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
      <input
        type="text"
        value={address.line1}
        disabled={!isRegistered}
        onChange={(e) => setAddress({ ...address, line1: e.target.value })}
        placeholder="Registered address line 1"
        aria-label="Registered address line 1"
        className={`${inputCls} disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
      />
      <input
        type="text"
        value={address.line2 || ''}
        disabled={!isRegistered}
        onChange={(e) => setAddress({ ...address, line2: e.target.value })}
        placeholder="Address line 2 (optional)"
        aria-label="Registered address line 2"
        className={`${inputCls} disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
      />
      <input
        type="text"
        value={address.city}
        disabled={!isRegistered}
        onChange={(e) => setAddress({ ...address, city: e.target.value })}
        placeholder="City"
        aria-label="City"
        className={`${inputCls} disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
      />
      <input
        type="text"
        maxLength={6}
        value={address.pincode}
        disabled={!isRegistered}
        onChange={(e) => setAddress({ ...address, pincode: e.target.value.replace(/\D/g, '') })}
        placeholder="Pincode (6 digits)"
        aria-label="Pincode"
        className={`${inputCls} font-mono disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
      />
    </div>

    <div>
      <label htmlFor="gst-pan" className="block text-xs font-semibold text-text-primary mb-1.5">
        PAN (auto-derived from GSTIN)
      </label>
      <input
        id="gst-pan"
        type="text"
        maxLength={10}
        value={pan}
        disabled={!isRegistered}
        onChange={(e) => setPan(e.target.value.toUpperCase())}
        className={`${inputCls} font-mono uppercase disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
      />
    </div>

    <div className="grid grid-cols-2 gap-3">
      <div>
        <label htmlFor="gst-default-rate" className="block text-xs font-semibold text-text-primary mb-1.5">
          Default GST %
        </label>
        <select
          id="gst-default-rate"
          value={defaultRate}
          disabled={regType !== 'regular'}
          onChange={(e) => setDefaultRate(Number(e.target.value))}
          className={`${inputCls} disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
        >
          {GST_RATE_SLABS.map((r) => (
            <option key={r} value={r}>{r}%</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="gst-prefix" className="block text-xs font-semibold text-text-primary mb-1.5">
          Prefix (max 5)
        </label>
        <input
          id="gst-prefix"
          type="text"
          maxLength={5}
          value={invoicePrefix}
          onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          className={`${inputCls} font-mono uppercase`}
        />
      </div>
    </div>
  </>
);
