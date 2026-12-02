import React, { useState } from 'react';
import { Copy, Check, ExternalLink } from 'lucide-react';
import { isValidUsername } from '../../lib/userHandle';

interface ProfilePublicLinksCardProps {
  cleanHandle: string;
  onboardingUrl: string;
}

/**
 * ProfilePublicLinksCard renders the quick copy and preview card
 * for the freelancer's custom client onboarding URL.
 */
export const ProfilePublicLinksCard: React.FC<ProfilePublicLinksCardProps> = ({
  cleanHandle,
  onboardingUrl,
}) => {
  const [copied, setCopied] = useState(false);
  const isHandleValid = isValidUsername(cleanHandle);

  const copyUrl = async () => {
    if (!isHandleValid) return;
    try {
      await navigator.clipboard.writeText(onboardingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = onboardingUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isHandleValid) {
    return (
      <div className="sm:col-span-2 p-3.5 rounded-lg bg-bg-surface space-y-1">
        <p className="text-xs font-semibold text-text-primary">
          Username required
        </p>
        <p className="text-[11px] text-text-secondary">
          Save a valid username above to activate your link.
        </p>
      </div>
    );
  }

  return (
    <div className="sm:col-span-2 pt-1">
      {/* Unified Onboarding Link Card */}
      <div className="p-3.5 rounded-lg bg-bg-surface space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-text-primary">
            Onboarding link
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={copyUrl}
              className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised rounded cursor-pointer border-0"
              title="Copy Onboarding Link"
            >
              {copied ? <Check size={13} className="text-accent-critical-critical" /> : <Copy size={13} />}
            </button>
            <a
              href={onboardingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised rounded"
              title="Open onboarding page in new tab"
            >
              <ExternalLink size={13} />
            </a>
          </div>
        </div>
        <p className="text-[11px] font-mono text-text-secondary truncate">
          /{cleanHandle}/onboarding
        </p>
      </div>
    </div>
  );
};

export default ProfilePublicLinksCard;
