import React, { useState } from 'react';
import {
  PortfolioAvailability,
  PortfolioCtaLabel,
  PortfolioServiceItem,
  PublicPortfolioProfile,
} from '../../types/portfolio';
import { ALLOWED_CTA_LABELS, sanitizePlainText } from '../../shared/portfolioValidation';
import { PortfolioUsernameField } from './PortfolioUsernameField';
import { SelectDropdown } from '../ui/SelectDropdown';

interface PortfolioIdentityFormProps {
  form: PublicPortfolioProfile;
  setForm: React.Dispatch<React.SetStateAction<PublicPortfolioProfile>>;
  savedHandle?: string;
  skillsText: string;
  setSkillsText: (v: string) => void;
  highlightsText: string;
  setHighlightsText: (v: string) => void;
  defaultContactEmail: string;
  inputCls: string;
}

export const PortfolioIdentityForm: React.FC<PortfolioIdentityFormProps> = ({
  form,
  setForm,
  savedHandle,
  skillsText,
  setSkillsText,
  highlightsText,
  setHighlightsText,
  defaultContactEmail,
  inputCls,
}) => {
  const [svcName, setSvcName] = useState('');
  const [svcRate, setSvcRate] = useState('');

  return (
    <div className="p-5 rounded-xl bg-bg-surface border border-border-default space-y-4">
      <h2 className="text-base font-semibold">Portfolio Details</h2>
      <PortfolioUsernameField
        value={form.username}
        savedHandle={savedHandle}
        onChange={(nextUsername) => setForm({ ...form, username: nextUsername })}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="text" placeholder="Display name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
        <input type="text" placeholder="Job title" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} className={inputCls} />
        <input type="text" maxLength={80} placeholder="Hero headline (max 80 chars)" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} className={`${inputCls} sm:col-span-2`} />
        <input type="text" placeholder="Location (city, optional)" value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
        <input type="text" placeholder="Reply time (e.g. within 24 hours)" value={form.responseTimeText} onChange={(e) => setForm({ ...form, responseTimeText: e.target.value })} className={inputCls} />
        <SelectDropdown
          value={form.availability}
          showPlaceholderOption={false}
          ariaLabel="Availability"
          onChange={(val) => setForm({ ...form, availability: val as PortfolioAvailability })}
          options={[
            { value: 'open', label: 'Open for new projects' },
            { value: 'limited', label: 'Limited availability' },
            { value: 'closed', label: 'Not taking new clients' },
          ]}
        />
        <SelectDropdown
          value={form.ctaLabel}
          showPlaceholderOption={false}
          ariaLabel="CTA label"
          onChange={(val) => setForm({ ...form, ctaLabel: val as PortfolioCtaLabel })}
          options={ALLOWED_CTA_LABELS.map((l) => ({ value: l, label: l }))}
        />
      </div>
      <textarea rows={3} placeholder="Short bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className={inputCls} />
      <input type="text" placeholder="Tools &amp; skills (comma-separated)" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className={inputCls} />
      <textarea rows={2} placeholder="Highlights (one per line, e.g. 20+ campaigns delivered)" value={highlightsText} onChange={(e) => setHighlightsText(e.target.value)} className={inputCls} />

      <div className="space-y-2">
        <label className="block text-xs font-semibold text-text-secondary">Services (creates tabs for your sample works)</label>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Service name (e.g. Reels Editing)"
            value={svcName}
            onChange={(e) => setSvcName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (!svcName.trim()) return;
              const item: PortfolioServiceItem = { id: crypto.randomUUID(), name: sanitizePlainText(svcName, 60), startingPriceInr: svcRate ? Number(svcRate) : undefined };
              setForm({ ...form, services: [...form.services, item] });
              setSvcName(''); setSvcRate('');
            }}
            className={`${inputCls} sm:w-48`}
          />
          <input type="number" placeholder="Starting ₹ (optional)" value={svcRate} onChange={(e) => setSvcRate(e.target.value)} className={`${inputCls} sm:w-40`} />
          <button type="button" onClick={() => {
            if (!svcName.trim()) return;
            const item: PortfolioServiceItem = { id: crypto.randomUUID(), name: sanitizePlainText(svcName, 60), startingPriceInr: svcRate ? Number(svcRate) : undefined };
            setForm({ ...form, services: [...form.services, item] });
            setSvcName(''); setSvcRate('');
          }} className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer">Add service</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {form.services.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-bg-surface-raised text-xs">
              {s.name}{s.startingPriceInr ? ` (₹${s.startingPriceInr})` : ''}
              <button type="button" onClick={() => setForm({ ...form, services: form.services.filter((x) => x.id !== s.id) })} className="text-accent-critical bg-transparent border-0 cursor-pointer">×</button>
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-text-secondary">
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
  );
};
