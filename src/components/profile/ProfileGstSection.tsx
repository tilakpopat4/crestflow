import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { User } from 'firebase/auth';
import { GST_STATES, getGstStateByCode } from '../../config/gstConfig';
import { validateGstin } from '../../shared/gstValidation';
import { GstAddress, GstRegistrationType, UserProfilePrivate } from '../../types';
import { useAccess } from '../../hooks/useAccess';
import { useToast } from '../../context/ToastContext';
import { ProfileGstAddressFields } from './ProfileGstAddressFields';
import { ProfileGstExtras } from './ProfileGstExtras';

interface ProfileGstSectionProps {
  user: User;
  privateSettings: UserProfilePrivate | null;
}

const EMPTY_ADDR: GstAddress = { line1: '', line2: '', city: '', pincode: '' };

/**
 * Optional GST registration, address, and invoicing preferences (Settings > Invoicing & payouts).
 * Stored strictly in owner-only private profile via Worker validation.
 */
export const ProfileGstSection: React.FC<ProfileGstSectionProps> = ({ user, privateSettings }) => {
  const access = useAccess();
  const { showToast } = useToast();

  const [regType, setRegType] = useState<GstRegistrationType>('unregistered');
  const [gstin, setGstin] = useState('');
  const [legalName, setLegalName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [address, setAddress] = useState<GstAddress>(EMPTY_ADDR);
  const [stateCode, setStateCode] = useState('');
  const [pan, setPan] = useState('');
  const [defaultRate, setDefaultRate] = useState(18);
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [turnoverOver5Cr, setTurnoverOver5Cr] = useState(false);
  const [lutNumber, setLutNumber] = useState('');
  const [lutFy, setLutFy] = useState('');
  const [showOnPublic, setShowOnPublic] = useState(false);
  const [gstinError, setGstinError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  useEffect(() => {
    if (!privateSettings) return;
    setRegType(privateSettings.gstRegistrationType || 'unregistered');
    setGstin(privateSettings.gstin || '');
    setLegalName(privateSettings.legalName || '');
    setTradeName(privateSettings.tradeName || '');
    setAddress(privateSettings.registeredAddress || EMPTY_ADDR);
    setStateCode(privateSettings.stateCode || '');
    setPan(privateSettings.pan || '');
    setDefaultRate(privateSettings.defaultGstRate ?? 18);
    setInvoicePrefix(privateSettings.invoicePrefix || 'INV');
    setTurnoverOver5Cr(Boolean(privateSettings.turnoverOver5CrConfirmed));
    setLutNumber(privateSettings.lutNumber || '');
    setLutFy(privateSettings.lutFinancialYear || '');
    setShowOnPublic(Boolean(privateSettings.showGstinOnPublicProfile));
  }, [privateSettings]);

  const handleGstinChange = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
    setGstin(clean);
    if (clean.length >= 2) {
      const st = getGstStateByCode(clean.slice(0, 2));
      if (st) setStateCode(st.code);
    }
    if (clean.length >= 12) setPan(clean.slice(2, 12));
    if (clean.length === 15) {
      const res = validateGstin(clean, clean.slice(0, 2));
      setGstinError(res.valid ? '' : res.error || 'Invalid GSTIN.');
    } else if (clean.length > 0) {
      setGstinError('GSTIN is 15 characters, e.g. 24ABCDE1234F1Z5.');
    } else {
      setGstinError('');
    }
  };

  const handleSave = async () => {
    if (!access.requireAccess('update_gst', 'Activate a plan to save GST registration settings.')) return;
    if (regType !== 'unregistered') {
      const check = validateGstin(gstin, stateCode);
      if (!check.valid) {
        setGstinError(check.error || 'Invalid GSTIN.');
        return;
      }
      if (!legalName.trim() || !address.line1.trim() || !address.city.trim() || !address.pincode.trim()) {
        showToast('Enter legal name and complete registered address.', 'warning');
        return;
      }
    }
    setIsSaving(true);
    setSavedOk(false);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/gst/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          gstRegistrationType: regType,
          gstin: gstin.trim(),
          legalName: legalName.trim(),
          tradeName: tradeName.trim(),
          registeredAddress: address,
          stateCode,
          pan: pan.trim(),
          defaultGstRate: defaultRate,
          invoicePrefix: invoicePrefix.trim().toUpperCase().slice(0, 5) || 'INV',
          turnoverOver5CrConfirmed: turnoverOver5Cr,
          lutNumber: lutNumber.trim().toUpperCase(),
          lutFinancialYear: lutFy.trim(),
          showGstinOnPublicProfile: showOnPublic,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to save GST settings.');
      setSavedOk(true);
      showToast('GST settings saved.', 'success');
      setTimeout(() => setSavedOk(false), 2500);
    } catch (err: any) {
      showToast(err?.message || 'Could not save GST settings.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const isRegistered = regType !== 'unregistered';
  const inputCls = 'block h-10 w-full rounded-lg bg-bg-surface-raised px-3 text-sm text-text-primary border border-border-default focus:border-border-strong outline-none';

  return (
    <section id="gst-settings-link" className="grid grid-cols-1 gap-x-8 gap-y-4 pt-8 border-t border-border-default lg:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold text-text-primary">GST registration</h2>
        <p className="mt-1 text-xs text-text-secondary leading-relaxed">
          Optional tax profile. GST can be charged only by registered persons.
        </p>
      </div>

      <div className="rounded-xl bg-bg-surface border border-border-default overflow-hidden">
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <div className="sm:col-span-2">
            <label htmlFor="gst-reg-type" className="block text-xs font-semibold text-text-primary mb-1.5">
              Registration type
            </label>
            <select
              id="gst-reg-type"
              value={regType}
              onChange={(e) => setRegType(e.target.value as GstRegistrationType)}
              className={inputCls}
            >
              <option value="unregistered">Unregistered (no GST charged)</option>
              <option value="regular">Regular GSTIN (Tax Invoice)</option>
              <option value="composition">Composition Scheme (Bill of Supply)</option>
            </select>
          </div>

          <div>
            <label htmlFor="gst-gstin" className="block text-xs font-semibold text-text-primary mb-1.5">
              GSTIN {isRegistered && <span className="text-accent-critical-critical">*</span>}
            </label>
            <input
              id="gst-gstin"
              type="text"
              maxLength={15}
              value={gstin}
              disabled={!isRegistered}
              onChange={(e) => handleGstinChange(e.target.value)}
              placeholder="24ABCDE1234F1Z5"
              className={`${inputCls} font-mono uppercase disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
            />
            {gstinError && <p className="mt-1 text-xs text-accent-critical-critical">{gstinError}</p>}
          </div>

          <div>
            <label htmlFor="gst-state" className="block text-xs font-semibold text-text-primary mb-1.5">
              State {isRegistered && <span className="text-accent-critical-critical">*</span>}
            </label>
            <select
              id="gst-state"
              value={stateCode}
              disabled={!isRegistered}
              onChange={(e) => setStateCode(e.target.value)}
              className={`${inputCls} disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
            >
              <option value="">Select state</option>
              {GST_STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <ProfileGstAddressFields
            regType={regType}
            isRegistered={isRegistered}
            legalName={legalName}
            setLegalName={setLegalName}
            tradeName={tradeName}
            setTradeName={setTradeName}
            address={address}
            setAddress={setAddress}
            pan={pan}
            setPan={setPan}
            defaultRate={defaultRate}
            setDefaultRate={setDefaultRate}
            invoicePrefix={invoicePrefix}
            setInvoicePrefix={setInvoicePrefix}
            inputCls={inputCls}
          />

          <ProfileGstExtras
            regType={regType}
            lutNumber={lutNumber}
            setLutNumber={setLutNumber}
            lutFy={lutFy}
            setLutFy={setLutFy}
            turnoverOver5Cr={turnoverOver5Cr}
            setTurnoverOver5Cr={setTurnoverOver5Cr}
            showOnPublic={showOnPublic}
            setShowOnPublic={setShowOnPublic}
            inputCls={inputCls}
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border-default bg-bg-surface-raised px-5 py-3">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-btn-critical-bg hover:bg-btn-critical-bg px-4 py-2 text-xs font-semibold text-text-primary cursor-pointer border-0 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
          >
            {savedOk && <Check size={14} />}
            <span>{isSaving ? 'Saving...' : savedOk ? 'Saved' : 'Save GST details'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
