import React, { useState, useEffect, useRef } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { UserProfile } from '../types';
import { SubscriptionState } from '../hooks/useSubscription';
import { useAccess } from '../hooks/useAccess';
import ProfileNavSidebar, { SettingsSectionId } from './profile/ProfileNavSidebar';
import ProfilePublicSection from './profile/ProfilePublicSection';
import ProfileInvoicingSection from './profile/ProfileInvoicingSection';
import { ProfileGstSection } from './profile/ProfileGstSection';
import ProfilePreferencesCard from './profile/ProfilePreferencesCard';
import ProfileSubscriptionSection from './profile/ProfileSubscriptionSection';
import ProfileDangerSection from './profile/ProfileDangerSection';
import { getUserHandle, cleanUsername, isValidUsername } from '../lib/userHandle';
import { isValidUpiId } from '../lib/upiQr';
import { ProfileSkeleton } from './skeletons';
import { useAiSummarizerConfig } from '../lib/aiConfig';
import { syncPortfolioAvatar } from '../lib/portfolioApi';
import { loadLocalAvatar, saveLocalAvatar } from '../lib/localAvatarStore';
import AccessStatusBadgeButton from './header/AccessStatusBadgeButton';
import { useToast } from '../context/ToastContext';
import {
  ProfileFormSnapshot,
  buildProfileSectionPayload,
  formatProfileSaveError,
  toProfileSnapshot,
} from '../lib/profilePayload';

interface ProfilePageProps {
  user: FirebaseUser;
  profile: UserProfile | null;
  onSave: (updatedProfile: UserProfile) => Promise<void>;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
  onNavigateToPricing?: () => void;
  onNavigateToPortfolio?: () => void;
}

const EMPTY_SNAPSHOT: ProfileFormSnapshot = {
  name: '', username: '', phone: '', upiId: '',
  professionalTitle: 'Freelancer', servicesDescription: 'Freelance Services',
  geminiApiKey: '', freelanceStartDate: '', workExperienceBio: '', photoURL: '',
};

/**
 * Account & Creator Settings Page with responsive sidebar navigation and per-section save flows.
 */
export default function ProfilePage({
  user, profile, onSave, subscriptionState, onOpenSubscriptionModal, onNavigateToPricing, onNavigateToPortfolio,
}: ProfilePageProps) {
  const { isEnabled: isAiEnabled } = useAiSummarizerConfig();
  const access = useAccess();
  const { showToast } = useToast();

  const [form, setForm] = useState<ProfileFormSnapshot>(EMPTY_SNAPSHOT);
  const [savedSnapshot, setSavedSnapshot] = useState<ProfileFormSnapshot>(EMPTY_SNAPSHOT);
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('profile');
  const [isSaving, setIsSaving] = useState(false); const [isPhotoSaving, setIsPhotoSaving] = useState(false);
  const [savedSection, setSavedSection] = useState<SettingsSectionId | null>(null);
  const [error, setError] = useState(''); const [upiError, setUpiError] = useState('');

  const isInitializedRef = useRef(false);
  const hasLoadedInitialKeyRef = useRef(false);
  const setField = <K extends keyof ProfileFormSnapshot>(key: K, val: ProfileFormSnapshot[K]) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  useEffect(() => {
    if (!isInitializedRef.current) {
      if (profile) {
        const initial = toProfileSnapshot(profile, user.displayName, getUserHandle(profile, user));
        setForm(initial); setSavedSnapshot(initial);
        isInitializedRef.current = true;
        if (profile.geminiApiKey) hasLoadedInitialKeyRef.current = true;
      } else if (user) {
        const defaults = { name: user.displayName || '', username: getUserHandle(null, user) };
        setForm((prev) => ({ ...prev, ...defaults }));
        setSavedSnapshot((prev) => ({ ...prev, ...defaults }));
      }
      return;
    }
    if (!profile) return;
    const incoming = toProfileSnapshot(profile, user.displayName, getUserHandle(profile, user));
    const keys = Object.keys(incoming) as (keyof ProfileFormSnapshot)[];
    const nextForm = { ...form }; const nextSnap = { ...savedSnapshot };
    let changed = false;
    for (const k of keys) {
      const canSyncKey = k === 'geminiApiKey'
        ? !hasLoadedInitialKeyRef.current || form[k] === savedSnapshot[k]
        : form[k] === savedSnapshot[k];
      if (canSyncKey && incoming[k] !== savedSnapshot[k]) {
        nextForm[k] = incoming[k]; nextSnap[k] = incoming[k]; changed = true;
        if (k === 'geminiApiKey' && incoming[k]) hasLoadedInitialKeyRef.current = true;
      }
    }
    if (changed) { setForm(nextForm); setSavedSnapshot(nextSnap); }
  }, [profile, user]);

  const isProfileDirty = form.name !== savedSnapshot.name || form.username !== savedSnapshot.username || form.professionalTitle !== savedSnapshot.professionalTitle || form.freelanceStartDate !== savedSnapshot.freelanceStartDate || form.workExperienceBio !== savedSnapshot.workExperienceBio || form.photoURL !== savedSnapshot.photoURL;
  const isInvoicingDirty = form.upiId !== savedSnapshot.upiId || form.phone !== savedSnapshot.phone || form.servicesDescription !== savedSnapshot.servicesDescription;
  const isAiDirty = form.geminiApiKey !== savedSnapshot.geminiApiKey;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#invoicing') {
      setActiveSection('invoicing');
      window.setTimeout(() => {
        document.getElementById('section-invoicing')?.scrollIntoView({ behavior: 'smooth' });
        document.getElementById('invoicing-upi')?.focus();
      }, 150);
    }
    void document.fonts?.ready;
  }, []);

  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    void loadLocalAvatar(user.uid).then((localPhoto) => {
      if (active && localPhoto) {
        setForm((prev) => ({ ...prev, photoURL: localPhoto }));
        setSavedSnapshot((prev) => ({ ...prev, photoURL: localPhoto }));
      }
    });
    return () => { active = false; };
  }, [user?.uid]);

  const handleDiscardProfile = () => {
    setForm((p) => ({ ...p, name: savedSnapshot.name, username: savedSnapshot.username, professionalTitle: savedSnapshot.professionalTitle, freelanceStartDate: savedSnapshot.freelanceStartDate, workExperienceBio: savedSnapshot.workExperienceBio, photoURL: savedSnapshot.photoURL }));
    if (error) setError('');
  };
  const handleDiscardInvoicing = () => {
    setForm((p) => ({ ...p, upiId: savedSnapshot.upiId, phone: savedSnapshot.phone, servicesDescription: savedSnapshot.servicesDescription }));
    setUpiError(''); if (error) setError('');
  };
  const handleDiscardAi = () => { setField('geminiApiKey', savedSnapshot.geminiApiKey); if (error) setError(''); };

  const handleSaveSection = async (section: SettingsSectionId) => {
    const trimmedUpi = form.upiId.trim();
    const cleanHandle = cleanUsername(form.username) || getUserHandle(profile, user);

    if (section === 'profile') {
      const handleChanged = cleanUsername(form.username) !== cleanUsername(savedSnapshot.username);
      if (handleChanged && !access.canWrite) {
        setField('username', savedSnapshot.username);
        access.requireAccess('publish_portal', 'Activate a plan to update your public handle.');
        return;
      }
      if (handleChanged && !isValidUsername(cleanHandle)) {
        setError('Handle must be 3–30 letters, numbers, hyphens, or underscores (no reserved words).');
        return;
      }
    }

    if (section === 'invoicing') {
      if (!trimmedUpi || !isValidUpiId(trimmedUpi)) {
        setUpiError('UPI ID is required to generate invoices (e.g. yourname@okicici).');
        setActiveSection('invoicing');
        document.getElementById('section-invoicing')?.scrollIntoView({ behavior: 'smooth' });
        document.getElementById('invoicing-upi')?.focus();
        return;
      }
    }

    setUpiError(''); setError(''); setIsSaving(true); setSavedSection(null);
    try {
      const { snapshot, payload } = buildProfileSectionPayload(section, form, savedSnapshot, user.uid, user.displayName, user.photoURL, cleanHandle);
      await onSave(payload);
      if (section === 'profile') void syncPortfolioAvatar(user, cleanHandle, payload.photoURL || '');
      setSavedSnapshot(snapshot); setSavedSection(section);
      showToast(section === 'invoicing' ? `Payout details saved (${trimmedUpi}).` : section === 'ai' ? 'AI preferences saved.' : 'Profile changes saved.', 'success');
      setTimeout(() => setSavedSection(null), 3000);
    } catch (err: any) {
      console.error('Failed to save profile settings:', err);
      const friendlyMsg = formatProfileSaveError(err);
      setError(friendlyMsg); showToast(friendlyMsg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAutoSaveStartDate = async (newDate: string) => {
    const trimmed = newDate.trim();
    if (trimmed === savedSnapshot.freelanceStartDate) return;
    const prevDate = savedSnapshot.freelanceStartDate;
    setField('freelanceStartDate', trimmed);
    try {
      const cleanHandle = cleanUsername(form.username) || getUserHandle(profile, user);
      const { payload } = buildProfileSectionPayload('profile', form, savedSnapshot, user.uid, user.displayName, user.photoURL, cleanHandle, { freelanceStartDate: trimmed });
      await onSave(payload);
      setSavedSnapshot((prev) => ({ ...prev, freelanceStartDate: trimmed }));
      setSavedSection('profile'); setTimeout(() => setSavedSection(null), 3000);
    } catch (err: any) {
      setField('freelanceStartDate', prevDate);
      const friendlyMsg = formatProfileSaveError(err);
      setError(friendlyMsg); showToast(friendlyMsg, 'error');
    }
  };

  const handleAutoSavePhoto = async (nextPhotoInput: string) => {
    const cleanInput = nextPhotoInput.trim();
    const resolvedPhoto = cleanInput || user.photoURL || '';
    const previousPhoto = form.photoURL;
    setField('photoURL', resolvedPhoto); setIsPhotoSaving(true); setError('');
    try {
      await saveLocalAvatar(user.uid, cleanInput);
      const cleanHandle = cleanUsername(form.username) || getUserHandle(profile, user);
      const { payload } = buildProfileSectionPayload('profile', form, savedSnapshot, user.uid, user.displayName, user.photoURL, cleanHandle, { photoURL: resolvedPhoto });
      await onSave(payload);
      await syncPortfolioAvatar(user, cleanHandle, resolvedPhoto);
      setSavedSnapshot((prev) => ({ ...prev, photoURL: resolvedPhoto }));
      setSavedSection('profile'); showToast('Profile photo updated.', 'success');
      setTimeout(() => setSavedSection(null), 3000);
    } catch (err: any) {
      setField('photoURL', previousPhoto);
      const friendlyMsg = formatProfileSaveError(err);
      setError(friendlyMsg); showToast(friendlyMsg, 'error');
    } finally {
      setIsPhotoSaving(false);
    }
  };

  const handleSelectNav = (id: SettingsSectionId) => {
    setActiveSection(id);
    document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: 'smooth' });
  };

  if (!user?.uid) return null;
  if (!profile && !user.displayName) return <ProfileSkeleton />;

  return (
    <div className="p-4 md:p-8 pt-1 md:pt-2 pb-24 max-w-[1440px] mx-auto space-y-6 w-full min-w-0 flex-1">
      <div className="pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">Settings</h1>
          <p className="mt-1 text-xs sm:text-sm text-text-secondary">
            Profile, payouts, and plan.
          </p>
        </div>
        <AccessStatusBadgeButton onOpenSubscriptionModal={onNavigateToPricing || onOpenSubscriptionModal} />
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-bg-surface-raised border border-input-border-error text-xs text-accent-critical">
          {error}
        </div>
      )}

      {/* Main Grid: Navigation Sidebar on Left, Form Sections on Right */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        <ProfileNavSidebar
          activeSection={activeSection}
          onSelectSection={handleSelectNav}
          hasSubscription={Boolean(subscriptionState?.isSubscriptionFeatureEnabled)}
        />

        <div className="min-w-0 space-y-8">
          <ProfilePublicSection
            user={user} name={form.name} setName={(v) => setField('name', v)}
            username={form.username} setUsername={(v) => setField('username', v)}
            professionalTitle={form.professionalTitle} setProfessionalTitle={(v) => setField('professionalTitle', v)}
            bio={form.workExperienceBio} setBio={(v) => setField('workExperienceBio', v)}
            freelanceStartDate={form.freelanceStartDate} setFreelanceStartDate={(v) => setField('freelanceStartDate', v)}
            onAutoSaveDate={handleAutoSaveStartDate} photoURL={form.photoURL} onPhotoChange={handleAutoSavePhoto}
            isPhotoSaving={isPhotoSaving} canEditUsername={access.canWrite} isSaving={isSaving}
            isSaved={savedSection === 'profile'} isDirty={isProfileDirty}
            onSave={() => handleSaveSection('profile')} onDiscard={handleDiscardProfile}
            onNavigateToPortfolio={onNavigateToPortfolio} onNavigateToPricing={onNavigateToPricing}
          />
          <ProfileInvoicingSection
            userId={user.uid} handle={cleanUsername(form.username) || getUserHandle(profile, user)}
            upiId={form.upiId} setUpiId={(v) => setField('upiId', v)} upiError={upiError}
            phone={form.phone} setPhone={(v) => setField('phone', v)}
            servicesDescription={form.servicesDescription} setServicesDescription={(v) => setField('servicesDescription', v)}
            isSaving={isSaving} isSaved={savedSection === 'invoicing'} isDirty={isInvoicingDirty}
            onSave={() => handleSaveSection('invoicing')} onDiscard={handleDiscardInvoicing}
          />
          <ProfileGstSection user={user} privateSettings={profile} />
          {isAiEnabled && (
            <ProfilePreferencesCard
              geminiApiKey={form.geminiApiKey} setGeminiApiKey={(v) => setField('geminiApiKey', v)}
              isSaving={isSaving} isSaved={savedSection === 'ai'} isDirty={isAiDirty}
              onSave={() => handleSaveSection('ai')} onDiscard={handleDiscardAi}
            />
          )}
          {subscriptionState && (
            <ProfileSubscriptionSection
              userId={user.uid}
              subscriptionState={subscriptionState}
              onOpenSubscriptionModal={onOpenSubscriptionModal}
              onNavigateToPricing={onNavigateToPricing}
            />
          )}
          <ProfileDangerSection user={user} />
        </div>
      </div>
    </div>
  );
}
