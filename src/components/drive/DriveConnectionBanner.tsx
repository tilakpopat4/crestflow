import React from 'react';
import { KeyRound } from 'lucide-react';

interface DriveConnectionBannerProps {
  isCheckingConnection: boolean;
  hasConnectedDrive: boolean;
  hasUploadResults: boolean;
  hasError: boolean;
  isAuthorizing: boolean;
  isDisconnecting: boolean;
  isUploading: boolean;
  connectedEmail: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
}

export const DriveConnectionBanner: React.FC<DriveConnectionBannerProps> = ({
  isCheckingConnection,
  hasConnectedDrive,
  hasUploadResults,
  hasError,
  isAuthorizing,
  isDisconnecting,
  isUploading,
  connectedEmail,
  onConnect,
  onDisconnect,
}) => {
  if (!isCheckingConnection && !hasConnectedDrive && !hasUploadResults && !hasError) {
    return (
      <div className="bg-bg-surface border border-border-default p-3.5 rounded-2xl flex items-center justify-between gap-3 text-left">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full bg-bg-app border border-border-default text-text-primary flex items-center justify-center shrink-0">
            <KeyRound size={15} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-text-primary">Google Drive Connection</div>
            <div className="text-[11px] text-text-secondary truncate">Connect once — stays linked across sessions</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onConnect}
          disabled={isAuthorizing}
          className="cf-dash-action-pill-primary h-8 px-3.5 text-xs font-medium shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          {isAuthorizing ? 'Connecting...' : 'Connect'}
        </button>
      </div>
    );
  }

  if (hasConnectedDrive && !hasUploadResults) {
    return (
      <div className="flex items-center justify-between gap-2 px-1 text-xs text-text-secondary">
        <span className="truncate">Google Drive connected{connectedEmail ? ` (${connectedEmail})` : ''}</span>
        <button
          type="button"
          onClick={onDisconnect}
          disabled={isDisconnecting || isUploading}
          className="text-xs font-medium text-text-secondary hover:text-accent-critical-critical transition-colors border-0 bg-transparent shrink-0 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
        >
          {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
        </button>
      </div>
    );
  }

  return null;
};
