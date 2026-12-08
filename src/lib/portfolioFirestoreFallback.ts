import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  PortfolioServiceItem,
  PortfolioTestimonial,
  PortfolioWorkItem,
  PublicPortfolioProfile,
  PublicPortfolioResponse,
} from '../types/portfolio';
import { parsePortfolioMediaUrl } from '../shared/portfolioEmbeds';
import { sanitizePlainText, validatePortfolioUsername } from '../shared/portfolioValidation';
import { handleFirestoreError, OperationType } from './firestoreError';

/**
 * Strips undefined properties from service items so Firestore setDoc never rejects them.
 */
function sanitizeServicesForFirestore(services: PortfolioServiceItem[]): PortfolioServiceItem[] {
  return (Array.isArray(services) ? services : [])
    .slice(0, 12)
    .map((s) => {
      const clean: PortfolioServiceItem = {
        id: sanitizePlainText(s.id || crypto.randomUUID(), 80) || crypto.randomUUID(),
        name: sanitizePlainText(s.name, 60),
      };
      if (typeof s.startingPriceInr === 'number' && Number.isFinite(s.startingPriceInr) && s.startingPriceInr > 0) {
        clean.startingPriceInr = s.startingPriceInr;
      }
      return clean;
    })
    .filter((s) => Boolean(s.name));
}

/**
 * Builds a strict, firestore.rules-compliant PublicPortfolioProfile document without undefined values.
 */
export function buildCleanPortfolioDoc(
  profile: PublicPortfolioProfile,
  userId: string,
  handle: string,
): PublicPortfolioProfile {
  return {
    userId,
    username: handle,
    isPublished: profile.isPublished === true,
    searchIndexable: profile.searchIndexable === true,
    themePreset: 'studio_dark',
    accentColor: /^#[0-9A-Fa-f]{6}$/.test(profile.accentColor || '') ? profile.accentColor : '#E1002D',
    name: sanitizePlainText(profile.name || 'Freelancer', 120) || 'Freelancer',
    jobTitle: sanitizePlainText(profile.jobTitle || '', 120),
    headline: sanitizePlainText(profile.headline || '', 80),
    bio: sanitizePlainText(profile.bio || '', 2000),
    aboutText: sanitizePlainText(profile.aboutText || '', 5000),
    availability: profile.availability === 'limited' || profile.availability === 'closed' ? profile.availability : 'open',
    responseTimeText: sanitizePlainText(profile.responseTimeText || 'within 24 hours', 80) || 'within 24 hours',
    location: sanitizePlainText(profile.location || '', 100),
    freelanceStartDate: sanitizePlainText(profile.freelanceStartDate || '', 40),
    coverImageUrl: profile.coverImageUrl ? profile.coverImageUrl.trim().slice(0, 1000) : '',
    photoURL: typeof profile.photoURL === 'string' ? profile.photoURL.slice(0, 250000) : '',
    ctaLabel: profile.ctaLabel || 'Work with me',
    showContactButton: profile.showContactButton === true,
    publicContactEmail: profile.showContactButton ? sanitizePlainText(profile.publicContactEmail || '', 160) : '',
    publicWhatsApp: profile.showContactButton ? sanitizePlainText(profile.publicWhatsApp || '', 40) : '',
    services: sanitizeServicesForFirestore(profile.services),
    skills: (Array.isArray(profile.skills) ? profile.skills : []).map((s) => sanitizePlainText(s, 40)).filter(Boolean).slice(0, 20),
    highlights: (Array.isArray(profile.highlights) ? profile.highlights : []).map((s) => sanitizePlainText(s, 100)).filter(Boolean).slice(0, 8),
    socialLinks: {
      instagram: profile.socialLinks?.instagram || '',
      youtube: profile.socialLinks?.youtube || '',
      linkedin: profile.socialLinks?.linkedin || '',
      website: profile.socialLinks?.website || '',
    },
    sectionOrder: Array.isArray(profile.sectionOrder) && profile.sectionOrder.length > 0 ? profile.sectionOrder : ['works', 'testimonials'],
    showWorks: profile.showWorks !== false,
    showTestimonials: profile.showTestimonials !== false,
    updatedAt: Date.now(),
  };
}

/**
 * Builds a strict, firestore.rules-compliant PortfolioWorkItem document without undefined values.
 */
export function buildCleanWorkDoc(item: PortfolioWorkItem, userId: string): PortfolioWorkItem {
  const parsed = parsePortfolioMediaUrl(String(item.mediaUrl || ''));
  if (!parsed) {
    throw new Error('Only YouTube, Vimeo, Google Drive preview, and allowlisted HTTPS image URLs are supported.');
  }
  const isExplicitImage = item.mediaType === 'image';
  const workId = sanitizePlainText(item.id || crypto.randomUUID(), 80) || crypto.randomUUID();
  return {
    id: workId,
    userId,
    title: sanitizePlainText(item.title || 'Project', 140) || 'Project',
    category: sanitizePlainText(item.category || 'Project', 60) || 'Project',
    year: sanitizePlainText(item.year || String(new Date().getFullYear()), 10),
    clientLabel: sanitizePlainText(item.clientLabel || '', 80),
    description: sanitizePlainText(item.description || '', 240),
    mediaType: isExplicitImage ? 'image' : parsed.mediaType,
    mediaUrl: parsed.mediaUrl,
    embedUrl: isExplicitImage ? '' : parsed.embedUrl,
    thumbnailUrl:
      typeof item.thumbnailUrl === 'string' && item.thumbnailUrl.startsWith('https://')
        ? item.thumbnailUrl.slice(0, 1000)
        : parsed.defaultThumbnailUrl,
    isPortrait: item.isPortrait === true,
    featured: item.featured === true,
    status: item.status === 'published' ? 'published' : 'draft',
    order: typeof item.order === 'number' ? item.order : 0,
    createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    updatedAt: Date.now(),
  };
}

/**
 * Finds and loads the authenticated owner's portfolio directly from Firestore.
 */
export async function loadOwnerPortfolioFromFirestore(
  user: User,
  preferredHandle?: string,
): Promise<{ profile: PublicPortfolioProfile | null; works: PortfolioWorkItem[]; handle: string }> {
  try {
    let resolvedHandle = '';
    let profile: PublicPortfolioProfile | null = null;
    const check = preferredHandle ? validatePortfolioUsername(preferredHandle) : { valid: false, handle: '' };

    if (check.valid) {
      const snap = await getDoc(doc(db, 'publicProfiles', check.handle));
      if (snap.exists()) {
        const raw = snap.data() as PublicPortfolioProfile;
        if (!raw.userId || raw.userId === user.uid) {
          resolvedHandle = check.handle;
          profile = { ...raw, username: raw.username || check.handle };
        }
      }
    }

    if (!profile) {
      const ownedSnap = await getDocs(
        query(collection(db, 'publicProfiles'), where('userId', '==', user.uid), limit(1)),
      );
      if (!ownedSnap.empty) {
        const d = ownedSnap.docs[0];
        const raw = d.data() as PublicPortfolioProfile;
        resolvedHandle = d.id;
        profile = { ...raw, username: raw.username || d.id };
      }
    }

    if (!profile || !resolvedHandle) return { profile: null, works: [], handle: '' };

    const worksSnap = await getDocs(
      query(collection(db, 'publicProfiles', resolvedHandle, 'works'), where('userId', '==', user.uid), limit(100)),
    );
    const works = worksSnap.docs
      .map((d) => d.data() as PortfolioWorkItem)
      .filter((w) => !w.userId || w.userId === user.uid)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return { profile, works, handle: resolvedHandle };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.GET, `publicProfiles/${preferredHandle || user.uid}`);
    } catch {
      return { profile: null, works: [], handle: '' };
    }
  }
}

/**
 * Saves the owner's portfolio directly to Firestore, migrating works on handle rename and syncing profiles/{uid}.
 */
export async function saveOwnerPortfolioToFirestore(
  user: User,
  handle: string,
  profile: PublicPortfolioProfile,
  previousHandle?: string,
): Promise<PublicPortfolioProfile> {
  const profileRef = doc(db, 'publicProfiles', handle);
  try {
    const existingSnap = await getDoc(profileRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data() as Partial<PublicPortfolioProfile>;
      if (data.userId && data.userId !== user.uid) {
        throw new Error('This portfolio username is already taken. Please choose another.');
      }
    }

    const cleanProfile = buildCleanPortfolioDoc(profile, user.uid, handle);
    await setDoc(profileRef, cleanProfile);

    const prev = (previousHandle || '').trim().toLowerCase();
    if (prev && prev !== handle && /^[a-zA-Z0-9_-]{1,64}$/.test(prev)) {
      const prevRef = doc(db, 'publicProfiles', prev);
      const prevSnap = await getDoc(prevRef);
      const prevOwner = prevSnap.exists() ? (prevSnap.data() as Partial<PublicPortfolioProfile>).userId : null;
      if (!prevOwner || prevOwner === user.uid) {
        const oldWorksSnap = await getDocs(
          query(collection(db, 'publicProfiles', prev, 'works'), where('userId', '==', user.uid), limit(100)),
        );
        if (!oldWorksSnap.empty) {
          const batch = writeBatch(db);
          for (const d of oldWorksSnap.docs) {
            const work = d.data() as PortfolioWorkItem;
            batch.set(doc(db, 'publicProfiles', handle, 'works', d.id), { ...work, id: d.id, userId: user.uid });
            batch.delete(d.ref);
          }
          await batch.commit();
        }
        if (prevSnap.exists() && prevOwner === user.uid) {
          await deleteDoc(prevRef);
        }
      }
    }

    await setDoc(doc(db, 'profiles', user.uid), { username: handle, updatedAt: Date.now() }, { merge: true }).catch(() => {});
    return cleanProfile;
  } catch (err: any) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (rawMsg.includes('already taken') || rawMsg.includes('another account')) throw err;
    try {
      handleFirestoreError(err, OperationType.WRITE, `publicProfiles/${handle}`);
    } catch {
      throw new Error(
        rawMsg.toLowerCase().includes('permission')
          ? 'Portfolio requires an active paid CrestFlow Pro subscription.'
          : rawMsg || 'Could not save portfolio right now.',
      );
    }
  }
}

/**
 * Loads a published public portfolio directly from publicProfiles/{handle} (no portfolioLinks lookup).
 */
export async function loadPublicPortfolioFromFirestore(handle: string): Promise<PublicPortfolioResponse | null> {
  try {
    const profSnap = await getDoc(doc(db, 'publicProfiles', handle));
    if (!profSnap.exists()) return null;
    const profile = profSnap.data() as PublicPortfolioProfile;
    if (!profile.isPublished) return null;

    const [worksSnap, reviewsSnap] = await Promise.all([
      getDocs(query(collection(db, 'publicProfiles', handle, 'works'), where('status', '==', 'published'), limit(100))),
      getDocs(query(collection(db, 'reviews'), where('userId', '==', profile.userId), where('isApproved', '==', true), limit(20))),
    ]);

    const works = worksSnap.docs
      .map((d) => d.data() as PortfolioWorkItem)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const testimonials: PortfolioTestimonial[] = reviewsSnap.docs.map((d) => {
      const r = d.data() as any;
      return {
        id: r.id || d.id,
        clientName: r.clientName || 'Client',
        projectName: r.projectName || undefined,
        rating: Number(r.rating) || 5,
        feedbackText: r.feedbackText || '',
        createdAt: Number(r.createdAt) || 0,
      };
    });

    return {
      success: true,
      profile: { ...profile, username: profile.username || handle },
      works,
      testimonials,
      acceptingRequests: profile.availability !== 'closed',
    };
  } catch {
    return null;
  }
}
