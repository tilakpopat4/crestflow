import React from 'react';
import { User } from 'firebase/auth';
import { Edit2, ExternalLink } from 'lucide-react';
import { PortfolioWorkItem, PublicPortfolioProfile } from '../../types/portfolio';
import { StatusBadge } from '../ui/StatusBadge';
import { PortfolioSharePanel } from './PortfolioSharePanel';

interface PortfolioDetailsSummaryProps {
  user: User;
  form: PublicPortfolioProfile;
  works: PortfolioWorkItem[];
  portfolioUrl: string;
  previewUrl?: string;
  completenessScore: number;
  onEdit: () => void;
}

const AVAILABILITY_LABELS: Record<string, string> = {
  open: 'Open for new projects',
  limited: 'Limited availability',
  closed: 'Not taking new clients',
};

/**
 * Clean read-only summary of saved portfolio details with Edit action and share link.
 */
export const PortfolioDetailsSummary: React.FC<PortfolioDetailsSummaryProps> = ({
  user,
  form,
  works,
  portfolioUrl,
  previewUrl,
  completenessScore,
  onEdit,
}) => {
  return (
    <div className="space-y-6">
      <div className="p-5 sm:p-6 rounded-xl bg-bg-surface border border-border-default space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border-default">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-base font-semibold text-text-primary">Portfolio Details</h2>
            <StatusBadge status={form.isPublished ? 'Active' : 'Draft'} label={form.isPublished ? 'Published' : 'Draft'} />
            <span className="text-xs font-mono text-text-secondary tabular-figures">{completenessScore}% complete</span>
          </div>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-bg-surface-raised hover:bg-btn-secondary-hover text-xs font-semibold text-text-primary border-0 cursor-pointer"
          >
            <Edit2 size={13} />
            <span>Edit Details</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1.5 sm:col-span-2 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Portfolio URL</span>
              <div className="flex items-center gap-3">
                {previewUrl && (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-text-primary underline"
                  >
                    <span>Open Preview</span>
                    <ExternalLink size={12} />
                  </a>
                )}
                {portfolioUrl && (
                  <a
                    href={portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-text-primary hover:underline"
                  >
                    <span>Open Live</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
            <span className="text-sm font-mono font-semibold text-text-primary block truncate">{portfolioUrl || 'Not configured'}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Display Name</span>
            <span className="text-sm font-semibold text-text-primary block">{form.name || '—'}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Role / Job Title</span>
            <span className="text-sm font-semibold text-text-primary block">{form.jobTitle || '—'}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Availability</span>
            <span className="text-sm font-semibold text-text-primary block">{AVAILABILITY_LABELS[form.availability] || form.availability}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1 sm:col-span-2 lg:col-span-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Hero Headline</span>
            <span className="text-sm text-text-primary block">{form.headline || 'Not set'}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Location</span>
            <span className="text-sm text-text-primary block">{form.location || 'Not set'}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Reply Time</span>
            <span className="text-sm text-text-primary block">{form.responseTimeText || 'within 24 hours'}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Button Label</span>
            <span className="text-sm text-text-primary block">{form.ctaLabel}</span>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Short Bio</span>
          <p className="text-sm text-text-primary whitespace-pre-line leading-relaxed">{form.bio || 'No bio added yet.'}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Tools &amp; Skills</span>
            {form.skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {form.skills.map((skill) => (
                  <span key={skill} className="px-2.5 py-1 rounded-full bg-bg-surface text-xs text-text-primary">
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-secondary">No skills listed.</p>
            )}
          </div>

          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Services</span>
            {form.services.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {form.services.map((s) => (
                  <span key={s.id} className="px-2.5 py-1 rounded-full bg-bg-surface text-xs text-text-primary">
                    {s.name}{s.startingPriceInr ? ` (₹${s.startingPriceInr})` : ''}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-secondary">No services listed.</p>
            )}
          </div>
        </div>

        {form.highlights.length > 0 && (
          <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Highlights</span>
            <ul className="space-y-1 text-sm text-text-primary list-disc list-inside">
              {form.highlights.map((h) => <li key={h}>{h}</li>)}
            </ul>
          </div>
        )}

        <div className="p-3.5 rounded-lg bg-bg-surface-raised space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">
            Sample Works ({works.length})
          </span>
          {works.length > 0 ? (
            <div className="divide-y divide-border-default">
              {works.map((w) => (
                <div key={w.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-text-primary truncate">{w.title}</span>
                  <span className="text-text-secondary shrink-0">{w.category} · {w.status}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-text-secondary">No sample works added yet.</p>
          )}
        </div>
      </div>

      <PortfolioSharePanel user={user} portfolioUrl={portfolioUrl} freelancerName={form.name} />
    </div>
  );
};
