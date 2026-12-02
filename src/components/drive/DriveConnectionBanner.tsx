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
      <div className="bg-bg-surface-raised border border-border-default p-3.5 rounded-xl flex items-center justify-between gap-3 text-left">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-bg-surface border border-border-default text-text-secondary flex items-center justify-center shrink-0">
            <KeyRound size={15} />
          </div>
          <div>
            <div className="text-xs font-bold text-text-primary">Google Drive Connection</div>
            <div className="text-[11px] text-text-secondary">Connect once — stays linked across sessions</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onConnect}
          disabled={isAuthorizing}
          className="px-3 py-1.5 bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary rounded-lg text-xs font-semibold shrink-0 transition-colors border-0 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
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
