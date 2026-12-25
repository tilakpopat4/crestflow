import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { User } from 'firebase/auth';
import { AlertTriangle, Globe, Lock, Save, X } from 'lucide-react';
import { Client, UserProfile, WorkItem } from '../../types';
import { PortfolioWorkItem, PublicPortfolioProfile } from '../../types/portfolio';
import { resolveAccessibleAccent } from '../../shared/portfolioContrast';
import {
  buildPortfolioUrl, computePortfolioCompleteness, normalizePortfolioUsername,
  sanitizePlainText, suggestPortfolioUsername, validatePortfolioUsername,
} from '../../shared/portfolioValidation';
import { isAllowedImageUrl, sanitizeExternalHttpsUrl } from '../../shared/portfolioEmbeds';
import { useAccess } from '../../hooks/useAccess';
import { useFirestore } from '../../hooks/useFirestore';
import { usePortfolioRequests } from '../../hooks/usePortfolioRequests';
import { SITE_URL } from '../../lib/siteConfig';
import {
  deleteOwnerWork,
  loadOwnerPortfolio,
  PortfolioProjectMismatchError,
  saveOwnerPortfolio,
  saveOwnerWork,
} from '../../lib/portfolioApi';
import { resolveUserAvatarUrl } from '../../shared/avatarUtils';
import { SAMPLE_WORK_ITEMS } from '../../data/sampleWorkspaceData';
import { PortfolioIdentityForm } from './PortfolioIdentityForm';
import { PortfolioWorksManager } from './PortfolioWorksManager';
import { PortfolioSetupWizard } from './PortfolioSetupWizard';
import { PortfolioDetailsSummary } from './PortfolioDetailsSummary';
import { PortfolioRequestsPanel } from './PortfolioRequestsPanel';
import { PortfolioSectionTabs, type PortfolioSubTab } from './PortfolioSectionTabs';
import { PortfolioEditorSkeleton } from '../skeletons';

export type { PortfolioSubTab };
type PortfolioViewMode = 'wizard' | 'summary' | 'edit';

interface PortfolioEditorPageProps {
  user: User;
  profile: UserProfile | null;
  initialSubTab?: PortfolioSubTab;
  onNavigateToClients?: () => void;
}

export default function PortfolioEditorPage({
  user, profile, initialSubTab = 'portfolio', onNavigateToClients,
}: PortfolioEditorPageProps) {
  const access = useAccess();
  const isPaidSubscriber = access.isPaidSubscriber;
  const isExploring = access.state === 'none';
  const [activeSubTab, setActiveSubTab] = useState<PortfolioSubTab>(initialSubTab);
  const suggestedHandle = useMemo(
    () => suggestPortfolioUsername({
      username: profile?.username, email: profile?.email || user.email,
      name: profile?.name || user.displayName, uid: user.uid,
    }),
    [profile?.username, profile?.email, profile?.name, user.email, user.displayName, user.uid],
  );
  const { data: fsWorkLogItems } = useFirestore<WorkItem>('workItems', isPaidSubscriber ? user.uid : undefined);
  const { data: fsClients } = useFirestore<Client>('clients', isPaidSubscriber ? user.uid : undefined);
  const workLogItems = isExploring ? SAMPLE_WORK_ITEMS : fsWorkLogItems;
  const boardClients = isExploring ? [] : fsClients;
  const requests = usePortfolioRequests({ userId: user.uid, enabled: isPaidSubscriber, onNavigateToClients });

  useEffect(() => { setActiveSubTab(initialSubTab); }, [initialSubTab]);

  const [form, setForm] = useState<PublicPortfolioProfile>(() => ({
    userId: user.uid, username: suggestedHandle, isPublished: false, searchIndexable: false,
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
  const [savedHandle, setSavedHandle] = useState('');
  const [wizardWorkHandle, setWizardWorkHandle] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState<PublicPortfolioProfile | null>(null);
  const [works, setWorks] = useState<PortfolioWorkItem[]>([]);
  const [skillsText, setSkillsText] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [viewMode, setViewMode] = useState<PortfolioViewMode>('wizard');
  const [loadingProfile, setLoadingProfile] = useState(!isExploring);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [projectConflict, setProjectConflict] = useState<string | null>(null);

  useEffect(() => {
    if (!isPaidSubscriber) { setLoadingProfile(false); return; }
    let active = true;
    setProjectConflict(null);
    loadOwnerPortfolio(user, suggestedHandle)
      .then((res) => {
        if (!active) return;
        if (res.projectMismatch) {
          setProjectConflict(
            `Firebase project mismatch: browser is using "${res.projectMismatch.clientProjectId}" while API is using "${res.projectMismatch.serverProjectId}". Sync Worker secrets before publishing.`,
          );
        }
        if (res.profile) {
          const latestPhoto =
            res.profile.photoURL || resolveUserAvatarUrl(profile?.photoURL, user.photoURL) || '';
          const rawHandle = res.handle || res.profile.username || suggestedHandle;
          const handleCheck = validatePortfolioUsername(rawHandle);
          const editableHandle = handleCheck.valid ? handleCheck.handle : (normalizePortfolioUsername(rawHandle) || suggestedHandle);
          const merged: PublicPortfolioProfile = { ...form, ...res.profile, photoURL: latestPhoto, username: editableHandle, userId: user.uid };
          setSavedHandle(rawHandle);
          setSavedSnapshot(merged);
          setForm(merged);
          setSkillsText((res.profile.skills || []).join(', '));
          setHighlightsText((res.profile.highlights || []).join('\n'));
          setHashtagsText(
            (res.profile.hashtags || [])
              .map((h) => h.replace(/^#*/, ''))
              .filter((h) => {
                const lower = h.toLowerCase();
                return Boolean(lower) && lower !== 'previouswork' && lower !== 'youarenext';
              })
              .join(', '),
          );
          if (handleCheck.valid) {
            setViewMode('summary');
          } else {
            setViewMode('edit');
            setMsg('Confirm a lowercase letters-and-numbers username below to activate your /portfolio/<username> link.');
          }
        } else {
          setForm((prev) => ({ ...prev, username: prev.username || suggestedHandle }));
          setViewMode('wizard');
        }
        setWorks(res.works);
      })
      .catch((err: any) => {
        if (!active) return;
        if (err instanceof PortfolioProjectMismatchError) {
          setProjectConflict(err.message);
        } else if (err?.message) {
          setMsg(err.message);
        }
      })
      .finally(() => { if (active) setLoadingProfile(false); });
    return () => { active = false; };
  }, [suggestedHandle, user, isPaidSubscriber]);

  useEffect(() => {
    const fallbackPhoto = resolveUserAvatarUrl(profile?.photoURL, user.photoURL) || '';
    if (!fallbackPhoto) return;
    setForm((prev) => (prev.photoURL ? prev : { ...prev, photoURL: fallbackPhoto }));
  }, [profile?.photoURL, user.photoURL]);

  const { accent } = resolveAccessibleAccent('#E1002D', 'studio_dark');
  const completeness = computePortfolioCompleteness({
    name: form.name, jobTitle: form.jobTitle, headline: form.headline, bio: form.bio,
    servicesCount: form.services.length,
    publishedWorksCount: works.filter((w) => w.status === 'published').length,
    photoURL: form.photoURL,
  });

  const activeWorkHandle = useMemo(() => {
    const savedCheck = validatePortfolioUsername(savedHandle);
    if (savedCheck.valid) return savedCheck.handle;
    const formCheck = validatePortfolioUsername(form.username);
    return formCheck.valid ? formCheck.handle : suggestedHandle;
  }, [savedHandle, form.username, suggestedHandle]);

  const saveProfileDoc = async (overrides?: Partial<PublicPortfolioProfile>): Promise<boolean> => {
    if (!access.requirePaidPlan('portfolio_premium')) return false;
    const uCheck = validatePortfolioUsername(overrides?.username ?? form.username);
    if (!uCheck.valid) { setMsg(uCheck.error || 'Invalid portfolio username.'); return false; }
    if (form.coverImageUrl && !isAllowedImageUrl(form.coverImageUrl)) {
      setMsg('Cover image must be an allowlisted HTTPS image host.');
      return false;
    }
    setSaving(true);
    setMsg('');
    try {
      const next: PublicPortfolioProfile = {
        ...form, ...overrides, userId: user.uid, username: uCheck.handle, accentColor: accent,
        name: sanitizePlainText(form.name, 120), jobTitle: sanitizePlainText(form.jobTitle, 120),
        headline: sanitizePlainText(form.headline, 80), bio: sanitizePlainText(form.bio, 2000),
        videoShowcaseTitle: sanitizePlainText(form.videoShowcaseTitle || '', 60),
        videoShowcaseSubtitle: sanitizePlainText(form.videoShowcaseSubtitle || '', 140),
        imageShowcaseTitle: sanitizePlainText(form.imageShowcaseTitle || '', 60),
        imageShowcaseSubtitle: sanitizePlainText(form.imageShowcaseSubtitle || '', 140),
        aboutText: sanitizePlainText(form.aboutText, 5000), location: sanitizePlainText(form.location, 100),
        responseTimeText: sanitizePlainText(form.responseTimeText, 80) || 'within 24 hours',
        skills: skillsText.split(',').map((s) => sanitizePlainText(s, 40)).filter(Boolean).slice(0, 20),
        highlights: highlightsText.split('\n').map((s) => sanitizePlainText(s, 100)).filter(Boolean).slice(0, 8),
        hashtags: hashtagsText
          .split(',')
          .map((s) => sanitizePlainText(s, 36).replace(/^#*/, ''))
          .filter((s) => {
            const lower = s.toLowerCase();
            return Boolean(lower) && lower !== 'previouswork' && lower !== 'youarenext';
          })
          .map((s) => `#${s}`)
          .slice(0, 10),
        socialLinks: {
          instagram: sanitizeExternalHttpsUrl(form.socialLinks.instagram || '') || '',
          youtube: sanitizeExternalHttpsUrl(form.socialLinks.youtube || '') || '',
          linkedin: sanitizeExternalHttpsUrl(form.socialLinks.linkedin || '') || '',
          x: sanitizeExternalHttpsUrl(form.socialLinks.x || '') || '',
          website: sanitizeExternalHttpsUrl(form.socialLinks.website || '') || '',
        },
        updatedAt: Date.now(),
      };
      const saved = await saveOwnerPortfolio(user, uCheck.handle, next, savedHandle || wizardWorkHandle || undefined);
      setSavedHandle(saved.username);
      setWizardWorkHandle('');
      setSavedSnapshot(saved);
      setForm(saved);
      setProjectConflict(null);
      setMsg(`Portfolio saved at /portfolio/${saved.username}.`);
      setViewMode('summary');
      return true;
    } catch (err: any) {
      if (err instanceof PortfolioProjectMismatchError) setProjectConflict(err.message);
      setMsg(err?.message || 'Save failed.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWork = async (item: PortfolioWorkItem) => {
    if (!access.requirePaidPlan('portfolio_premium')) return;
    const saved = await saveOwnerWork(user, activeWorkHandle, item);
    if (!savedHandle) setWizardWorkHandle(activeWorkHandle);
    setWorks((prev) => [...prev.filter((w) => w.id !== saved.id), saved].sort((a, b) => a.order - b.order));
  };

  const handleDeleteWork = async (id: string) => {
    if (!access.requirePaidPlan('portfolio_premium')) return;
    await deleteOwnerWork(user, activeWorkHandle, id);
    setWorks((prev) => prev.filter((w) => w.id !== id));
  };

  const handleReorderWorks = async (next: PortfolioWorkItem[]) => {
    if (!access.requirePaidPlan('portfolio_premium')) return;
    setWorks(next);
    await Promise.all(next.map((w) => saveOwnerWork(user, activeWorkHandle, w)));
  };

  if (!isPaidSubscriber) return null;

  const savedCheck = validatePortfolioUsername(savedHandle);
  const validSavedHandle = savedCheck.valid ? savedCheck.handle : '';
  const prefersReducedMotion = useReducedMotion();
  const slideOffset = prefersReducedMotion ? 0 : activeSubTab === 'requests' ? 12 : -12;
  const portfolioUrl = validSavedHandle ? buildPortfolioUrl(validSavedHandle, SITE_URL) : '';
  const previewUrl =
    validSavedHandle && typeof window !== 'undefined' && window.location.origin !== SITE_URL
      ? buildPortfolioUrl(validSavedHandle, window.location.origin)
      : undefined;
  const inputCls = 'w-full px-3 py-2 bg-input-bg border border-input-border focus:border-input-border-focus rounded-lg text-sm text-input-fg placeholder:text-input-placeholder';

  return (
    <div className="p-4 md:p-8 pt-1 md:pt-2 pb-24 max-w-[1440px] mx-auto space-y-6 text-text-primary">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Portfolio</h1>
          <p className="text-sm text-text-secondary">
            {activeSubTab === 'requests'
              ? 'Incoming client inquiries submitted through your portfolio'
              : validSavedHandle
              ? `Portfolio link: /portfolio/${validSavedHandle}`
              : 'Build your portfolio step by step to publish your /portfolio/<username> link'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PortfolioSectionTabs activeSubTab={activeSubTab} pendingCount={requests.pendingCount} onChange={setActiveSubTab} />

          {activeSubTab === 'portfolio' && viewMode === 'summary' && (
            <button type="button" onClick={() => void saveProfileDoc({ isPublished: !form.isPublished })} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer">
              {form.isPublished ? <Globe size={14} className="text-text-primary" /> : <Lock size={14} className="text-text-primary" />}
              {form.isPublished ? 'Published (Unpublish)' : 'Unpublished (Publish)'}
            </button>
          )}

          {activeSubTab === 'portfolio' && viewMode === 'edit' && (
            <>
              <button type="button" onClick={() => { if (savedSnapshot) setForm(savedSnapshot); setMsg(''); setViewMode('summary'); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer"><X size={14} /> Cancel</button>
              <button type="button" onClick={() => void saveProfileDoc()} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-btn-critical-bg text-btn-critical-fg border-0 cursor-pointer"><Save size={14} /> {saving ? 'Saving...' : 'Save Changes'}</button>
            </>
          )}
        </div>
      </div>

      {activeSubTab === 'portfolio' && projectConflict && (
        <div role="alert" className="p-3.5 rounded-lg bg-bg-surface border border-[#F0607A] flex items-start gap-2.5 text-xs text-[#F0607A]">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>{projectConflict}</span>
        </div>
      )}

      {activeSubTab === 'portfolio' && msg && <p className="text-xs font-medium text-text-primary">{msg}</p>}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={activeSubTab} initial={{ opacity: 0, x: slideOffset }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -slideOffset }} transition={prefersReducedMotion ? { duration: 0.1 } : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }}>
          {activeSubTab === 'requests' ? (
            <PortfolioRequestsPanel serviceRequests={requests.serviceRequests} loading={requests.loading} onAccept={requests.handleAcceptRequest} onDecline={requests.handleDeclineRequest} onRestore={requests.handleRestoreRequest} onNavigateToClients={onNavigateToClients} />
          ) : loadingProfile ? (
            <PortfolioEditorSkeleton />
          ) : viewMode === 'wizard' ? (
            <PortfolioSetupWizard user={user} form={form} setForm={setForm} skillsText={skillsText} setSkillsText={setSkillsText} highlightsText={highlightsText} setHighlightsText={setHighlightsText} works={works} workLogItems={workLogItems} onSaveWork={handleSaveWork} onDeleteWork={handleDeleteWork} onReorderWorks={handleReorderWorks} onFinish={async () => { await saveProfileDoc(); }} saving={saving} inputCls={inputCls} />
          ) : viewMode === 'summary' ? (
            <PortfolioDetailsSummary user={user} form={form} works={works} portfolioUrl={portfolioUrl} previewUrl={previewUrl} completenessScore={completeness.score} onEdit={() => setViewMode('edit')} />
          ) : (
            <div className="space-y-5">
              <PortfolioIdentityForm form={form} setForm={setForm} savedHandle={validSavedHandle} skillsText={skillsText} setSkillsText={setSkillsText} highlightsText={highlightsText} setHighlightsText={setHighlightsText} hashtagsText={hashtagsText} setHashtagsText={setHashtagsText} boardClients={boardClients} defaultContactEmail={profile?.email || user.email || ''} inputCls={inputCls} />
              <div className="p-5 rounded-xl bg-bg-surface border border-border-default">
                <PortfolioWorksManager user={user} services={form.services} works={works} workLogItems={workLogItems} onSaveWork={handleSaveWork} onDeleteWork={handleDeleteWork} onReorderWorks={handleReorderWorks} />
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
