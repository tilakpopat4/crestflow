import React from 'react';
import { AlertCircle, ExternalLink, Loader2, RefreshCw, UploadCloud } from 'lucide-react';
import { firebaseConfig } from '../../firebase';

interface DriveApiHelpCardProps {
  error: string;
  isApiDisabledError: boolean;
  isPopupBlockedError: boolean;
  isUploading: boolean;
  isAuthorizing: boolean;
  onRetryUpload: () => void;
  onConnectDrive: () => void;
  onDismiss: () => void;
}

const DEFAULT_PROJECT_NUMBER = firebaseConfig.messagingSenderId || '917602376159';

/**
 * Extracts the exact GCP project number from a Google Drive API disabled error when present.
 */
function resolveProjectNumber(error: string): string {
  const match = error.match(/project[=\s]+(\d{6,})/i);
  return match?.[1] || DEFAULT_PROJECT_NUMBER;
}

/**
 * Displays actionable Google Drive error recovery cards inside GoogleDriveUploadModal.
 */
export const DriveApiHelpCard: React.FC<DriveApiHelpCardProps> = ({
  error,
  isApiDisabledError,
  isPopupBlockedError,
  isUploading,
  isAuthorizing,
  onRetryUpload,
  onConnectDrive,
  onDismiss,
}) => {
  const projectNumber = resolveProjectNumber(error);
  const activationUrl = `https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=${projectNumber}`;
  const isIframeBlocked = error.toLowerCase().includes('embedded preview');
  const isUnauthorizedDomain =
    error.toLowerCase().includes('authorized domains') || error.includes('unauthorized-domain');

  if (isApiDisabledError) {
    return (
      <div className="bg-bg-surface border border-border-default rounded-xl p-4 space-y-3 text-left">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-bg-surface-raised text-accent-critical flex items-center justify-center shrink-0 mt-0.5">
            <AlertCircle size={18} />
          </div>
          <div className="space-y-1 flex-1">
            <div className="font-bold text-xs text-text-primary uppercase tracking-wide">
              Google Drive API Needs Activation
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              Google Cloud requires the <strong>Google Drive API</strong> to be enabled once for project{' '}
              <strong>{projectNumber}</strong> (CrestFlow).
            </p>
            <ol className="list-decimal list-inside text-xs text-text-secondary space-y-0.5 pl-1">
              <li>Open the Google Cloud Console link below.</li>
              <li>Click <strong>ENABLE</strong> for the Google Drive API.</li>
              <li>Return here and click <strong>Retry Upload</strong>.</li>
            </ol>
          </div>
        </div>

        <div className="pt-2 flex items-center gap-2 border-t border-border-default">
          <a
            href={activationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 no-underline cursor-pointer"
          >
            <ExternalLink size={13} />
            <span>Enable Drive API</span>
          </a>
          <button
            type="button"
            onClick={onRetryUpload}
            disabled={isUploading}
            className="px-3.5 py-2 bg-bg-surface-raised text-text-primary rounded-lg text-xs font-semibold transition-colors border border-border-default flex items-center gap-1.5 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
          >
            {isUploading ? <Loader2 size={13} className="animate-spin" /> : <UploadCloud size={13} />}
            <span>Retry Upload</span>
          </button>
        </div>
      </div>
    );
  }

  if (isPopupBlockedError) {
    return (
      <div className="bg-bg-surface border border-border-default rounded-xl p-4 space-y-3 text-left">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-bg-surface-raised text-accent-critical flex items-center justify-center shrink-0 mt-0.5">
            <AlertCircle size={18} />
          </div>
          <div className="space-y-1 flex-1">
            <div className="font-bold text-xs text-text-primary uppercase tracking-wide">
              {isIframeBlocked ? 'Open in Full Browser Tab' : 'Google Popup Blocked by Browser'}
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              {isIframeBlocked
                ? 'Google OAuth popups cannot complete inside an embedded preview iframe. Open CrestFlow in a dedicated browser tab to authorize Google Drive.'
                : 'Your browser blocked the Google Drive sign-in popup. Allow popups for this site in your address bar and retry.'}
            </p>
          </div>
        </div>

        <div className="pt-2 flex items-center gap-2 border-t border-border-default">
          <button
            type="button"
            onClick={onConnectDrive}
            disabled={isAuthorizing}
            className="px-3.5 py-2 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border-0 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
          >
            {isAuthorizing ? <Loader2 size={13} className="animate-spin" /> : <UploadCloud size={13} />}
            <span>Authorize Google Drive</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="px-3 py-2 text-xs font-semibold text-text-secondary hover:text-text-primary rounded-lg cursor-pointer border-0 bg-transparent"
          >
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="bg-bg-surface border border-input-border-error text-accent-critical p-3.5 rounded-xl text-xs space-y-2.5 text-left"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle size={16} className="shrink-0 mt-0.5" />
        <div className="flex-1 leading-relaxed text-text-primary">{error}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-6">
        {!isUnauthorizedDomain && (
          <>
            <button
              type="button"
              onClick={onRetryUpload}
              disabled={isUploading || isAuthorizing}
              className="px-3 py-1.5 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border-0 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
            >
              {isUploading ? <Loader2 size={12} className="animate-spin" /> : <UploadCloud size={12} />}
              <span>Retry Upload</span>
            </button>
            <button
              type="button"
              onClick={onConnectDrive}
              disabled={isAuthorizing || isUploading}
              className="px-3 py-1.5 bg-bg-surface-raised text-text-primary border border-border-default rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
            >
              {isAuthorizing ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
              <span>Reconnect Drive</span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary rounded-lg cursor-pointer border-0 bg-transparent"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};
