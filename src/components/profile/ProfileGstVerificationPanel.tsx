import React, { useState } from 'react';
import { AlertCircle, Check, Copy, ExternalLink, History, ShieldCheck } from 'lucide-react';
import { GstAuditEntry } from '../../types';

const GST_PORTAL_SEARCH_URL = 'https://services.gst.gov.in/services/searchtp';

interface ProfileGstVerificationPanelProps {
  isRegistered: boolean;
  gstin: string;
  isGstinValid: boolean;
  entityTypeLabel?: string;
  stateName?: string;
  declarationAccepted: boolean;
  setDeclarationAccepted: (v: boolean) => void;
  declarationAcceptedAt?: number;
  portalCheckedAt?: number;
  onMarkPortalChecked: () => void;
  requiresChangeConfirmation: boolean;
  changeConfirmed: boolean;
  setChangeConfirmed: (v: boolean) => void;
  auditTrail: GstAuditEntry[];
}

/**
 * Official GST Portal verification box, mandatory CGST Section 32/122 declaration,
 * post-save identity change confirmation, and masked compliance audit log.
 */
export const ProfileGstVerificationPanel: React.FC<ProfileGstVerificationPanelProps> = ({
  isRegistered,
  gstin,
  isGstinValid,
  entityTypeLabel,
  stateName,
  declarationAccepted,
  setDeclarationAccepted,
  declarationAcceptedAt,
  portalCheckedAt,
  onMarkPortalChecked,
  requiresChangeConfirmation,
  changeConfirmed,
  setChangeConfirmed,
  auditTrail,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyGstin = async () => {
    if (!gstin) return;
    try {
      await navigator.clipboard.writeText(gstin);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="sm:col-span-2 space-y-3">
      {isRegistered && (
        <div className="rounded-lg bg-bg-surface-raised border border-border-default p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-text-primary">
                Official GST Portal Verification
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                {isGstinValid && entityTypeLabel
                  ? `Checksum verified • ${entityTypeLabel}${stateName ? ` • ${stateName}` : ''}`
                  : 'Enter a valid 15-character GSTIN, then verify its Active status on gst.gov.in.'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {gstin.length === 15 && (
                <button
                  type="button"
                  onClick={handleCopyGstin}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-bg-surface border border-border-default hover:border-border-strong px-2.5 py-1.5 text-[11px] font-medium text-text-primary cursor-pointer transition-colors duration-150"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copied ? 'Copied' : 'Copy GSTIN'}</span>
                </button>
              )}
              <a
                href={GST_PORTAL_SEARCH_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onMarkPortalChecked}
                className="inline-flex items-center gap-1.5 rounded-lg bg-bg-surface border border-border-default hover:border-border-strong px-2.5 py-1.5 text-[11px] font-medium text-text-primary no-underline transition-colors duration-150"
              >
                <span>Verify on gst.gov.in</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>

          {portalCheckedAt && (
            <p className="text-[11px] text-text-secondary font-mono tabular-nums">
              Portal lookup opened {new Date(portalCheckedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
            </p>
          )}
        </div>
      )}

      {isRegistered && (
        <label className="flex items-start gap-2.5 rounded-lg bg-bg-surface-raised border border-border-default p-3.5 text-xs text-text-secondary cursor-pointer">
          <input
            id="gst-legal-declaration"
            type="checkbox"
            checked={declarationAccepted}
            onChange={(e) => setDeclarationAccepted(e.target.checked)}
            className="mt-0.5 shrink-0"
          />
          <span className="leading-relaxed">
            <strong className="text-text-primary font-semibold">Statutory CGST Declaration:</strong>{' '}
            I confirm this GSTIN is currently <em>Active</em> on the official GST Portal (gst.gov.in), my Legal Name and Registration Scheme match Form GST REG-06, and I acknowledge that unauthorized tax collection or misstatement is an offence under Section 32 &amp; Section 122 of the CGST Act, 2017.
            {declarationAcceptedAt ? (
              <span className="block mt-1 text-[11px] font-mono tabular-nums text-text-secondary">
                Last signed: {new Date(declarationAcceptedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
              </span>
            ) : null}
          </span>
        </label>
      )}

      {requiresChangeConfirmation && (
        <label className="flex items-start gap-2.5 rounded-lg bg-bg-surface-raised border border-border-strong p-3.5 text-xs text-text-primary cursor-pointer">
          <input
            id="gst-change-confirmation"
            type="checkbox"
            checked={changeConfirmed}
            onChange={(e) => setChangeConfirmed(e.target.checked)}
            className="mt-0.5 shrink-0"
          />
          <span className="leading-relaxed">
            <span className="inline-flex items-center gap-1.5 font-semibold text-accent-critical">
              <AlertCircle size={13} className="shrink-0" />
              <span>Confirm GST Registration Change:</span>
            </span>{' '}
            Already-issued invoices will remain permanently locked with their original GST snapshot. This update will apply only to future invoices and will be recorded in the compliance audit log.
          </span>
        </label>
      )}

      {auditTrail.length > 0 && (
        <div className="rounded-lg bg-bg-surface-raised border border-border-default p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
            <History size={13} className="text-text-secondary" />
            <span>Compliance Audit Log</span>
          </div>
          <ul className="space-y-1.5">
            {auditTrail.slice(-5).reverse().map((entry, idx) => (
              <li
                key={`${entry.changedAt}-${entry.field}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-secondary"
              >
                <span>
                  Updated <span className="text-text-primary font-medium">{entry.field}</span>{' '}
                  <span className="font-mono">({entry.oldLast4Hash}{entry.newLast4Hash ? ` → ${entry.newLast4Hash}` : ''})</span>
                </span>
                <span className="font-mono tabular-nums">
                  {new Date(entry.changedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-text-secondary">
        <ShieldCheck size={13} className="shrink-0" />
        <span>Issued GST invoices are immutable under Rule 46; corrections require Credit/Debit Notes (Section 34).</span>
      </p>
    </div>
  );
};
