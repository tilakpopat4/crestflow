import React from 'react';
import { AlertCircle } from 'lucide-react';
import { GST_RATE_SLABS } from '../../config/gstConfig';
import { validateIndianPincode } from '../../shared/gstValidation';
import { GstAddress, GstRegistrationType } from '../../types';
import { SelectDropdown } from '../ui/SelectDropdown';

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
  entityTypeLabel?: string;
  defaultRate: number;
  setDefaultRate: (val: number) => void;
  invoicePrefix: string;
  setInvoicePrefix: (val: string) => void;
  inputCls: string;
}

/**
 * Legal/trade name, registered address, GSTIN-locked PAN, and default GST rate/prefix fields.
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
  entityTypeLabel,
  defaultRate,
  setDefaultRate,
  invoicePrefix,
  setInvoicePrefix,
  inputCls,
}) => {
  const pinCheck: { valid: boolean; error?: string } =
    isRegistered && address.pincode.trim().length > 0 ? validateIndianPincode(address.pincode) : { valid: true };

  return (
    <>
      <div>
        <label htmlFor="gst-legal-name" className="block text-xs font-semibold text-text-primary mb-1.5">
          Legal name (as per REG-06) {isRegistered && <span className="text-accent-critical">*</span>}
        </label>
        <input
          id="gst-legal-name"
          type="text"
          value={legalName}
          disabled={!isRegistered}
          onChange={(e) => setLegalName(e.target.value)}
          placeholder="Exact legal business or proprietor name"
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
          placeholder="Registered address line 1 *"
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
          placeholder="City *"
          aria-label="City"
          className={`${inputCls} disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
        />
        <div>
          <input
            type="text"
            maxLength={6}
            value={address.pincode}
            disabled={!isRegistered}
            onChange={(e) => setAddress({ ...address, pincode: e.target.value.replace(/\D/g, '') })}
            placeholder="PIN code (6 digits, e.g. 400001) *"
            aria-label="Pincode"
            className={`${inputCls} font-mono disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
          />
          {!pinCheck.valid && (
            <p className="mt-1 flex items-center gap-1 text-[11px] text-accent-critical">
              <AlertCircle size={12} className="shrink-0" />
              <span>{pinCheck.error}</span>
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="gst-pan" className="block text-xs font-semibold text-text-primary mb-1.5">
          PAN (locked to GSTIN)
        </label>
        <input
          id="gst-pan"
          type="text"
          maxLength={10}
          value={pan}
          readOnly
          disabled
          placeholder="Auto-derived from GSTIN"
          className={`${inputCls} font-mono uppercase bg-btn-disabled-bg text-btn-disabled-fg cursor-not-allowed`}
        />
        {isRegistered && entityTypeLabel && (
          <p className="mt-1 text-[11px] text-text-secondary">
            Entity: {entityTypeLabel}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="gst-default-rate" className="block text-xs font-semibold text-text-primary mb-1.5">
            Default GST %
          </label>
          <SelectDropdown
            id="gst-default-rate"
            value={String(regType === 'regular' ? defaultRate : 0)}
            disabled={regType !== 'regular'}
            showPlaceholderOption={false}
            ariaLabel="Default GST %"
            onChange={(val) => setDefaultRate(Number(val))}
            options={GST_RATE_SLABS.map((r) => ({ value: String(r), label: `${r}%` }))}
          />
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

      {regType === 'composition' && (
        <div className="sm:col-span-2 rounded-lg bg-bg-surface-raised border border-border-default p-3 text-xs text-text-secondary">
          <strong className="text-text-primary font-semibold">Section 10 Composition Rules:</strong>{' '}
          You cannot collect GST on invoices (Bill of Supply at 0% tax only), cannot make inter-state outward supplies, and cannot issue Export Invoices under LUT.
        </div>
      )}
    </>
  );
};
