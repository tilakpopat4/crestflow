import React, { useEffect, useState } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { User } from 'firebase/auth';
import { GST_STATES, getGstStateByCode } from '../../config/gstConfig';
import { validateGstProfileForSave, validateGstin } from '../../shared/gstValidation';
import { GstAddress, GstRegistrationType, UserProfilePrivate } from '../../types';
import { useAccess } from '../../hooks/useAccess';
import { useToast } from '../../context/ToastContext';
import { ProfileGstAddressFields } from './ProfileGstAddressFields';
import { SelectDropdown } from '../ui/SelectDropdown';
import { ProfileGstExtras } from './ProfileGstExtras';
import { ProfileGstVerificationPanel } from './ProfileGstVerificationPanel';

interface ProfileGstSectionProps {
  user: User;
  privateSettings: UserProfilePrivate | null;
}

const EMPTY_ADDR: GstAddress = { line1: '', line2: '', city: '', pincode: '' };

/**
 * Indian GST registration, official verification, statutory declaration, and compliance audit log.
 * Stored strictly in owner-only private profile via server-validated Worker route.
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
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [portalCheckedAt, setPortalCheckedAt] = useState<number | undefined>(undefined);
  const [changeConfirmed, setChangeConfirmed] = useState(false);
  const [gstinError, setGstinError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [showGstForm, setShowGstForm] = useState(false);

  const gstSyncKey = privateSettings
    ? JSON.stringify([
        privateSettings.gstRegistrationType || 'unregistered',
        privateSettings.gstin || '',
        privateSettings.legalName || '',
        privateSettings.tradeName || '',
        privateSettings.registeredAddress || EMPTY_ADDR,
        privateSettings.stateCode || '',
        privateSettings.pan || '',
        privateSettings.defaultGstRate ?? null,
        privateSettings.invoicePrefix || 'INV',
        Boolean(privateSettings.turnoverOver5CrConfirmed),
        privateSettings.lutNumber || '',
        privateSettings.lutFinancialYear || '',
        Boolean(privateSettings.showGstinOnPublicProfile),
        Boolean(privateSettings.gstDeclarationAccepted),
        privateSettings.gstPortalCheckedAt ?? null,
      ])
    : '';

  useEffect(() => {
    if (!privateSettings) return;
    const nextType = privateSettings.gstRegistrationType || 'unregistered';
    setRegType(nextType);
    setGstin(privateSettings.gstin || '');
    if (nextType !== 'unregistered' || Boolean(privateSettings.gstin)) {
      setShowGstForm(true);
    }
    setLegalName(privateSettings.legalName || '');
    setTradeName(privateSettings.tradeName || '');
    setAddress(privateSettings.registeredAddress || EMPTY_ADDR);
    setStateCode(privateSettings.stateCode || '');
    setPan(privateSettings.pan || '');
    setDefaultRate(privateSettings.defaultGstRate ?? (privateSettings.gstRegistrationType === 'composition' ? 0 : 18));
    setInvoicePrefix(privateSettings.invoicePrefix || 'INV');
    setTurnoverOver5Cr(Boolean(privateSettings.turnoverOver5CrConfirmed));
    setLutNumber(privateSettings.lutNumber || '');
    setLutFy(privateSettings.lutFinancialYear || '');
    setShowOnPublic(Boolean(privateSettings.showGstinOnPublicProfile));
    setDeclarationAccepted(Boolean(privateSettings.gstDeclarationAccepted));
    setPortalCheckedAt(privateSettings.gstPortalCheckedAt);
    setChangeConfirmed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gstSyncKey]);

  const isRegistered = regType !== 'unregistered';
  const liveGstinCheck = gstin.length === 15 ? validateGstin(gstin) : null;
  const hadRegisteredProfile = Boolean(
    privateSettings?.gstin && privateSettings.gstRegistrationType && privateSettings.gstRegistrationType !== 'unregistered',
  );
  const requiresChangeConfirmation =
    hadRegisteredProfile &&
    (regType !== (privateSettings?.gstRegistrationType || 'unregistered') ||
      gstin.trim().toUpperCase() !== (privateSettings?.gstin || '').toUpperCase() ||
      legalName.trim() !== (privateSettings?.legalName || '').trim());

  const handleGstinChange = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
    setGstin(clean);
    setFormError('');
    setStateCode(clean.length >= 2 && getGstStateByCode(clean.slice(0, 2)) ? clean.slice(0, 2) : '');
    setPan(clean.length >= 12 ? clean.slice(2, 12) : '');
    if (clean.length === 15) {
      const res = validateGstin(clean);
      setGstinError(res.valid ? '' : res.error || 'Invalid GSTIN.');
    } else if (clean.length > 0) {
      setGstinError('GSTIN must be 15 characters (e.g. 27AAPFU0939F1ZV).');
    } else {
      setGstinError('');
    }
  };

  const handleRegTypeChange = (nextType: GstRegistrationType) => {
    setRegType(nextType);
    setFormError('');
    if (nextType === 'unregistered') {
      setGstinError('');
    } else if (nextType === 'composition') {
      setDefaultRate(0);
      setLutNumber('');
      setLutFy('');
      setTurnoverOver5Cr(false);
    } else if (nextType === 'regular' && defaultRate === 0) {
      setDefaultRate(18);
    }
  };

  const handleSave = async () => {
    if (!access.requireAccess('update_gst', 'Activate a plan to save GST registration settings.')) return;
    setFormError('');

    if (requiresChangeConfirmation && !changeConfirmed) {
      setFormError('Please confirm the GST registration change acknowledgement before saving.');
      return;
    }

    const check = validateGstProfileForSave({
      gstRegistrationType: regType,
      gstin: gstin.trim(),
      legalName: legalName.trim(),
      registeredAddress: address,
      stateCode,
      defaultGstRate: regType === 'regular' ? defaultRate : 0,
      invoicePrefix,
      lutNumber: regType === 'regular' ? lutNumber : '',
      lutFinancialYear: regType === 'regular' ? lutFy : '',
      gstDeclarationAccepted: isRegistered ? declarationAccepted : false,
    });
    if (!check.valid) {
      setFormError(check.error || 'Please fix the GST compliance errors above.');
      showToast(check.error || 'GST validation failed.', 'warning');
      return;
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
          gstin: check.normalizedGstin,
          legalName: legalName.trim(),
          tradeName: tradeName.trim(),
          registeredAddress: address,
          stateCode: check.resolvedStateCode,
          pan: check.pan,
          defaultGstRate: check.effectiveDefaultRate,
          invoicePrefix: check.normalizedPrefix,
          turnoverOver5CrConfirmed: regType === 'regular' ? turnoverOver5Cr : false,
          lutNumber: check.normalizedLut,
          lutFinancialYear: check.normalizedLutFy,
          showGstinOnPublicProfile: isRegistered ? showOnPublic : false,
          gstDeclarationAccepted: isRegistered ? declarationAccepted : false,
          gstPortalCheckedAt: portalCheckedAt,
          confirmIdentityChange: requiresChangeConfirmation ? changeConfirmed : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to save GST settings.');
      setSavedOk(true);
      setChangeConfirmed(false);
      showToast('GST registration settings verified and saved.', 'success');
      setTimeout(() => setSavedOk(false), 2500);
    } catch (err: any) {
      const msg = err?.message || 'Could not save GST settings.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const inputCls = 'block h-10 w-full rounded-lg bg-bg-surface-raised px-3 text-sm text-text-primary border border-border-default focus:border-border-strong outline-none';

  if (!isRegistered && !gstin && !showGstForm) {
    return (
      <section id="gst-settings-link" className="pt-6 border-t border-border-default flex items-center justify-between gap-4">
        <p className="text-xs text-text-secondary">
          Registered under Indian GST? Enable GSTIN invoicing fields.
        </p>
        <button
          type="button"
          onClick={() => setShowGstForm(true)}
          className="px-3 py-1.5 rounded-lg border border-border-default bg-bg-surface hover:bg-bg-surface-raised text-xs font-medium text-text-primary cursor-pointer shrink-0 transition-colors"
        >
          Enable GST registration
        </button>
      </section>
    );
  }

  return (
    <section id="gst-settings-link" className="grid grid-cols-1 gap-x-8 gap-y-4 pt-8 border-t border-border-default lg:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold text-text-primary">GST registration</h2>
        <p className="mt-1 text-xs text-text-secondary leading-relaxed">
          Statutory Indian GST tax profile (CGST Act, 2017). Only verified registered businesses can collect GST.
        </p>
      </div>

      <div className="rounded-xl bg-bg-surface border border-border-default overflow-hidden">
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <div className="sm:col-span-2">
            <label htmlFor="gst-reg-type" className="block text-xs font-semibold text-text-primary mb-1.5">
              Registration type
            </label>
            <SelectDropdown
              id="gst-reg-type"
              value={regType}
              showPlaceholderOption={false}
              ariaLabel="Registration type"
              onChange={(val) => handleRegTypeChange(val as GstRegistrationType)}
              options={[
                { value: 'unregistered', label: 'Unregistered (no GST charged)' },
                { value: 'regular', label: 'Regular GSTIN (Tax Invoice — CGST/SGST or IGST)' },
                { value: 'composition', label: 'Composition Scheme (Bill of Supply — 0% tax, intra-state only)' },
              ]}
            />
          </div>

          <div>
            <label htmlFor="gst-gstin" className="block text-xs font-semibold text-text-primary mb-1.5">
              GSTIN {isRegistered && <span className="text-accent-critical">*</span>}
            </label>
            <input
              id="gst-gstin"
              type="text"
              maxLength={15}
              value={gstin}
              disabled={!isRegistered}
              onChange={(e) => handleGstinChange(e.target.value)}
              placeholder="27AAPFU0939F1ZV"
              className={`${inputCls} font-mono uppercase disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg`}
            />
            {gstinError && (
              <p className="mt-1 flex items-center gap-1 text-xs text-accent-critical">
                <AlertCircle size={12} className="shrink-0" />
                <span>{gstinError}</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="gst-state" className="block text-xs font-semibold text-text-primary mb-1.5">
              State (locked to GSTIN) {isRegistered && <span className="text-accent-critical">*</span>}
            </label>
            <SelectDropdown
              id="gst-state"
              value={stateCode}
              disabled
              onChange={() => {}}
              placeholder="Auto-derived from GSTIN"
              ariaLabel="State (locked to GSTIN)"
              options={GST_STATES.map((s) => ({ value: s.code, label: `${s.code} — ${s.name}` }))}
            />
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
            entityTypeLabel={liveGstinCheck?.valid ? liveGstinCheck.entityTypeLabel : privateSettings?.gstEntityType}
            defaultRate={defaultRate}
            setDefaultRate={setDefaultRate}
            invoicePrefix={invoicePrefix}
            setInvoicePrefix={setInvoicePrefix}
            inputCls={inputCls}
          />

          <ProfileGstExtras
            regType={regType}
            stateCode={stateCode}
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

          <ProfileGstVerificationPanel
            isRegistered={isRegistered}
            gstin={gstin}
            isGstinValid={Boolean(liveGstinCheck?.valid)}
            entityTypeLabel={liveGstinCheck?.entityTypeLabel || privateSettings?.gstEntityType}
            stateName={liveGstinCheck?.stateName || privateSettings?.stateName}
            declarationAccepted={declarationAccepted}
            setDeclarationAccepted={setDeclarationAccepted}
            declarationAcceptedAt={privateSettings?.gstDeclarationAcceptedAt}
            portalCheckedAt={portalCheckedAt}
            onMarkPortalChecked={() => setPortalCheckedAt(Date.now())}
            requiresChangeConfirmation={requiresChangeConfirmation}
            changeConfirmed={changeConfirmed}
            setChangeConfirmed={setChangeConfirmed}
            auditTrail={privateSettings?.gstAuditTrail || []}
          />

          {formError && (
            <div className="sm:col-span-2 flex items-start gap-2 rounded-lg bg-bg-surface-raised border border-input-border-error p-3 text-xs text-accent-critical">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border-default bg-bg-surface-raised px-5 py-3">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover px-4 py-2 text-xs font-semibold text-btn-primary-fg cursor-pointer border-0 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg transition-colors duration-120"
          >
            {savedOk && <Check size={14} />}
            <span>{isSaving ? 'Saving...' : savedOk ? 'Saved' : 'Save GST details'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
