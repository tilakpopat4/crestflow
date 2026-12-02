import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowLeft, ArrowRight, Check, Plus, Sparkles, X } from 'lucide-react';
import { WorkItem } from '../../types';
import {
  PortfolioAvailability,
  PortfolioCtaLabel,
  PortfolioServiceItem,
  PortfolioWorkItem,
  PublicPortfolioProfile,
} from '../../types/portfolio';
import { ALLOWED_CTA_LABELS, sanitizePlainText } from '../../shared/portfolioValidation';
import { PortfolioWorksManager } from './PortfolioWorksManager';

interface PortfolioSetupWizardProps {
  user: User;
  form: PublicPortfolioProfile;
  setForm: React.Dispatch<React.SetStateAction<PublicPortfolioProfile>>;
  skillsText: string;
  setSkillsText: (v: string) => void;
  highlightsText: string;
  setHighlightsText: (v: string) => void;
  defaultContactEmail: string;
  works: PortfolioWorkItem[];
  workLogItems: WorkItem[];
  onSaveWork: (item: PortfolioWorkItem) => Promise<void>;
  onDeleteWork: (id: string) => Promise<void>;
  onReorderWorks: (works: PortfolioWorkItem[]) => Promise<void>;
  onFinish: () => Promise<void>;
  saving: boolean;
  inputCls: string;
}

const TOTAL_STEPS = 4;
const WIZARD_STEPS = [
  { id: 1, title: 'Basic Identity', subtitle: 'Name and headline' },
  { id: 2, title: 'Availability & Bio', subtitle: 'Status and story' },
  { id: 3, title: 'Skills & Services', subtitle: 'Tools and rates' },
  { id: 4, title: 'Sample Works', subtitle: 'Links and visibility' },
] as const;

/**
 * Step-by-step first-time portfolio builder ("Make Your Own Portfolio").
 */
export const PortfolioSetupWizard: React.FC<PortfolioSetupWizardProps> = ({
  user,
  form,
  setForm,
  skillsText,
  setSkillsText,
  highlightsText,
  setHighlightsText,
  defaultContactEmail,
  works,
  workLogItems,
  onSaveWork,
  onDeleteWork,
  onReorderWorks,
  onFinish,
  saving,
  inputCls,
}) => {
  const [step, setStep] = useState<number>(0);
  const [svcName, setSvcName] = useState('');
  const [svcRate, setSvcRate] = useState('');
  const [stepError, setStepError] = useState('');

  const handleNext = () => {
    setStepError('');
    if (step === 1 && !form.name.trim()) {
      setStepError('Please enter your display name to continue.');
      return;
    }
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  };

  if (step === 0) {
    return (
      <div className="max-w-2xl mx-auto p-6 sm:p-10 rounded-xl bg-bg-surface border border-border-default text-center space-y-5">
        <div className="w-12 h-12 rounded-full bg-bg-surface-raised text-text-primary mx-auto flex items-center justify-center">
          <Sparkles size={22} strokeWidth={1.5} />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Make Your Own Portfolio
          </h2>
          <p className="text-sm text-text-secondary max-w-md mx-auto leading-relaxed">
            Set up your freelancer portfolio step by step. Add your headline, bio, skills, services, and sample works, then save to get your private share link.
          </p>
        </div>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-btn-critical-bg text-btn-critical-fg text-[15px] font-bold border-0 cursor-pointer"
          >
            <span>Get Started</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-5 sm:p-7 rounded-xl bg-bg-surface border border-border-default space-y-6">
      <nav aria-label="Portfolio setup progress" className="relative pt-1 pb-2">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute top-4 left-[12.5%] right-[12.5%] border-t border-dotted border-border-default"
        />
        <ol className="relative grid grid-cols-4 gap-2">
          {WIZARD_STEPS.map((item) => {
            const isDone = step > item.id;
            const isCurrent = step === item.id;
            return (
              <li key={item.id} className="flex flex-col items-center text-center min-w-0">
                <span
                  className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold tabular-figures transition-colors ${
                    isDone
                      ? 'bg-pill-active-bg text-pill-active-fg'
                      : isCurrent
                      ? 'bg-btn-critical-bg text-btn-critical-fg'
                      : 'bg-bg-surface-raised text-text-secondary'
                  }`}
                >
                  {isDone ? <Check size={14} strokeWidth={2.5} /> : item.id}
                </span>
                <span
                  className={`mt-2 text-[11px] sm:text-xs font-semibold leading-tight truncate max-w-full ${
                    isDone || isCurrent ? 'text-text-primary' : 'text-text-secondary'
                  }`}
                >
                  {item.title}
                </span>
                <span className="hidden sm:block mt-0.5 text-[11px] text-text-secondary leading-tight truncate max-w-full">
                  {item.subtitle}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary">1. Basic Identity &amp; Headline</h2>
            <p className="text-xs text-text-secondary mt-0.5">How your name and specialty appear at the top of your portfolio.</p>
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Display Name *</label>
              <input type="text" placeholder="e.g. Tilak Popat" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Role / Job Title</label>
              <input type="text" placeholder="e.g. Video Editor" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Hero Headline (max 80 chars)</label>
              <input type="text" maxLength={80} placeholder="e.g. Short-form &amp; brand video editor for creators" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} className={inputCls} />
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary">2. Availability &amp; Bio</h2>
            <p className="text-xs text-text-secondary mt-0.5">Let potential clients know your availability, response time, and story.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Availability</label>
              <select value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value as PortfolioAvailability })} className={inputCls}>
                <option value="open">Open for new projects</option>
                <option value="limited">Limited availability</option>
                <option value="closed">Not taking new clients</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Reply Time</label>
              <input type="text" placeholder="within 24 hours" value={form.responseTimeText} onChange={(e) => setForm({ ...form, responseTimeText: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Location (optional)</label>
              <input type="text" placeholder="e.g. Mumbai, India" value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Primary CTA Label</label>
              <select value={form.ctaLabel} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value as PortfolioCtaLabel })} className={inputCls}>
                {ALLOWED_CTA_LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">Short Bio</label>
            <textarea rows={3} placeholder="Tell clients about your experience and the results you deliver..." value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className={inputCls} />
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary">3. Skills, Highlights &amp; Services</h2>
            <p className="text-xs text-text-secondary mt-0.5">Add your tools, key wins, and starting rates (all optional).</p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">Tools &amp; Skills (comma-separated)</label>
            <input type="text" placeholder="e.g. Premiere Pro, After Effects, DaVinci Resolve" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">Highlights (one per line)</label>
            <textarea rows={2} placeholder="e.g. 20+ campaigns delivered" value={highlightsText} onChange={(e) => setHighlightsText(e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-text-secondary">Services</label>
            <div className="flex flex-wrap gap-2">
              <input type="text" placeholder="Service name" value={svcName} onChange={(e) => setSvcName(e.target.value)} className={`${inputCls} sm:w-52`} />
              <input type="number" placeholder="Starting ₹ (optional)" value={svcRate} onChange={(e) => setSvcRate(e.target.value)} className={`${inputCls} sm:w-44`} />
              <button
                type="button"
                onClick={() => {
                  if (!svcName.trim()) return;
                  const item: PortfolioServiceItem = { id: crypto.randomUUID(), name: sanitizePlainText(svcName, 60), startingPriceInr: svcRate ? Number(svcRate) : undefined };
                  setForm({ ...form, services: [...form.services, item] });
                  setSvcName('');
                  setSvcRate('');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer"
              >
                <Plus size={13} /> Add service
              </button>
            </div>
            {form.services.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {form.services.map((s) => (
                  <span key={s.id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-bg-surface-raised text-xs text-text-primary">
                    {s.name}{s.startingPriceInr ? ` (₹${s.startingPriceInr})` : ''}
                    <button type="button" onClick={() => setForm({ ...form, services: form.services.filter((x) => x.id !== s.id) })} className="text-accent-critical bg-transparent border-0 cursor-pointer p-0" aria-label={`Remove ${s.name}`}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-bold text-text-primary">4. Sample Works &amp; Visibility</h2>
            <p className="text-xs text-text-secondary mt-0.5">Add sample work links now or skip and add them anytime later.</p>
          </div>
          <PortfolioWorksManager user={user} works={works} workLogItems={workLogItems} onSaveWork={onSaveWork} onDeleteWork={onDeleteWork} onReorderWorks={onReorderWorks} />
          <div className="flex flex-wrap gap-4 pt-2 text-xs text-text-secondary">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.searchIndexable} onChange={(e) => setForm({ ...form, searchIndexable: e.target.checked })} />
              Allow search engines to index (noindex when off)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.showContactButton} onChange={(e) => setForm({ ...form, showContactButton: e.target.checked, publicContactEmail: e.target.checked ? defaultContactEmail : '' })} />
              Show direct contact button
            </label>
          </div>
        </div>
      )}

      {stepError && <p className="text-xs font-semibold text-accent-critical">{stepError}</p>}

      <div className="flex items-center justify-between pt-2 border-t border-border-default">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-bg-surface-raised hover:bg-btn-secondary-hover text-xs font-semibold text-text-primary border-0 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back</span>
        </button>

        {step < TOTAL_STEPS ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg text-xs font-semibold border-0 cursor-pointer"
          >
            <span>Next</span>
            <ArrowRight size={14} />
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => void onFinish()}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-btn-critical-bg text-btn-critical-fg text-xs font-bold border-0 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
          >
            <Check size={14} />
            <span>{saving ? 'Saving...' : 'Save & Finish Portfolio'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
