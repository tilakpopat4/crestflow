import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Eye, Globe, Lock, Save } from 'lucide-react';
import { UserProfile, WorkItem } from '../../types';
import { PortfolioWorkItem, PublicPortfolioProfile } from '../../types/portfolio';
import { resolveAccessibleAccent } from '../../shared/portfolioContrast';
import { computePortfolioCompleteness, sanitizePlainText, validatePortfolioUsername } from '../../shared/portfolioValidation';
import { isAllowedImageUrl, sanitizeExternalHttpsUrl } from '../../shared/portfolioEmbeds';
import { useAccess } from '../../hooks/useAccess';
import { useFirestore } from '../../hooks/useFirestore';
import { getUserHandle } from '../../lib/userHandle';
import { SITE_URL } from '../../lib/siteConfig';
import { PortfolioIdentityForm } from './PortfolioIdentityForm';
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
    accentColor: '#E1002D',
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
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!handle || isExploring) return;
    let active = true;
    user.getIdToken()
      .then((tok) => fetch(`/api/portfolio/me?handle=${encodeURIComponent(handle)}`, { headers: { Authorization: `Bearer ${tok}` } }))
      .then((r) => r.json())
      .then((j: { success?: boolean; profile?: PublicPortfolioProfile | null; works?: PortfolioWorkItem[] }) => {
        if (!active || !j.success) return;
        if (j.profile) {
          setForm((prev) => ({ ...prev, ...j.profile, username: handle, userId: user.uid }));
          setSkillsText((j.profile.skills || []).join(', '));
          setHighlightsText((j.profile.highlights || []).join('\n'));
        }
        if (Array.isArray(j.works)) setWorks(j.works);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [handle, user, isExploring]);

  const { accent } = resolveAccessibleAccent('#E1002D', 'studio_dark');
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
      const tok = await user.getIdToken();
      const res = await fetch('/api/portfolio/me', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      const json = (await res.json()) as { success?: boolean; profile?: PublicPortfolioProfile; error?: string };
      if (!res.ok || !json.success) throw new Error(json.error || 'Save failed.');
      setForm(json.profile || next);
      setMsg('Portfolio saved.');
    } catch (err: any) {
      setMsg(err?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const portfolioUrl = form.portfolioId ? `${SITE_URL}/portfolio/${form.portfolioId}` : '';
  const inputCls = 'w-full px-3 py-2 bg-bg-surface-raised border border-border-default rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-[#E1002D]';

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 text-text-primary">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Portfolio Editor</h1>
          <p className="text-sm text-text-secondary">
            {form.portfolioId ? `Private share link: /portfolio/${form.portfolioId}` : 'Save your portfolio to generate a private /portfolio/<id> link'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowMobilePreview((v) => !v)} className="xl:hidden inline-flex items-center gap-1.5 px-[13px] py-[9px] rounded-lg text-xs font-medium bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer">
            <Eye size={14} /> {showMobilePreview ? 'Editor' : 'Preview'}
          </button>
          <button type="button" onClick={() => saveProfileDoc({ isPublished: !form.isPublished })} disabled={saving} className="inline-flex items-center gap-1.5 px-[15px] py-[9px] rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer">
            {form.isPublished ? <Globe size={14} className="text-text-primary" /> : <Lock size={14} className="text-text-primary" />}
            {form.isPublished ? 'Published (Unpublish)' : 'Unpublished (Publish)'}
          </button>
          <button type="button" onClick={() => saveProfileDoc()} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary border-0 cursor-pointer">
            <Save size={14} /> {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {msg && <p className="text-xs font-medium text-text-primary">{msg}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={`xl:col-span-7 space-y-5 ${showMobilePreview ? 'hidden xl:block' : ''}`}>
          <div className="p-4 rounded-xl bg-bg-surface border border-border-default space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Profile completeness</span>
              <span className="font-mono text-text-primary">{completeness.score}%</span>
            </div>
            <div className="h-2 rounded-full bg-bg-surface-raised overflow-hidden">
              <div className="h-full bg-bg-surface-raised" style={{ width: `${completeness.score}%` }} />
            </div>
            {completeness.suggestions[0] && <p className="text-xs text-text-secondary">Next: {completeness.suggestions[0]}</p>}
          </div>

          <PortfolioIdentityForm
            form={form}
            setForm={setForm}
            skillsText={skillsText}
            setSkillsText={setSkillsText}
            highlightsText={highlightsText}
            setHighlightsText={setHighlightsText}
            defaultContactEmail={profile?.email || user.email || ''}
            inputCls={inputCls}
          />

          <div className="p-5 rounded-xl bg-bg-surface border border-border-default">
            <PortfolioWorksManager
              user={user}
              works={works}
              workLogItems={workLogItems}
              onSaveWork={async (item) => {
                if (!access.requireAccess('publish_portal', 'Activate a plan to save portfolio works.')) return;
                const tok = await user.getIdToken();
                const res = await fetch('/api/portfolio/works', {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
                  body: JSON.stringify({ handle, work: item }),
                });
                const json = (await res.json()) as { success?: boolean; work?: PortfolioWorkItem; error?: string };
                if (!res.ok || !json.success) throw new Error(json.error || 'Failed to save work item.');
                const saved = json.work || item;
                setWorks((prev) => [...prev.filter((w) => w.id !== saved.id), saved].sort((a, b) => a.order - b.order));
              }}
              onDeleteWork={async (id) => {
                if (!access.requireAccess('publish_portal', 'Activate a plan to delete portfolio works.')) return;
                const tok = await user.getIdToken();
                const res = await fetch(`/api/portfolio/works/${encodeURIComponent(id)}?handle=${encodeURIComponent(handle)}`, {
                  method: 'DELETE',
                  headers: { Authorization: `Bearer ${tok}` },
                });
                if (!res.ok) throw new Error('Failed to delete work item.');
                setWorks((prev) => prev.filter((w) => w.id !== id));
              }}
              onReorderWorks={async (next) => {
                setWorks(next);
                const tok = await user.getIdToken();
                await Promise.all(
                  next.map((w) =>
                    fetch('/api/portfolio/works', {
                      method: 'POST',
                      headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
                      body: JSON.stringify({ handle, work: w }),
                    }),
                  ),
                );
              }}
            />
          </div>

          <PortfolioSharePanel user={user} portfolioUrl={portfolioUrl} freelancerName={form.name} />
        </div>

        <div className={`xl:col-span-5 ${showMobilePreview ? '' : 'hidden xl:block'} xl:sticky xl:top-4 rounded-xl overflow-hidden border border-border-default max-h-[85vh] overflow-y-auto`}>
          <PublicPortfolioPage data={{ success: true, profile: { ...form, accentColor: accent }, works: works.filter((w) => w.status === 'published'), testimonials: [], acceptingRequests: true }} isPreview />
        </div>
      </div>
    </div>
  );
}
