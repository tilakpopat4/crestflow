import React from 'react';
import { AlertCircle, AlertTriangle } from 'lucide-react';
import { GstRegistrationType } from '../../types';
import { getIndianFinancialYearFull, validateLutArn } from '../../shared/gstValidation';

interface ProfileGstExtrasProps {
  regType: GstRegistrationType;
  stateCode: string;
  lutNumber: string;
  setLutNumber: (v: string) => void;
  lutFy: string;
  setLutFy: (v: string) => void;
  turnoverOver5Cr: boolean;
  setTurnoverOver5Cr: (v: boolean) => void;
  showOnPublic: boolean;
  setShowOnPublic: (v: boolean) => void;
  inputCls: string;
}

/**
 * Export LUT (Rule 96A), >₹5 Cr e-invoicing / SAC notice, and public-profile visibility controls.
 */
export const ProfileGstExtras: React.FC<ProfileGstExtrasProps> = ({
  regType,
  stateCode,
  lutNumber,
  setLutNumber,
  lutFy,
  setLutFy,
  turnoverOver5Cr,
  setTurnoverOver5Cr,
  showOnPublic,
  setShowOnPublic,
  inputCls,
}) => {
  const isRegistered = regType !== 'unregistered';
  const activeFy = getIndianFinancialYearFull();
  const lutCheck =
    regType === 'regular' && lutNumber.trim().length > 0
      ? validateLutArn({
          lutNumber,
          supplierStateCode: stateCode || undefined,
          lutFinancialYear: lutFy,
          requireFinancialYear: true,
        })
      : { valid: true, error: undefined };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:col-span-2">
        <div>
          <label htmlFor="gst-lut-no" className="block text-xs font-semibold text-text-primary mb-1.5">
            Export LUT ARN <span className="text-text-secondary font-normal">(Form RFD-11, Regular only)</span>
          </label>
          <input
            id="gst-lut-no"
            type="text"
            maxLength={15}
            value={regType === 'regular' ? lutNumber : ''}
            disabled={regType !== 'regular'}
            onChange={(e) => {
              const clean = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
              setLutNumber(clean);
              if (clean && !lutFy) setLutFy(activeFy);
            }}
            placeholder={`e.g. AD${stateCode || '27'}04${activeFy.slice(2, 4)}000123A`}
            className={`${inputCls} font-mono uppercase disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
          />
        </div>
        <div>
          <label htmlFor="gst-lut-fy" className="block text-xs font-semibold text-text-primary mb-1.5">
            LUT Financial Year <span className="text-text-secondary font-normal">(Active: {activeFy})</span>
          </label>
          <input
            id="gst-lut-fy"
            type="text"
            maxLength={7}
            value={regType === 'regular' ? lutFy : ''}
            disabled={regType !== 'regular'}
            onChange={(e) => setLutFy(e.target.value.replace(/[^0-9-]/g, '').slice(0, 7))}
            placeholder={activeFy}
            className={`${inputCls} font-mono disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
          />
        </div>
        {!lutCheck.valid && lutCheck.error && (
          <p className="sm:col-span-2 flex items-center gap-1.5 text-xs text-accent-critical">
            <AlertCircle size={13} className="shrink-0" />
            <span>{lutCheck.error}</span>
          </p>
        )}
      </div>

      <label className="sm:col-span-2 flex items-start gap-2.5 text-xs text-text-secondary cursor-pointer">
        <input
          type="checkbox"
          checked={turnoverOver5Cr}
          disabled={regType !== 'regular'}
          onChange={(e) => setTurnoverOver5Cr(e.target.checked)}
          className="mt-0.5"
        />
        <span>My aggregate annual turnover exceeds ₹5 crore (enforces 6-digit SAC &amp; IRP e-invoice norms)</span>
      </label>

      {regType === 'regular' && turnoverOver5Cr && (
        <div className="sm:col-span-2 flex items-start gap-2 rounded-lg bg-bg-surface-raised border border-border-default p-3 text-xs text-text-primary">
          <AlertTriangle size={15} className="shrink-0 mt-0.5 text-status-pending" />
          <span>
            Notification 78/2020 &amp; Rule 48(4): 6-digit SAC codes are enforced on all invoices, and B2B/Export Tax Invoices require an IRP IRN from einvoice1.gst.gov.in.
          </span>
        </div>
      )}

      <label className="sm:col-span-2 flex items-start gap-2.5 text-xs text-text-secondary cursor-pointer">
        <input
          type="checkbox"
          checked={showOnPublic}
          disabled={!isRegistered}
          onChange={(e) => setShowOnPublic(e.target.checked)}
          className="mt-0.5"
        />
        <span>Show GSTIN on my public profile (off by default)</span>
      </label>
    </>
  );
};
