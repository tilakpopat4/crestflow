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
import { safeReadJson } from './safeJson';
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
function buildCleanPortfolioDoc(
  profile: PublicPortfolioProfile,
  userId: string,
  handle: string,
  portfolioId: string,
): PublicPortfolioProfile {
  return {
    userId,
    username: handle,
    portfolioId,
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
function buildCleanWorkDoc(item: PortfolioWorkItem, userId: string): PortfolioWorkItem {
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
 * Loads the authenticated paid subscriber's portfolio and works.
 * Tries the Worker API first and falls back transparently to Firestore when the Worker is unavailable.
 */
export async function loadOwnerPortfolio(
  user: User,
  handle: string,
): Promise<{ profile: PublicPortfolioProfile | null; works: PortfolioWorkItem[] }> {
  const check = validatePortfolioUsername(handle);
  if (!check.valid) return { profile: null, works: [] };

  try {
    const tok = await user.getIdToken();
    const res = await fetch(`/api/portfolio/me?handle=${encodeURIComponent(check.handle)}`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    const json = await safeReadJson<{ success?: boolean; profile?: PublicPortfolioProfile | null; works?: PortfolioWorkItem[] }>(res);
    if (res.ok && json?.success) {
      return {
        profile: json.profile || null,
        works: Array.isArray(json.works) ? json.works : [],
      };
    }
  } catch {
    // Fall back to direct Firestore read
  }

  try {
    const [profSnap, worksSnap] = await Promise.all([
      getDoc(doc(db, 'publicProfiles', check.handle)),
      getDocs(
        query(
          collection(db, 'publicProfiles', check.handle, 'works'),
          where('userId', '==', user.uid),
          limit(100),
        ),
      ),
    ]);

    let profile: PublicPortfolioProfile | null = null;
    if (profSnap.exists()) {
      const raw = profSnap.data() as PublicPortfolioProfile;
      if (!raw.userId || raw.userId === user.uid) {
        profile = raw;
      }
    }

    const works = worksSnap.docs
      .map((d) => d.data() as PortfolioWorkItem)
      .filter((w) => !w.userId || w.userId === user.uid)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return { profile, works };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.GET, `publicProfiles/${check.handle}`);
    } catch {
      return { profile: null, works: [] };
    }
  }
}

/**
 * Saves the authenticated paid subscriber's portfolio profile.
 * Tries /api/portfolio/me first and falls back to direct Firestore writes when unavailable.
 */
export async function saveOwnerPortfolio(
  user: User,
  handle: string,
  profile: PublicPortfolioProfile,
): Promise<PublicPortfolioProfile> {
  const check = validatePortfolioUsername(handle);
  if (!check.valid) throw new Error(check.error || 'Invalid username.');

  try {
    const tok = await user.getIdToken();
    const res = await fetch('/api/portfolio/me', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...profile, username: check.handle, userId: user.uid }),
    });
    const json = await safeReadJson<{ success?: boolean; profile?: PublicPortfolioProfile; error?: string }>(res);
    if (res.ok && json?.success) {
      return json.profile || profile;
    }
    if (json?.error) {
      throw new Error(json.error);
    }
  } catch (err: any) {
    if (err instanceof Error && err.message && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
  }

  const profileRef = doc(db, 'publicProfiles', check.handle);
  let existingPortfolioId = profile.portfolioId || '';
  try {
    const existingSnap = await getDoc(profileRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data() as Partial<PublicPortfolioProfile>;
      if (data.userId && data.userId !== user.uid) {
        throw new Error('This handle belongs to another account.');
      }
      if (data.portfolioId) existingPortfolioId = data.portfolioId;
    }
    const portfolioId = existingPortfolioId || crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    const cleanProfile = buildCleanPortfolioDoc(profile, user.uid, check.handle, portfolioId);

    const batch = writeBatch(db);
    batch.set(profileRef, cleanProfile);
    batch.set(doc(db, 'portfolioLinks', portfolioId), {
      handle: check.handle,
      userId: user.uid,
      updatedAt: Date.now(),
    });
    await batch.commit();
    return cleanProfile;
  } catch (err: any) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (rawMsg.includes('another account')) throw err;
    try {
      handleFirestoreError(err, OperationType.WRITE, `publicProfiles/${check.handle}`);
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
 * Saves a single portfolio work sample.
 * Tries /api/portfolio/works first and falls back to direct Firestore write when unavailable.
 */
export async function saveOwnerWork(
  user: User,
  handle: string,
  item: PortfolioWorkItem,
): Promise<PortfolioWorkItem> {
  const check = validatePortfolioUsername(handle);
  if (!check.valid) throw new Error(check.error || 'Invalid username.');

  try {
    const tok = await user.getIdToken();
    const res = await fetch('/api/portfolio/works', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: check.handle, work: item }),
    });
    const json = await safeReadJson<{ success?: boolean; work?: PortfolioWorkItem; error?: string }>(res);
    if (res.ok && json?.success) {
      return json.work || item;
    }
    if (json?.error) {
      throw new Error(json.error);
    }
  } catch (err: any) {
    if (err instanceof Error && err.message && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
  }

  const cleanWork = buildCleanWorkDoc(item, user.uid);
  const workPath = `publicProfiles/${check.handle}/works/${cleanWork.id}`;
  try {
    await setDoc(doc(db, 'publicProfiles', check.handle, 'works', cleanWork.id), cleanWork);
    return cleanWork;
  } catch (err: any) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    try {
      handleFirestoreError(err, OperationType.WRITE, workPath);
    } catch {
      throw new Error(
        rawMsg.toLowerCase().includes('permission')
          ? 'Portfolio works require an active paid CrestFlow Pro subscription.'
          : rawMsg || 'Could not save work sample right now.',
      );
    }
  }
}

/**
 * Deletes a portfolio work sample with Firestore fallback when the Worker API is unavailable.
 */
export async function deleteOwnerWork(user: User, handle: string, workId: string): Promise<void> {
  const check = validatePortfolioUsername(handle);
  if (!check.valid) throw new Error(check.error || 'Invalid username.');

  try {
    const tok = await user.getIdToken();
    const res = await fetch(`/api/portfolio/works/${encodeURIComponent(workId)}?handle=${encodeURIComponent(check.handle)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tok}` },
    });
    const json = await safeReadJson<{ success?: boolean; error?: string }>(res);
    if (res.ok && json?.success) return;
    if (json?.error) throw new Error(json.error);
  } catch (err: any) {
    if (err instanceof Error && err.message && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
  }

  try {
    await deleteDoc(doc(db, 'publicProfiles', check.handle, 'works', workId));
  } catch (err: any) {
    try {
      handleFirestoreError(err, OperationType.DELETE, `publicProfiles/${check.handle}/works/${workId}`);
    } catch {
      throw new Error('Failed to delete work sample.');
    }
  }
}

/**
 * Loads a published public portfolio by portfolioId or handle, falling back to Firestore
 * when /api/public/portfolio/:id is unavailable in preview.
 */
export async function loadPublicPortfolio(identifier: string): Promise<PublicPortfolioResponse | null> {
  const cleanId = identifier.trim().toLowerCase();
  if (!cleanId) return null;

  try {
    const res = await fetch(`/api/public/portfolio/${encodeURIComponent(cleanId)}`);
    const json = await safeReadJson<PublicPortfolioResponse>(res);
    if (res.ok && json?.success && json.profile) {
      return json;
    }
    if (json && json.success === false) {
      return null;
    }
  } catch {
    // Fall back to Firestore direct read
  }

  try {
    let resolvedHandle = cleanId;
    const linkSnap = await getDoc(doc(db, 'portfolioLinks', cleanId));
    if (linkSnap.exists()) {
      const linkData = linkSnap.data() as { handle?: string };
      if (linkData.handle) resolvedHandle = linkData.handle;
    }

    const profSnap = await getDoc(doc(db, 'publicProfiles', resolvedHandle));
    if (!profSnap.exists()) return null;
    const profile = profSnap.data() as PublicPortfolioProfile;
    if (!profile.isPublished) return null;

    const [worksSnap, reviewsSnap] = await Promise.all([
      getDocs(query(collection(db, 'publicProfiles', resolvedHandle, 'works'), where('status', '==', 'published'), limit(100))),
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
      profile,
      works,
      testimonials,
      acceptingRequests: profile.availability !== 'closed',
    };
  } catch {
    return null;
  }
}

/**
 * Syncs an updated profile photo (custom upload or fallback URL) to the user's
 * existing publicProfiles/{handle} portfolio document so portfolio pages and
 * social link previews reflect changes immediately.
 */
export async function syncPortfolioAvatar(
  user: User,
  handle: string,
  photoURL: string,
): Promise<void> {
  const check = validatePortfolioUsername(handle);
  if (!check.valid) return;

  const cleanPhoto = typeof photoURL === 'string' ? photoURL.trim().slice(0, 250000) : '';

  try {
    const tok = await user.getIdToken();
    const res = await fetch('/api/portfolio/sync-avatar', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: check.handle, photoURL: cleanPhoto }),
    });
    if (res.ok) return;
  } catch {
    // Fall back to direct Firestore update when Worker is unavailable
  }

  try {
    const profileRef = doc(db, 'publicProfiles', check.handle);
    const snap = await getDoc(profileRef);
    if (!snap.exists()) return;
    const data = snap.data() as Partial<PublicPortfolioProfile>;
    if (data.userId && data.userId !== user.uid) return;
    await setDoc(profileRef, { photoURL: cleanPhoto, updatedAt: Date.now() }, { merge: true });
  } catch {
    // Best-effort sync; non-Pro users or uncreated portfolios simply skip
  }
}

