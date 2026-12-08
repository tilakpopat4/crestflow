import React, { useEffect, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { Copy, Check, ExternalLink, ArrowUpRight, Lock } from 'lucide-react';
import { isValidUsername } from '../../lib/userHandle';
import { SITE_URL } from '../../lib/siteConfig';
import { useAccess } from '../../hooks/useAccess';
import { loadOwnerPortfolio } from '../../lib/portfolioApi';
import { buildPortfolioUrl, validatePortfolioUsername } from '../../shared/portfolioValidation';

interface ProfilePublicLinksCardProps {
  user: FirebaseUser;
  cleanHandle: string;
  onNavigateToPortfolio?: () => void;
  onNavigateToPricing?: () => void;
}

/**
 * Displays the freelancer's combined Portfolio & Client Onboarding link
 * or directs them to set it up / unlock it with CrestFlow Pro.
 */
export const ProfilePublicLinksCard: React.FC<ProfilePublicLinksCardProps> = ({
  user,
  cleanHandle,
  onNavigateToPortfolio,
  onNavigateToPricing,
}) => {
  const access = useAccess();
  const [copied, setCopied] = useState(false);
  const [portfolioHandle, setPortfolioHandle] = useState<string>('');
  const [isPublished, setIsPublished] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  const isHandleValid = isValidUsername(cleanHandle);

  useEffect(() => {
    if (!access.isPaidSubscriber || !user?.uid) {
      setPortfolioHandle('');
      setIsPublished(false);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    loadOwnerPortfolio(user, cleanHandle)
      .then((res) => {
        if (!active) return;
        const candidate = res.profile?.username || res.handle || '';
        const check = validatePortfolioUsername(candidate);
        setPortfolioHandle(check.valid ? check.handle : '');
        setIsPublished(Boolean(res.profile?.isPublished));
      })
      .catch(() => {
        if (!active) return;
        setPortfolioHandle('');
        setIsPublished(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [access.isPaidSubscriber, cleanHandle, user]);

  const portfolioUrl = portfolioHandle ? buildPortfolioUrl(portfolioHandle, SITE_URL) : '';

  const copyUrl = async () => {
    if (!portfolioUrl) return;
    try {
      await navigator.clipboard.writeText(portfolioUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = portfolioUrl;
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
      <div className="sm:col-span-2 p-3.5 rounded-lg bg-bg-app border border-border-default space-y-1">
        <p className="text-xs font-semibold text-text-primary">
          Handle required
        </p>
        <p className="text-[11px] text-text-secondary">
          Save a valid creator handle above to configure your combined portfolio &amp; client onboarding link.
        </p>
      </div>
    );
  }

  if (!access.isPaidSubscriber) {
    return (
      <div className="sm:col-span-2 pt-1">
        <div className="p-3.5 rounded-lg bg-bg-app border border-border-default flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <Lock size={12} className="text-text-secondary shrink-0" />
              <span className="text-xs font-semibold text-text-primary">
                Portfolio &amp; client onboarding
              </span>
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              Your public portfolio and client intake form are combined into one private share link on CrestFlow Pro.
            </p>
          </div>
          {onNavigateToPricing && (
            <button
              type="button"
              onClick={onNavigateToPricing}
              className="h-8 px-3 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
            >
              <span>View Pro plans</span>
              <ArrowUpRight size={12} />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="sm:col-span-2 pt-1">
        <div className="p-3.5 rounded-lg bg-bg-app border border-border-default space-y-1.5">
          <span className="text-xs font-semibold text-text-primary">
            Portfolio &amp; onboarding link
          </span>
          <p className="text-[11px] text-text-secondary">
            Loading your unified share link...
          </p>
        </div>
      </div>
    );
  }

  if (!portfolioUrl) {
    return (
      <div className="sm:col-span-2 pt-1">
        <div className="p-3.5 rounded-lg bg-bg-app border border-border-default flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-semibold text-text-primary">
              Portfolio &amp; client onboarding
            </span>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              Showcase your work and receive client project requests from one combined private link.
            </p>
          </div>
          {onNavigateToPortfolio && (
            <button
              type="button"
              onClick={onNavigateToPortfolio}
              className="h-8 px-3 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
            >
              <span>Set up portfolio</span>
              <ArrowUpRight size={12} />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="sm:col-span-2 pt-1">
      <div className="p-3.5 rounded-lg bg-bg-app border border-border-default space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-text-primary">
              Portfolio &amp; onboarding link
            </span>
            <span className="text-[11px] text-text-secondary">
              &bull; {isPublished ? 'Live' : 'Draft'}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={copyUrl}
              className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised rounded cursor-pointer border-0 bg-transparent"
              title="Copy portfolio & onboarding link"
            >
              {copied ? <Check size={13} className="text-text-primary" /> : <Copy size={13} />}
            </button>
            <a
              href={portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised rounded"
              title="Open portfolio & onboarding page in new tab"
            >
              <ExternalLink size={13} />
            </a>
            {onNavigateToPortfolio && (
              <button
                type="button"
                onClick={onNavigateToPortfolio}
                className="ml-1 px-2.5 py-1 rounded-md bg-bg-surface-raised hover:bg-btn-secondary-hover border border-border-default text-[11px] font-medium text-text-primary cursor-pointer transition-colors"
              >
                Manage
              </button>
            )}
          </div>
        </div>
        <p className="text-[11px] font-mono text-text-secondary truncate">
          /portfolio/{portfolioHandle}
        </p>
      </div>
    </div>
  );
};

export default ProfilePublicLinksCard;
