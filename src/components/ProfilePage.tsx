import React, { useState, useEffect, useRef } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { UserProfile } from '../types';
import { SubscriptionState } from '../hooks/useSubscription';
import { useAccess } from '../hooks/useAccess';
import { useAdminAuth } from '../hooks/useAdminAuth';
import ProfileNavSidebar, { SettingsSectionId } from './profile/ProfileNavSidebar';
import ProfilePublicSection from './profile/ProfilePublicSection';
import ProfileInvoicingSection from './profile/ProfileInvoicingSection';
import { ProfileGstSection } from './profile/ProfileGstSection';
import ProfilePreferencesCard from './profile/ProfilePreferencesCard';
import ProfileSubscriptionSection from './profile/ProfileSubscriptionSection';
import ProfileDangerSection from './profile/ProfileDangerSection';
import AdminHeroManager from './admin/AdminHeroManager';
import { getUserHandle, cleanUsername } from '../lib/userHandle';
import { isValidUpiId } from '../lib/upiQr';
import { ProfileSkeleton } from './skeletons';
import { useAiSummarizerConfig } from '../lib/aiConfig';

interface ProfilePageProps {
  user: FirebaseUser;
  profile: UserProfile | null;
  onSave: (updatedProfile: UserProfile) => Promise<void>;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
}

/**
 * Account & Creator Settings Page.
 * Styled after modern high-productivity settings interfaces with responsive sidebar navigation,
 * split section headers, live unsaved change indicators, and per-section save/discard flows.
 * Adheres strictly to GEMINI.md design standards: slate neutrals, steel blue accents, no green.
 */
export default function ProfilePage({
  user,
  profile,
  onSave,
  subscriptionState,
  onOpenSubscriptionModal,
}: ProfilePageProps) {
  const { isEnabled: isAiEnabled } = useAiSummarizerConfig();
  const { isAdmin } = useAdminAuth(user);
  const access = useAccess();

  // Live form state
  const [name, setName] = useState(''); const [username, setUsername] = useState('');
  const [phone, setPhone] = useState(''); const [upiId, setUpiId] = useState('');
  const [professionalTitle, setProfessionalTitle] = useState('Freelancer');
  const [servicesDescription, setServicesDescription] = useState('Freelance Services');
  const [geminiApiKey, setGeminiApiKey] = useState(''); const [freelanceStartDate, setFreelanceStartDate] = useState('');
  const [workExperienceBio, setWorkExperienceBio] = useState(''); const [photoURL, setPhotoURL] = useState('');

  // Saved snapshot for dirty checking and discarding
  const [savedSnapshot, setSavedSnapshot] = useState({
    name: '', username: '', phone: '', upiId: '',
    professionalTitle: 'Freelancer', servicesDescription: 'Freelance Services',
    geminiApiKey: '', freelanceStartDate: '', workExperienceBio: '', photoURL: '',
  });

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('profile');
  const [isSaving, setIsSaving] = useState(false);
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

  // Save handler
  const handleSaveSection = async (section: SettingsSectionId) => {
    const trimmedName = name.trim() || user.displayName || 'Creator';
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
      const cleanHandle = cleanUsername(username) || getUserHandle(profile, user);
      const snapshotData = {
        name: trimmedName, username: cleanHandle, phone: phone.trim(), upiId: trimmedUpi,
        professionalTitle: professionalTitle.trim() || 'Freelancer',
        servicesDescription: servicesDescription.trim() || 'Freelance Services',
        geminiApiKey: geminiApiKey.trim(), freelanceStartDate: freelanceStartDate.trim(),
        workExperienceBio: workExperienceBio.trim(), photoURL: photoURL.trim(),
      };
      const profilePayload: Record<string, any> = {
        ...snapshotData, id: user.uid, isPublicProfile: true, createdAt: profile?.createdAt || Date.now(),
      };
      for (const k of ['photoURL', 'geminiApiKey', 'freelanceStartDate', 'workExperienceBio']) {
        if (!profilePayload[k]) delete profilePayload[k];
      }
      await onSave(profilePayload as UserProfile);
      setSavedSnapshot(snapshotData);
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
      const cleanHandle = cleanUsername(username) || getUserHandle(profile, user);
      const autoSavePayload: Record<string, any> = {
        ...(profile || {}), id: user.uid, name: name.trim() || user.displayName || 'Creator',
        username: cleanHandle, phone: phone.trim(), upiId: upiId.trim(),
        professionalTitle: professionalTitle.trim() || 'Freelancer',
        servicesDescription: servicesDescription.trim() || 'Freelance Services',
        isPublicProfile: true, createdAt: profile?.createdAt || Date.now(),
        freelanceStartDate: trimmed, geminiApiKey: geminiApiKey.trim(), workExperienceBio: workExperienceBio.trim(),
      };
      for (const k of ['freelanceStartDate', 'geminiApiKey', 'workExperienceBio']) {
        if (!autoSavePayload[k]) delete autoSavePayload[k];
      }
      await onSave(autoSavePayload as UserProfile);
      setSavedSnapshot((prev) => ({ ...prev, freelanceStartDate: trimmed }));
      setSavedSection('profile');
      setTimeout(() => setSavedSection(null), 3000);
    } catch (err) {
      console.warn('Auto-save start date error:', err);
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
      <div className="pb-2">
        <h1 className="text-2xl font-bold tracking-tight text-[#F7F7F8] dark:text-[#F7F7F8] sm:text-3xl">Settings</h1>
        <p className="mt-1 text-xs sm:text-sm text-[#A1A1AA] dark:text-[#A1A1AA]">
          Profile, payouts, and plan.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#1B1B22] dark:bg-red-950/40 border border-[#E0002B] dark:border-red-900 text-xs text-[#E0002B] dark:text-[#F0607A]">
          {error}
        </div>
      )}

      {/* Main Grid: Navigation Sidebar on Left, Form Sections on Right */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        <ProfileNavSidebar
          activeSection={activeSection}
          onSelectSection={handleSelectNav}
          hasSubscription={Boolean(subscriptionState?.isSubscriptionFeatureEnabled)}
          isAdmin={isAdmin}
        />

        <div className="min-w-0 space-y-8">
          <ProfilePublicSection
            user={user} name={name} setName={setName} username={username} setUsername={setUsername}
            professionalTitle={professionalTitle} setProfessionalTitle={setProfessionalTitle}
            bio={workExperienceBio} setBio={setWorkExperienceBio}
            freelanceStartDate={freelanceStartDate} setFreelanceStartDate={setFreelanceStartDate}
            onAutoSaveDate={handleAutoSaveStartDate} photoURL={photoURL} onPhotoChange={setPhotoURL}
            canEditUsername={access.canWrite} isSaving={isSaving} isSaved={savedSection === 'profile'}
            isDirty={isProfileDirty} onSave={() => handleSaveSection('profile')} onDiscard={handleDiscardProfile}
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
            <ProfileSubscriptionSection subscriptionState={subscriptionState} onOpenSubscriptionModal={onOpenSubscriptionModal} />
          )}
          {isAdmin && (
            <section id="section-landing" className="pt-8 space-y-4"><AdminHeroManager /></section>
          )}
          <ProfileDangerSection user={user} />
        </div>
      </div>
    </div>
  );
}
