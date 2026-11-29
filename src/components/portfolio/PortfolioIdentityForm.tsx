import React, { useState } from 'react';
import {
  PortfolioAvailability,
  PortfolioCtaLabel,
  PortfolioServiceItem,
  PortfolioThemePreset,
  PublicPortfolioProfile,
} from '../../types/portfolio';
import { CURATED_ACCENT_PALETTE } from '../../shared/portfolioContrast';
import { ALLOWED_CTA_LABELS, sanitizePlainText } from '../../shared/portfolioValidation';

interface PortfolioIdentityFormProps {
  form: PublicPortfolioProfile;
  setForm: React.Dispatch<React.SetStateAction<PublicPortfolioProfile>>;
  accent: string;
  adjusted: boolean;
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
  accent,
  adjusted,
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
    <div className="p-5 rounded-xl bg-[#131318] border border-[#2A2A33] space-y-4">
      <h2 className="text-base font-semibold">Theme &amp; Identity</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {(['studio_dark', 'editorial_light', 'bold_color'] as PortfolioThemePreset[]).map((p) => (
          <button key={p} type="button" onClick={() => setForm({ ...form, themePreset: p })} className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer capitalize ${form.themePreset === p ? 'border-[#E0002B] bg-[#1B1B22]' : 'border-[#2A2A33] bg-[#0B0B0E]'}`}>
            {p.replace('_', ' ')}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {CURATED_ACCENT_PALETTE.map((c) => (
          <button key={c} type="button" onClick={() => setForm({ ...form, accentColor: c })} aria-label={`Accent ${c}`} className="w-7 h-7 rounded-full border-2 cursor-pointer" style={{ backgroundColor: c, borderColor: form.accentColor === c ? '#FFFFFF' : 'transparent' }} />
        ))}
        <input type="color" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} aria-label="Custom accent color" className="w-8 h-8 rounded bg-transparent border-0 cursor-pointer" />
        {adjusted && <span className="text-[11px] text-[#FFB020]">Auto-adjusted to {accent} for WCAG AA contrast</span>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="text" placeholder="Display name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
        <input type="text" placeholder="Job title" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} className={inputCls} />
        <input type="text" maxLength={80} placeholder="Hero headline (max 80 chars)" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} className={`${inputCls} sm:col-span-2`} />
        <input type="text" placeholder="Location (city, optional)" value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
        <input type="text" placeholder="Reply time (e.g. within 24 hours)" value={form.responseTimeText} onChange={(e) => setForm({ ...form, responseTimeText: e.target.value })} className={inputCls} />
        <select value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value as PortfolioAvailability })} className={inputCls}>
          <option value="open">Open for new projects</option>
          <option value="limited">Limited availability</option>
          <option value="closed">Not taking new clients</option>
        </select>
        <select value={form.ctaLabel} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value as PortfolioCtaLabel })} className={inputCls}>
          {ALLOWED_CTA_LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>
      <textarea rows={3} placeholder="Short bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className={inputCls} />
      <input type="url" placeholder="Cover image URL (allowlisted HTTPS)" value={form.coverImageUrl || ''} onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })} className={inputCls} />
      <input type="text" placeholder="Tools &amp; skills (comma-separated)" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className={inputCls} />
      <textarea rows={2} placeholder="Highlights (one per line, e.g. 20+ campaigns delivered)" value={highlightsText} onChange={(e) => setHighlightsText(e.target.value)} className={inputCls} />

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <input type="text" placeholder="Service name" value={svcName} onChange={(e) => setSvcName(e.target.value)} className={`${inputCls} sm:w-48`} />
          <input type="number" placeholder="Starting ₹ (optional)" value={svcRate} onChange={(e) => setSvcRate(e.target.value)} className={`${inputCls} sm:w-40`} />
          <button type="button" onClick={() => {
            if (!svcName.trim()) return;
            const item: PortfolioServiceItem = { id: crypto.randomUUID(), name: sanitizePlainText(svcName, 60), startingPriceInr: svcRate ? Number(svcRate) : undefined };
            setForm({ ...form, services: [...form.services, item] });
            setSvcName(''); setSvcRate('');
          }} className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#1B1B22] border border-[#2A2A33] cursor-pointer">Add service</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {form.services.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1B1B22] border border-[#2A2A33] text-xs">
              {s.name}{s.startingPriceInr ? ` (₹${s.startingPriceInr})` : ''}
              <button type="button" onClick={() => setForm({ ...form, services: form.services.filter((x) => x.id !== s.id) })} className="text-[#F0607A] bg-transparent border-0 cursor-pointer">×</button>
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-[#A1A1AA]">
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
