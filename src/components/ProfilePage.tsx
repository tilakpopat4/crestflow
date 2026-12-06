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
import { getUserHandle, cleanUsername } from '../lib/userHandle';
import { isValidUpiId } from '../lib/upiQr';
import { ProfileSkeleton } from './skeletons';
import { useAiSummarizerConfig } from '../lib/aiConfig';
import { syncPortfolioAvatar } from '../lib/portfolioApi';
import AccessStatusBadgeButton from './header/AccessStatusBadgeButton';

interface ProfilePageProps {
  user: FirebaseUser;
  profile: UserProfile | null;
  onSave: (updatedProfile: UserProfile) => Promise<void>;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
  onNavigateToPricing?: () => void;
  onNavigateToPortfolio?: () => void;
}

/**
 * Account & Creator Settings Page with responsive sidebar navigation and per-section save flows.
 */
export default function ProfilePage({
  user, profile, onSave, subscriptionState, onOpenSubscriptionModal, onNavigateToPricing, onNavigateToPortfolio,
}: ProfilePageProps) {
  const { isEnabled: isAiEnabled } = useAiSummarizerConfig();
  const access = useAccess();

  const [name, setName] = useState(''); const [username, setUsername] = useState('');
  const [phone, setPhone] = useState(''); const [upiId, setUpiId] = useState('');
  const [professionalTitle, setProfessionalTitle] = useState('Freelancer');
  const [servicesDescription, setServicesDescription] = useState('Freelance Services');
  const [geminiApiKey, setGeminiApiKey] = useState(''); const [freelanceStartDate, setFreelanceStartDate] = useState('');
  const [workExperienceBio, setWorkExperienceBio] = useState(''); const [photoURL, setPhotoURL] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState({
    name: '', username: '', phone: '', upiId: '',
    professionalTitle: 'Freelancer', servicesDescription: 'Freelance Services',
    geminiApiKey: '', freelanceStartDate: '', workExperienceBio: '', photoURL: '',
  });
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('profile');
  const [isSaving, setIsSaving] = useState(false); const [isPhotoSaving, setIsPhotoSaving] = useState(false);
  const [savedSection, setSavedSection] = useState<SettingsSectionId | null>(null);
  const [error, setError] = useState('');
  const [upiError, setUpiError] = useState('');

  const isInitializedRef = useRef(false);
  const hasLoadedInitialKeyRef = useRef(false);

  useEffect(() => {
    if (!isInitializedRef.current) {
      if (profile) {
        const initial = {
          name: profile.name || user.displayName || '',
          username: profile.username || getUserHandle(profile, user),
          phone: profile.phone || '',
          upiId: profile.upiId || '',
          professionalTitle: profile.professionalTitle || 'Freelancer',
          servicesDescription: profile.servicesDescription || 'Freelance Services',
          geminiApiKey: profile.geminiApiKey || '',
          freelanceStartDate: profile.freelanceStartDate || '',
          workExperienceBio: profile.workExperienceBio || '',
          photoURL: profile.photoURL || '',
        };
        setName(initial.name); setUsername(initial.username); setPhone(initial.phone); setUpiId(initial.upiId);
        setProfessionalTitle(initial.professionalTitle); setServicesDescription(initial.servicesDescription);
        setGeminiApiKey(initial.geminiApiKey); setFreelanceStartDate(initial.freelanceStartDate);
        setWorkExperienceBio(initial.workExperienceBio); setPhotoURL(initial.photoURL); setSavedSnapshot(initial);
        isInitializedRef.current = true;
        if (profile.geminiApiKey) hasLoadedInitialKeyRef.current = true;
      } else if (user) {
        const defaultName = user.displayName || '';
        const defaultHandle = getUserHandle(null, user);
        setName(defaultName); setUsername(defaultHandle);
        setSavedSnapshot((prev) => ({ ...prev, name: defaultName, username: defaultHandle }));
      }
    } else {
      if (profile?.freelanceStartDate !== undefined && freelanceStartDate === savedSnapshot.freelanceStartDate && profile.freelanceStartDate !== savedSnapshot.freelanceStartDate) {
        setFreelanceStartDate(profile.freelanceStartDate || '');
        setSavedSnapshot((prev) => ({ ...prev, freelanceStartDate: profile.freelanceStartDate || '' }));
      }
      if (!hasLoadedInitialKeyRef.current && profile?.geminiApiKey) {
        setGeminiApiKey(profile.geminiApiKey);
        setSavedSnapshot((prev) => ({ ...prev, geminiApiKey: profile.geminiApiKey! }));
        hasLoadedInitialKeyRef.current = true;
      }
    }
  }, [profile, user]);

  // Dirty state checks per section
  const isProfileDirty = name !== savedSnapshot.name || username !== savedSnapshot.username || professionalTitle !== savedSnapshot.professionalTitle || freelanceStartDate !== savedSnapshot.freelanceStartDate || workExperienceBio !== savedSnapshot.workExperienceBio || photoURL !== savedSnapshot.photoURL;
  const isInvoicingDirty = upiId !== savedSnapshot.upiId || phone !== savedSnapshot.phone || servicesDescription !== savedSnapshot.servicesDescription;
  const isAiDirty = geminiApiKey !== savedSnapshot.geminiApiKey;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash === '#invoicing') {
      setActiveSection('invoicing');
      window.setTimeout(() => {
        document.getElementById('section-invoicing')?.scrollIntoView({ behavior: 'smooth' });
        document.getElementById('invoicing-upi')?.focus();
      }, 150);
    }
  }, []);

  const handleDiscardProfile = () => {
    setName(savedSnapshot.name); setUsername(savedSnapshot.username); setProfessionalTitle(savedSnapshot.professionalTitle);
    setFreelanceStartDate(savedSnapshot.freelanceStartDate); setWorkExperienceBio(savedSnapshot.workExperienceBio); setPhotoURL(savedSnapshot.photoURL);
    if (error) setError('');
  };
  const handleDiscardInvoicing = () => { setUpiId(savedSnapshot.upiId); setPhone(savedSnapshot.phone); setServicesDescription(savedSnapshot.servicesDescription); setUpiError(''); if (error) setError(''); };
  const handleDiscardAi = () => { setGeminiApiKey(savedSnapshot.geminiApiKey); if (error) setError(''); };

  const buildProfilePayload = (overrides: Record<string, string> = {}) => {
    const cleanHandle = cleanUsername(username) || getUserHandle(profile, user);
    const snapshot = {
      name: name.trim() || user.displayName || 'Creator', username: cleanHandle, phone: phone.trim(), upiId: upiId.trim(),
      professionalTitle: professionalTitle.trim() || 'Freelancer', servicesDescription: servicesDescription.trim() || 'Freelance Services',
      geminiApiKey: geminiApiKey.trim(), freelanceStartDate: freelanceStartDate.trim(),
      workExperienceBio: workExperienceBio.trim(), photoURL: photoURL.trim(), ...overrides,
    };
    const payload: Record<string, any> = {
      ...(profile || {}), ...snapshot, id: user.uid, isPublicProfile: true,
      createdAt: profile?.createdAt || Date.now(), photoURL: snapshot.photoURL || user.photoURL || '',
    };
    for (const k of ['geminiApiKey', 'freelanceStartDate', 'workExperienceBio']) {
      if (!payload[k]) delete payload[k];
    }
    return { cleanHandle, snapshot, payload: payload as UserProfile };
  };

  // Save handler
  const handleSaveSection = async (section: SettingsSectionId) => {
    const trimmedUpi = upiId.trim();

    if (section === 'profile' && !access.canWrite && cleanUsername(username) !== cleanUsername(savedSnapshot.username)) {
      setUsername(savedSnapshot.username);
      access.requireAccess('publish_portal', 'Activate a plan to update your public handle.');
      return;
    }

    if (section === 'invoicing') {
      if (!trimmedUpi || !isValidUpiId(trimmedUpi)) {
        setUpiError('UPI ID is required to generate invoices (e.g. yourname@okicici).');
        setActiveSection('invoicing');
        document.getElementById('section-invoicing')?.scrollIntoView({ behavior: 'smooth' });
        document.getElementById('invoicing-upi')?.focus();
        return;
      }
      if (trimmedUpi !== savedSnapshot.upiId) {
        if (!window.confirm(`Payments from your clients will go to this ID: ${trimmedUpi}. Is this correct?`)) return;
      }
    }

    setUpiError('');
    setError('');
    setIsSaving(true);
    setSavedSection(null);

    try {
      const { cleanHandle, snapshot, payload } = buildProfilePayload();
      await onSave(payload);
      if (section === 'profile') void syncPortfolioAvatar(user, cleanHandle, payload.photoURL || '');
      setSavedSnapshot(snapshot);
      setSavedSection(section);
      setTimeout(() => setSavedSection(null), 3000);
    } catch (err: any) {
      console.error('Failed to save profile settings:', err);
      setError(err?.message || 'Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAutoSaveStartDate = async (newDate: string) => {
    const trimmed = newDate.trim();
    setFreelanceStartDate(trimmed);
    try {
      const { payload } = buildProfilePayload({ freelanceStartDate: trimmed });
      await onSave(payload);
      setSavedSnapshot((prev) => ({ ...prev, freelanceStartDate: trimmed }));
      setSavedSection('profile');
      setTimeout(() => setSavedSection(null), 3000);
    } catch (err) {
      console.warn('Auto-save start date error:', err);
    }
  };

  const handleAutoSavePhoto = async (nextPhotoInput: string) => {
    const resolvedPhoto = nextPhotoInput.trim() || user.photoURL || '';
    const previousPhoto = photoURL;
    setPhotoURL(resolvedPhoto);
    setIsPhotoSaving(true);
    setError('');
    try {
      const { cleanHandle, payload } = buildProfilePayload({ photoURL: resolvedPhoto });
      await onSave(payload);
      await syncPortfolioAvatar(user, cleanHandle, resolvedPhoto);
      setSavedSnapshot((prev) => ({ ...prev, photoURL: resolvedPhoto }));
      setSavedSection('profile');
      setTimeout(() => setSavedSection(null), 3000);
    } catch (err: any) {
      setPhotoURL(previousPhoto);
      setError(err?.message || 'Failed to save profile photo. Please try again.');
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
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 w-full min-w-0 flex-1">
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
            user={user} name={name} setName={setName} username={username} setUsername={setUsername}
            professionalTitle={professionalTitle} setProfessionalTitle={setProfessionalTitle}
            bio={workExperienceBio} setBio={setWorkExperienceBio}
            freelanceStartDate={freelanceStartDate} setFreelanceStartDate={setFreelanceStartDate}
            onAutoSaveDate={handleAutoSaveStartDate} photoURL={photoURL} onPhotoChange={handleAutoSavePhoto}
            isPhotoSaving={isPhotoSaving} canEditUsername={access.canWrite} isSaving={isSaving}
            isSaved={savedSection === 'profile'} isDirty={isProfileDirty}
            onSave={() => handleSaveSection('profile')} onDiscard={handleDiscardProfile}
            onNavigateToPortfolio={onNavigateToPortfolio} onNavigateToPricing={onNavigateToPricing}
          />
          <ProfileInvoicingSection
            userId={user.uid} handle={cleanUsername(username) || getUserHandle(profile, user)}
            upiId={upiId} setUpiId={setUpiId} upiError={upiError} phone={phone} setPhone={setPhone}
            servicesDescription={servicesDescription} setServicesDescription={setServicesDescription}
            isSaving={isSaving} isSaved={savedSection === 'invoicing'} isDirty={isInvoicingDirty}
            onSave={() => handleSaveSection('invoicing')} onDiscard={handleDiscardInvoicing}
          />
          <ProfileGstSection user={user} privateSettings={profile} />
          {isAiEnabled && (
            <ProfilePreferencesCard
              geminiApiKey={geminiApiKey} setGeminiApiKey={setGeminiApiKey}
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
