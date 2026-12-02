import React from 'react';

interface AdminCampaignPreviewProps {
  subject: string;
  headline: string;
  message: string;
  bannerText?: string;
  actionLabel?: string;
  actionUrl?: string;
}

/**
 * AdminCampaignPreview renders a live inbox preview of the promotional email.
 * Adheres strictly to GEMINI.md design standards: dark studio palette, no emojis.
 */
export default function AdminCampaignPreview({
  subject,
  headline,
  message,
  bannerText,
  actionLabel,
  actionUrl,
}: AdminCampaignPreviewProps) {
  return (
    <div className="bg-bg-app p-4 sm:p-6 rounded-xl border border-border-default space-y-4 text-text-primary">
      {/* Fake Inbox Header */}
      <div className="border-b border-border-default pb-3 text-xs space-y-1">
        <div className="flex gap-2">
          <span className="text-text-secondary font-medium w-16">Subject:</span>
          <span className="font-semibold text-text-primary">{subject || '(No subject entered)'}</span>
        </div>
        <div className="flex gap-2">
          <span className="text-text-secondary font-medium w-16">From:</span>
          <span className="text-text-secondary font-mono">CrestFlow &lt;support.crestflow@gmail.com&gt;</span>
        </div>
      </div>

      {/* Email Body Card */}
      <div className="bg-bg-surface rounded-lg p-5 sm:p-7 border border-border-default max-w-lg mx-auto space-y-4 text-text-primary text-xs">
        {bannerText && (
          <div className="inline-block px-2.5 py-1 bg-bg-surface-raised border border-border-default text-accent-critical-critical text-[11px] font-semibold rounded uppercase tracking-wider">
            {bannerText}
          </div>
        )}

        <h3 className="text-base sm:text-lg font-bold text-text-primary">
          {headline || 'Campaign Headline'}
        </h3>

        <p className="text-text-secondary">Hi Creator,</p>

        <div className="space-y-2 text-text-secondary leading-relaxed whitespace-pre-wrap">
          {message || 'Compose your campaign announcement or promotional message here. It will render cleanly with proper line breaks and typography.'}
        </div>

        {actionLabel && (
          <div className="pt-2">
            <span className="inline-block px-4 py-2 bg-bg-surface-raised text-text-primary rounded-lg text-xs font-semibold cursor-default">
              {actionLabel}
            </span>
            {actionUrl && (
              <p className="text-[10px] text-text-secondary font-mono mt-1 truncate">
                Target: {actionUrl}
              </p>
            )}
          </div>
        )}

        <div className="pt-4 border-t border-border-default text-[11px] text-text-secondary">
          <p>&mdash; The CrestFlow Team</p>
          <p className="mt-1 text-[10px] text-text-secondary">You are receiving this official update from CrestFlow.</p>
        </div>
      </div>
    </div>
  );
}
