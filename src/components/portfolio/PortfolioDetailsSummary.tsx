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
      <div className="p-5 sm:p-6 rounded-[24px] bg-bg-surface space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-semibold text-text-primary">Portfolio Details</h2>
            <StatusBadge status={form.isPublished ? 'Active' : 'Draft'} label={form.isPublished ? 'Published' : 'Draft'} />
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-bg-app">
              <div className="w-14 h-1.5 rounded-full bg-bg-surface overflow-hidden">
                <div
                  className="h-full rounded-full bg-text-primary transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, completenessScore))}%` }}
                />
              </div>
              <span className="text-[11px] font-mono text-text-secondary tabular-figures">{completenessScore}%</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-btn-primary-bg hover:bg-btn-primary-hover text-xs font-semibold text-btn-primary-fg border-0 cursor-pointer transition-colors"
          >
            <Edit2 size={13} />
            <span>Edit Details</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="p-4 rounded-[16px] bg-bg-app space-y-2 sm:col-span-2 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Portfolio URL</span>
              <div className="flex items-center gap-2">
                {previewUrl && (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-bg-surface hover:bg-pill-hover-bg text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors"
                  >
                    <span>Open Preview</span>
                    <ExternalLink size={11} />
                  </a>
                )}
                {portfolioUrl && (
                  <a
                    href={portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-bg-surface hover:bg-pill-hover-bg text-[11px] font-medium text-text-primary transition-colors"
                  >
                    <span>Open Live</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>
            </div>
            <span className="text-sm font-mono font-semibold text-text-primary block truncate">{portfolioUrl || 'Not configured'}</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-bg-app space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Display Name</span>
            <span className="text-sm font-semibold text-text-primary block truncate">{form.name || '—'}</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-bg-app space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Role / Job Title</span>
            <span className="text-sm font-semibold text-text-primary block truncate">{form.jobTitle || '—'}</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-bg-app space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Availability</span>
            <span className="text-sm font-semibold text-text-primary block truncate">{AVAILABILITY_LABELS[form.availability] || form.availability}</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-bg-app space-y-1 sm:col-span-2 lg:col-span-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Hero Headline</span>
            <span className="text-sm text-text-primary block leading-snug">{form.headline || 'Not set'}</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-bg-app space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Location</span>
            <span className="text-sm text-text-primary block truncate">{form.location || 'Not set'}</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-bg-app space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Reply Time</span>
            <span className="text-sm text-text-primary block truncate">{form.responseTimeText || 'within 24 hours'}</span>
          </div>
          <div className="p-3.5 rounded-[16px] bg-bg-app space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Button Label</span>
            <span className="text-sm text-text-primary block truncate">{form.ctaLabel}</span>
          </div>
        </div>

        <div className="p-4 rounded-[16px] bg-bg-app space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Short Bio</span>
          <p className="text-sm text-text-primary whitespace-pre-line leading-relaxed">{form.bio || 'No bio added yet.'}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-4 rounded-[16px] bg-bg-app space-y-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Tools &amp; Skills</span>
            {form.skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {form.skills.map((skill) => (
                  <span key={skill} className="px-2.5 py-1 rounded-full bg-bg-surface text-xs font-medium text-text-primary">
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-secondary">No skills listed.</p>
            )}
          </div>

          <div className="p-4 rounded-[16px] bg-bg-app space-y-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Services</span>
            {form.services.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {form.services.map((s) => (
                  <span key={s.id} className="px-2.5 py-1 rounded-full bg-bg-surface text-xs font-medium text-text-primary">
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
          <div className="p-4 rounded-[16px] bg-bg-app space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary block">Highlights</span>
            <ul className="space-y-1 text-sm text-text-primary list-disc list-inside">
              {form.highlights.map((h) => <li key={h}>{h}</li>)}
            </ul>
          </div>
        )}

        <div className="p-4 rounded-[16px] bg-bg-app space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Sample Works
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-bg-surface text-[11px] font-semibold font-mono tabular-nums text-text-secondary">
              {works.length}
            </span>
          </div>
          {works.length > 0 ? (
            <div className="space-y-1.5 max-h-[300px] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {works.map((w, idx) => (
                <div
                  key={w.id}
                  className="px-3.5 py-2.5 rounded-[12px] bg-bg-surface flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-bg-app text-[11px] font-mono tabular-nums text-text-secondary flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-text-primary truncate">{w.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-text-secondary hidden sm:inline">{w.category}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium capitalize bg-bg-app ${
                        w.status === 'published' ? 'text-text-primary' : 'text-text-secondary'
                      }`}
                    >
                      {w.status}
                    </span>
                  </div>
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
