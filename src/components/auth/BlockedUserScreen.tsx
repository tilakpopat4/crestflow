import React from 'react';
import { ShieldAlert, LogOut } from 'lucide-react';
import { User } from 'firebase/auth';

interface BlockedUserScreenProps {
  user: User;
  onLogout: () => void;
}

export const BlockedUserScreen: React.FC<BlockedUserScreenProps> = ({ user, onLogout }) => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-app p-4 relative overflow-hidden font-sans text-text-primary">
      <div className="max-w-md w-full bg-bg-surface-raised border border-border-default rounded-xl p-8 relative z-10 text-center space-y-6">
        <div className="w-16 h-16 bg-badge-overdue-bg text-badge-overdue-fg rounded-xl flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" strokeWidth={1.5} />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">Access Restricted</h1>
          <p className="text-text-secondary text-sm leading-relaxed">
            Your account has been deactivated or blocked by the platform administrator. You no longer have permission to use this application.
          </p>
        </div>
        <div className="bg-bg-inset rounded-lg p-4 text-xs text-text-secondary leading-relaxed text-left border border-border-default">
          <span className="font-semibold text-text-primary">Account details:</span>
          <div className="mt-1 break-all text-text-secondary">UID: {user?.uid || 'Unknown'}</div>
          <div className="mt-0.5 text-text-secondary">Email: {user.email}</div>
        </div>
        <div className="pt-2">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg py-2.5 rounded-lg text-sm font-semibold transition-colors duration-150 cursor-pointer border-0"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} />
            <span>Sign Out &amp; Switch Account</span>
          </button>
        </div>
      </div>
    </div>
  );
};
