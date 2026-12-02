import React from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { GstRegistrationType } from '../../types';

interface ProfileGstExtrasProps {
  regType: GstRegistrationType;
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
 * Export LUT, >₹5 Cr e-invoicing notice, and public-profile visibility controls for ProfileGstSection.
 */
export const ProfileGstExtras: React.FC<ProfileGstExtrasProps> = ({
  regType,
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

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:col-span-2">
        <div>
          <label htmlFor="gst-lut-no" className="block text-xs font-semibold text-text-primary mb-1.5">
            Export LUT Number <span className="text-text-secondary font-normal">(optional, zero-rated exports)</span>
          </label>
          <input
            id="gst-lut-no"
            type="text"
            value={lutNumber}
            disabled={regType !== 'regular'}
            onChange={(e) => setLutNumber(e.target.value.toUpperCase())}
            placeholder="e.g. AD270425000123A"
            className={`${inputCls} font-mono uppercase disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
          />
        </div>
        <div>
          <label htmlFor="gst-lut-fy" className="block text-xs font-semibold text-text-primary mb-1.5">
            LUT Financial Year
          </label>
          <input
            id="gst-lut-fy"
            type="text"
            maxLength={7}
            value={lutFy}
            disabled={regType !== 'regular'}
            onChange={(e) => setLutFy(e.target.value)}
            placeholder="e.g. 2026-27"
            className={`${inputCls} font-mono disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
          />
        </div>
      </div>

      <label className="sm:col-span-2 flex items-start gap-2.5 text-xs text-text-secondary cursor-pointer">
        <input
          type="checkbox"
          checked={turnoverOver5Cr}
          onChange={(e) => setTurnoverOver5Cr(e.target.checked)}
          className="mt-0.5"
        />
        <span>My aggregate turnover may exceed ₹5 crore</span>
      </label>

      {turnoverOver5Cr && (
        <div className="sm:col-span-2 flex items-start gap-2 rounded-lg bg-bg-surface-raised border border-border-default p-3 text-xs text-text-primary">
          <AlertTriangle size={15} className="shrink-0 mt-0.5" />
          <span>Live IRP e-invoicing API is not integrated; you can attach IRN/Ack numbers manually on invoices.</span>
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

      <p className="sm:col-span-2 flex items-center gap-1.5 text-[11px] text-text-secondary">
        <ShieldCheck size={13} className="shrink-0" />
        <span>Changing GSTIN or address never alters already-issued invoices.</span>
      </p>
    </>
  );
};
