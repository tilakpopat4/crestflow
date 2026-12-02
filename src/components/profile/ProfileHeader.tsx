import React from 'react';
import { Save, Check } from 'lucide-react';

interface ProfileHeaderProps {
  isSaving: boolean;
  isSaved: boolean;
  onSave: () => void;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({ isSaving, isSaved, onSave }) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-default">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-text-primary tracking-tight">
          Profile &amp; Settings
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          Manage your creator branding, UPI invoice details, and workspace preferences.
        </p>
      </div>

      <div className="flex items-center gap-3">
        {isSaved && (
          <span className="inline-flex items-center gap-1.5 text-sm text-text-primary font-medium">
            <Check size={14} />
            <span>Changes saved</span>
          </span>
        )}
        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-text-primary bg-btn-critical-bg hover:bg-btn-critical-bg transition-colors disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg cursor-pointer border-none"
        >
          <Save size={14} />
          <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>
    </div>
  );
};
