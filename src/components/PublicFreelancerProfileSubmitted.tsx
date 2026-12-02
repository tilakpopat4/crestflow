import React from 'react';
import { UserProfile } from '../types';

interface PublicFreelancerProfileSubmittedProps {
  profile: UserProfile;
  clientName: string;
  contactEmail: string;
  submittedWhatsAppUrl: string | null;
  onReset: () => void;
}

/**
 * PublicFreelancerProfileSubmitted renders the clean confirmation view
 * following intake submission.
 */
export const PublicFreelancerProfileSubmitted: React.FC<PublicFreelancerProfileSubmittedProps> = ({
  profile,
  clientName,
  contactEmail,
  submittedWhatsAppUrl,
  onReset,
}) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-bg-surface p-4 text-center transition-colors duration-150">
      <div className="bg-bg-surface border-0 rounded-xl p-6 md:p-8 max-w-md w-full space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-text-primary">Submitted</h1>
          <p className="text-text-secondary text-xs">
            Sent to <strong className="text-text-primary">{profile.name}</strong>.
          </p>
        </div>

        <div className="bg-bg-surface-raised border-0 rounded-lg p-3.5 text-left space-y-2 text-xs text-text-secondary">
          <div className="flex justify-between">
            <span className="text-text-secondary">Freelancer</span>
            <span className="font-semibold text-text-primary">{profile.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">Client</span>
            <span className="font-semibold text-text-primary">{clientName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">Email</span>
            <span className="font-semibold text-text-primary">{contactEmail}</span>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          {submittedWhatsAppUrl && (
            <a
              href={submittedWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary rounded-lg text-xs font-semibold transition-colors flex items-center justify-center"
            >
              Open WhatsApp
            </a>
          )}

          <button
            type="button"
            onClick={onReset}
            className="w-full py-2 bg-bg-surface-raised hover:bg-border-default text-text-primary rounded-lg text-xs font-medium transition-colors cursor-pointer border-0"
          >
            Submit Another
          </button>
        </div>
      </div>
    </div>
  );
};

export default PublicFreelancerProfileSubmitted;
