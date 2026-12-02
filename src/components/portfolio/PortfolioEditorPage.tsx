import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Globe, Lock, Save, X } from 'lucide-react';
import { UserProfile, WorkItem } from '../../types';
import { PortfolioWorkItem, PublicPortfolioProfile } from '../../types/portfolio';
import { resolveAccessibleAccent } from '../../shared/portfolioContrast';
import { computePortfolioCompleteness, sanitizePlainText, validatePortfolioUsername } from '../../shared/portfolioValidation';
import { isAllowedImageUrl, sanitizeExternalHttpsUrl } from '../../shared/portfolioEmbeds';
import { useAccess } from '../../hooks/useAccess';
import { useFirestore } from '../../hooks/useFirestore';
import { getUserHandle } from '../../lib/userHandle';
import { SITE_URL } from '../../lib/siteConfig';
import { SAMPLE_WORK_ITEMS } from '../../data/sampleWorkspaceData';
import { PortfolioIdentityForm } from './PortfolioIdentityForm';
import { PortfolioWorksManager } from './PortfolioWorksManager';
import { PortfolioSetupWizard } from './PortfolioSetupWizard';
import { PortfolioDetailsSummary } from './PortfolioDetailsSummary';

interface PortfolioEditorPageProps {
  user: User;
  profile: UserProfile | null;
}

type PortfolioViewMode = 'wizard' | 'summary' | 'edit';

export default function PortfolioEditorPage({ user, profile }: PortfolioEditorPageProps) {
  const access = useAccess();
  const isExploring = access.state === 'none';
  const handle = useMemo(() => getUserHandle(profile, user), [profile, user]);
  const { data: fsWorkLogItems } = useFirestore<WorkItem>('workItems', !isExploring ? user.uid : undefined);
  const workLogItems = isExploring ? SAMPLE_WORK_ITEMS : fsWorkLogItems;

  const [form, setForm] = useState<PublicPortfolioProfile>(() => ({
    userId: user.uid, username: handle, isPublished: false, searchIndexable: false,
    themePreset: 'studio_dark', accentColor: '#E1002D',
    name: profile?.name || user.displayName || 'Freelancer',
    jobTitle: profile?.professionalTitle || 'Freelancer',
    headline: '', bio: profile?.workExperienceBio || '', aboutText: '',
    availability: 'open', responseTimeText: 'within 24 hours', location: '',
    freelanceStartDate: profile?.freelanceStartDate || '', coverImageUrl: '',
    photoURL: profile?.photoURL || user.photoURL || '', ctaLabel: 'Work with me',
    showContactButton: false, services: [], skills: [], highlights: [],
    socialLinks: {}, sectionOrder: ['works', 'testimonials'],
    showWorks: true, showTestimonials: true, updatedAt: Date.now(),
  }));
  const [works, setWorks] = useState<PortfolioWorkItem[]>([]);
  const [skillsText, setSkillsText] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [viewMode, setViewMode] = useState<PortfolioViewMode>('wizard');
  const [loadingProfile, setLoadingProfile] = useState(!isExploring);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!handle || isExploring) {
      setLoadingProfile(false);
      return;
    }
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
          setViewMode('summary');
        } else {
          setViewMode('wizard');
        }
        if (Array.isArray(j.works)) setWorks(j.works);
      })
      .catch(() => { })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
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

  const saveProfileDoc = async (overrides?: Partial<PublicPortfolioProfile>): Promise<boolean> => {
    if (!access.requireAccess('publish_portal', 'Upgrade or start a trial to save your public portfolio.')) return false;
    const uCheck = validatePortfolioUsername(handle);
    if (!uCheck.valid) {
      setMsg(uCheck.error || 'Invalid username.');
      return false;
    }
    if (form.coverImageUrl && !isAllowedImageUrl(form.coverImageUrl)) {
      setMsg('Cover image must be an allowlisted HTTPS image host.');
      return false;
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
      setViewMode('summary');
      return true;
    } catch (err: any) {
      setMsg(err?.message || 'Save failed.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWork = async (item: PortfolioWorkItem) => {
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
  };

  const handleDeleteWork = async (id: string) => {
    if (!access.requireAccess('publish_portal', 'Activate a plan to delete portfolio works.')) return;
    const tok = await user.getIdToken();
    const res = await fetch(`/api/portfolio/works/${encodeURIComponent(id)}?handle=${encodeURIComponent(handle)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tok}` },
    });
    if (!res.ok) throw new Error('Failed to delete work item.');
    setWorks((prev) => prev.filter((w) => w.id !== id));
  };

  const handleReorderWorks = async (next: PortfolioWorkItem[]) => {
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
  };

  const portfolioUrl = form.portfolioId ? `${SITE_URL}/portfolio/${form.portfolioId}` : '';
  const inputCls = 'w-full px-3 py-2 bg-input-bg border border-input-border focus:border-input-border-focus rounded-lg text-sm text-input-fg placeholder:text-input-placeholder';

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 text-text-primary">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Portfolio</h1>
          <p className="text-sm text-text-secondary">
            {form.portfolioId ? `Private share link: /portfolio/${form.portfolioId}` : 'Build your portfolio step by step to generate a private share link'}
          </p>
        </div>

        {viewMode === 'summary' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void saveProfileDoc({ isPublished: !form.isPublished })}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer"
            >
              {form.isPublished ? <Globe size={14} className="text-text-primary" /> : <Lock size={14} className="text-text-primary" />}
              {form.isPublished ? 'Published (Unpublish)' : 'Unpublished (Publish)'}
            </button>
          </div>
        )}

        {viewMode === 'edit' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('summary')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer"
            >
              <X size={14} /> Cancel
            </button>
            <button
              type="button"
              onClick={() => void saveProfileDoc()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-btn-critical-bg text-btn-critical-fg border-0 cursor-pointer"
            >
              <Save size={14} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}
      </div>

      {msg && <p className="text-xs font-medium text-text-primary">{msg}</p>}

      {loadingProfile ? (
        <div className="p-8 rounded-xl bg-bg-surface border border-border-default text-center text-sm text-text-secondary">
          Loading portfolio...
        </div>
      ) : viewMode === 'wizard' ? (
        <PortfolioSetupWizard
          user={user}
          form={form}
          setForm={setForm}
          skillsText={skillsText}
          setSkillsText={setSkillsText}
          highlightsText={highlightsText}
          setHighlightsText={setHighlightsText}
          defaultContactEmail={profile?.email || user.email || ''}
          works={works}
          workLogItems={workLogItems}
          onSaveWork={handleSaveWork}
          onDeleteWork={handleDeleteWork}
          onReorderWorks={handleReorderWorks}
          onFinish={async () => { await saveProfileDoc(); }}
          saving={saving}
          inputCls={inputCls}
        />
      ) : viewMode === 'summary' ? (
        <PortfolioDetailsSummary
          user={user}
          form={form}
          works={works}
          portfolioUrl={portfolioUrl}
          completenessScore={completeness.score}
          onEdit={() => setViewMode('edit')}
        />
      ) : (
        <div className="space-y-5">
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
              onSaveWork={handleSaveWork}
              onDeleteWork={handleDeleteWork}
              onReorderWorks={handleReorderWorks}
            />
          </div>
        </div>
      )}
    </div>
  );
}
