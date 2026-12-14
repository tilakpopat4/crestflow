import React from 'react';
import { User } from 'firebase/auth';
import { ArrowLeft } from 'lucide-react';
import { RetroTvNotFound } from './RetroTvNotFound';

interface AdminAccessDeniedCardProps {
  user?: User | null;
  onSwitchAccount?: () => void;
  onBack?: () => void;
}

/**
 * AdminAccessDeniedCard renders the retro animated TV display
 * whenever an unauthorized account attempts to enter the Admin Command Center.
 */
export default function AdminAccessDeniedCard({
  user,
  onSwitchAccount,
  onBack,
}: AdminAccessDeniedCardProps) {
  const description = user?.email
    ? `Signed in as ${user.email}, which is not authorized for the Admin Command Center.`
    : 'Sign in with an authorized administrator Google account to continue.';

  return (
    <div className="w-full flex-1 min-h-screen flex flex-col items-center justify-center bg-bg-app text-text-primary p-4 overflow-x-hidden transition-colors duration-150">
      <RetroTvNotFound
        screenText="ACCESS DENIED"
        title="Admin Access Restricted"
        description={description}
        actionLabel={onSwitchAccount ? 'Switch Account' : onBack ? 'Exit to App' : undefined}
        onAction={onSwitchAccount ?? onBack}
        secondaryAction={
          onSwitchAccount && onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-bg-surface hover:bg-bg-surface-raised border border-border-default text-text-primary text-sm font-semibold transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} strokeWidth={1.75} />
              <span>Exit to App</span>
            </button>
          ) : undefined
        }
      />
    </div>
  );
}
