import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { Eye, Globe, Lock, Save } from 'lucide-react';
import { db } from '../../firebase';
import { UserProfile, WorkItem } from '../../types';
import {
  PortfolioAvailability,
  PortfolioCtaLabel,
  PortfolioServiceItem,
  PortfolioThemePreset,
  PortfolioWorkItem,
  PublicPortfolioProfile,
} from '../../types/portfolio';
import { CURATED_ACCENT_PALETTE, resolveAccessibleAccent } from '../../shared/portfolioContrast';
import { ALLOWED_CTA_LABELS, computePortfolioCompleteness, sanitizePlainText, validatePortfolioUsername } from '../../shared/portfolioValidation';
import { isAllowedImageUrl, sanitizeExternalHttpsUrl } from '../../shared/portfolioEmbeds';
import { useAccess } from '../../hooks/useAccess';
import { useFirestore } from '../../hooks/useFirestore';
import { getUserHandle } from '../../lib/userHandle';
import { SITE_URL } from '../../lib/siteConfig';
import { PortfolioWorksManager } from './PortfolioWorksManager';
import { PortfolioSharePanel } from './PortfolioSharePanel';
import { PublicPortfolioPage } from './PublicPortfolioPage';

interface PortfolioEditorPageProps {
  user: User;
  profile: UserProfile | null;
}

export default function PortfolioEditorPage({ user, profile }: PortfolioEditorPageProps) {
  const access = useAccess();
  const isExploring = access.state === 'none';
  const handle = useMemo(() => getUserHandle(profile, user), [profile, user]);
  const { data: workLogItems } = useFirestore<WorkItem>('workItems', !isExploring ? user.uid : undefined);

  const [form, setForm] = useState<PublicPortfolioProfile>({
    userId: user.uid,
    username: handle,
    isPublished: false,
    searchIndexable: false,
    themePreset: 'studio_dark',
    accentColor: '#E0002B',
    name: profile?.name || user.displayName || 'Freelancer',
    jobTitle: profile?.professionalTitle || 'Freelancer',
    headline: '',
    bio: profile?.workExperienceBio || '',
    aboutText: '',
    availability: 'open',
    responseTimeText: 'within 24 hours',
    location: '',
    freelanceStartDate: profile?.freelanceStartDate || '',
    coverImageUrl: '',
    photoURL: profile?.photoURL || user.photoURL || '',
    ctaLabel: 'Work with me',
    showContactButton: false,
    services: [],
    skills: [],
    highlights: [],
    socialLinks: {},
    sectionOrder: ['works', 'testimonials'],
    showWorks: true,
    showTestimonials: true,
    updatedAt: Date.now(),
  });
  const [works, setWorks] = useState<PortfolioWorkItem[]>([]);
  const [skillsText, setSkillsText] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [svcName, setSvcName] = useState('');
  const [svcRate, setSvcRate] = useState('');
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!handle || isExploring) return;
    let active = true;
    Promise.all([
      getDoc(doc(db, 'publicProfiles', handle)),
      getDocs(collection(db, 'publicProfiles', handle, 'works')),
    ]).then(([profSnap, worksSnap]) => {
      if (!active) return;
      if (profSnap.exists()) {
        const loaded = profSnap.data() as PublicPortfolioProfile;
        setForm((prev) => ({ ...prev, ...loaded, username: handle, userId: user.uid }));
        setSkillsText((loaded.skills || []).join(', '));
        setHighlightsText((loaded.highlights || []).join('\n'));
      }
      const wList = worksSnap.docs.map((d) => d.data() as PortfolioWorkItem).sort((a, b) => a.order - b.order);
      setWorks(wList);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [handle, user.uid, isExploring]);

  const { accent, adjusted } = resolveAccessibleAccent(form.accentColor, form.themePreset);
  const completeness = computePortfolioCompleteness({
    name: form.name,
    jobTitle: form.jobTitle,
    headline: form.headline,
    bio: form.bio,
    servicesCount: form.services.length,
    publishedWorksCount: works.filter((w) => w.status === 'published').length,
    photoURL: form.photoURL,
  });

  const saveProfileDoc = async (overrides?: Partial<PublicPortfolioProfile>) => {
    if (!access.requireAccess('publish_portal', 'Upgrade or start a trial to save your public portfolio.')) return;
    const uCheck = validatePortfolioUsername(handle);
    if (!uCheck.valid) {
      setMsg(uCheck.error || 'Invalid username.');
      return;
    }
    if (form.coverImageUrl && !isAllowedImageUrl(form.coverImageUrl)) {
      setMsg('Cover image must be an allowlisted HTTPS image host.');
      return;
    }
    setSaving(true);
    setMsg('');
    try {
      const next: PublicPortfolioProfile = {
        ...form,
        ...overrides,
        userId: user.uid,
        username: uCheck.handle,
        accentColor: accent,
        name: sanitizePlainText(form.name, 120),
        jobTitle: sanitizePlainText(form.jobTitle, 120),
        headline: sanitizePlainText(form.headline, 80),
        bio: sanitizePlainText(form.bio, 2000),
        aboutText: sanitizePlainText(form.aboutText, 5000),
        location: sanitizePlainText(form.location, 100),
        responseTimeText: sanitizePlainText(form.responseTimeText, 80) || 'within 24 hours',
        skills: skillsText.split(',').map((s) => sanitizePlainText(s, 40)).filter(Boolean).slice(0, 20),
        highlights: highlightsText.split('\n').map((s) => sanitizePlainText(s, 100)).filter(Boolean).slice(0, 8),
        socialLinks: {
          instagram: sanitizeExternalHttpsUrl(form.socialLinks.instagram || '') || '',
          youtube: sanitizeExternalHttpsUrl(form.socialLinks.youtube || '') || '',
          linkedin: sanitizeExternalHttpsUrl(form.socialLinks.linkedin || '') || '',
          website: sanitizeExternalHttpsUrl(form.socialLinks.website || '') || '',
        },
        updatedAt: Date.now(),
      };
      await setDoc(doc(db, 'publicProfiles', uCheck.handle), next, { merge: true });
      setForm(next);
      setMsg('Portfolio saved.');
    } catch (err: any) {
      setMsg(err?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const portfolioUrl = `${SITE_URL}/${handle}/onboarding`;
  const inputCls = 'w-full px-3 py-2 bg-[#1B1B22] border border-[#2A2A33] rounded-lg text-sm text-[#F7F7F8] focus:outline-none focus:ring-2 focus:ring-[#FF2D4A]';

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 text-[#F7F7F8]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Portfolio Editor</h1>
          <p className="text-sm text-[#A1A1AA]">Personalize your public page at /{handle}/onboarding</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowMobilePreview((v) => !v)} className="xl:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1B1B22] border border-[#2A2A33] cursor-pointer">
            <Eye size={14} /> {showMobilePreview ? 'Editor' : 'Preview'}
          </button>
          <button type="button" onClick={() => saveProfileDoc({ isPublished: !form.isPublished })} disabled={saving} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#1B1B22] border border-[#2A2A33] cursor-pointer">
            {form.isPublished ? <Globe size={14} className="text-[#2DD4A0]" /> : <Lock size={14} className="text-[#FFB020]" />}
            {form.isPublished ? 'Published (Unpublish)' : 'Unpublished (Publish)'}
          </button>
          <button type="button" onClick={() => saveProfileDoc()} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#E0002B] hover:bg-[#FF2D4A] text-[#F7F7F8] border-0 cursor-pointer">
            <Save size={14} /> {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {msg && <p className="text-xs font-medium text-[#FFC145]">{msg}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={`xl:col-span-7 space-y-5 ${showMobilePreview ? 'hidden xl:block' : ''}`}>
          <div className="p-4 rounded-xl bg-[#131318] border border-[#2A2A33] space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Profile completeness</span>
              <span className="font-mono text-[#FFC145]">{completeness.score}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#1B1B22] overflow-hidden">
              <div className="h-full bg-[#FFC145]" style={{ width: `${completeness.score}%` }} />
            </div>
            {completeness.suggestions[0] && <p className="text-xs text-[#A1A1AA]">Next: {completeness.suggestions[0]}</p>}
          </div>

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
                <input type="checkbox" checked={form.showContactButton} onChange={(e) => setForm({ ...form, showContactButton: e.target.checked, publicContactEmail: e.target.checked ? (profile?.email || user.email || '') : '' })} />
                Show direct contact button
              </label>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#131318] border border-[#2A2A33]">
            <PortfolioWorksManager
              user={user}
              works={works}
              workLogItems={workLogItems}
              onSaveWork={async (item) => {
                if (!access.requireAccess('publish_portal', 'Activate a plan to save portfolio works.')) return;
                await setDoc(doc(db, 'publicProfiles', handle, 'works', item.id), item, { merge: true });
                setWorks((prev) => [...prev.filter((w) => w.id !== item.id), item].sort((a, b) => a.order - b.order));
              }}
              onDeleteWork={async (id) => {
                if (!access.requireAccess('publish_portal', 'Activate a plan to delete portfolio works.')) return;
                await deleteDoc(doc(db, 'publicProfiles', handle, 'works', id));
                setWorks((prev) => prev.filter((w) => w.id !== id));
              }}
              onReorderWorks={async (next) => {
                setWorks(next);
                await Promise.all(next.map((w) => setDoc(doc(db, 'publicProfiles', handle, 'works', w.id), { order: w.order }, { merge: true })));
              }}
            />
          </div>

          <PortfolioSharePanel user={user} portfolioUrl={portfolioUrl} freelancerName={form.name} />
        </div>

        <div className={`xl:col-span-5 ${showMobilePreview ? '' : 'hidden xl:block'} xl:sticky xl:top-4 rounded-xl overflow-hidden border border-[#2A2A33] max-h-[85vh] overflow-y-auto`}>
          <PublicPortfolioPage data={{ success: true, profile: { ...form, accentColor: accent }, works: works.filter((w) => w.status === 'published'), testimonials: [], acceptingRequests: true }} isPreview />
        </div>
      </div>
    </div>
  );
}
