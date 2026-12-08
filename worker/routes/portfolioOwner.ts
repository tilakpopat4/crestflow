import { Env } from '../types';
import { jsonResponse } from './subscription';
import { requirePaidSubscription } from '../entitlements';
import { fromFirestoreValue, getGoogleAccessToken, parseServiceAccount, setFirestoreDoc } from '../firestore';
import { parsePortfolioMediaUrl, isAllowedImageUrl } from '../../src/shared/portfolioEmbeds';
import { sanitizePlainText, validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { resolveAccessibleAccent } from '../../src/shared/portfolioContrast';
import { PortfolioWorkItem, PublicPortfolioProfile } from '../../src/types/portfolio';
import { findOwnerPortfolioDoc, migrateOwnerPortfolioHandle, syncProfileUsername } from './portfolioMigration';

export async function handleGetOwnerPortfolio(request: Request, env: Env, url: URL): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;
  const user = gate.user;

  const rawHandle = (url.searchParams.get('handle') || '').trim();
  const creds = gate.creds;
  const saToken = await getGoogleAccessToken(creds);
  const base = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents`;

  const found = await findOwnerPortfolioDoc(base, saToken, user.uid, rawHandle || undefined);
  if (!found) {
    return jsonResponse({ success: true, profile: null, works: [], handle: '' }, 200, request, env);
  }

  const worksRes = await fetch(`${base}/publicProfiles/${encodeURIComponent(found.handle)}/works?pageSize=100`, {
    headers: { Authorization: `Bearer ${saToken}` },
  });

  const works: PortfolioWorkItem[] = [];
  if (worksRes.ok) {
    const wJson = (await worksRes.json()) as { documents?: Array<{ fields?: Record<string, any> }> };
    for (const d of wJson.documents || []) {
      if (!d.fields) continue;
      const item: Record<string, any> = {};
      for (const [k, v] of Object.entries(d.fields)) item[k] = fromFirestoreValue(v);
      if (!item.userId || item.userId === user.uid) works.push(item as PortfolioWorkItem);
    }
    works.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  const { portfolioId: _legacyId, ...profileFields } = found.raw;
  const profile: PublicPortfolioProfile = {
    ...(profileFields as PublicPortfolioProfile),
    username: String(found.raw.username || found.handle),
  };

  return jsonResponse({ success: true, profile, works, handle: found.handle }, 200, request, env);
}

export async function handleSaveOwnerPortfolio(request: Request, env: Env): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => ({}))) as Partial<PublicPortfolioProfile> & {
    previousHandle?: string;
  };
  const check = validatePortfolioUsername(String(body.username || ''));
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid portfolio username.' }, 400, request, env);

  if (body.coverImageUrl && !isAllowedImageUrl(body.coverImageUrl)) {
    return jsonResponse({ error: 'Cover image must be an allowlisted HTTPS image host.' }, 400, request, env);
  }

  const saToken = await getGoogleAccessToken(gate.creds);
  const base = `https://firestore.googleapis.com/v1/projects/${gate.creds.project_id}/databases/(default)/documents`;
  const existingRes = await fetch(`${base}/publicProfiles/${encodeURIComponent(check.handle)}`, {
    headers: { Authorization: `Bearer ${saToken}` },
  });
  if (existingRes.ok) {
    const doc = (await existingRes.json()) as { fields?: Record<string, any> };
    const existingUid = doc.fields?.userId ? fromFirestoreValue(doc.fields.userId) : null;
    if (existingUid && existingUid !== gate.user.uid) {
      return jsonResponse({ error: 'This portfolio username is already taken. Please choose another.' }, 409, request, env);
    }
  }

  const preset = 'studio_dark';
  const { accent } = resolveAccessibleAccent('#2563EB', preset);

  const cleanDoc: PublicPortfolioProfile = {
    userId: gate.user.uid,
    username: check.handle,
    isPublished: body.isPublished === true,
    searchIndexable: body.searchIndexable === true,
    themePreset: preset,
    accentColor: accent,
    name: sanitizePlainText(body.name || 'Freelancer', 120),
    jobTitle: sanitizePlainText(body.jobTitle || '', 120),
    headline: sanitizePlainText(body.headline || '', 80),
    bio: sanitizePlainText(body.bio || '', 2000),
    aboutText: sanitizePlainText(body.aboutText || '', 5000),
    availability: body.availability === 'limited' || body.availability === 'closed' ? body.availability : 'open',
    responseTimeText: sanitizePlainText(body.responseTimeText || 'within 24 hours', 80) || 'within 24 hours',
    location: sanitizePlainText(body.location || '', 100),
    freelanceStartDate: sanitizePlainText(body.freelanceStartDate || '', 40),
    coverImageUrl: body.coverImageUrl ? body.coverImageUrl.trim().slice(0, 1000) : '',
    photoURL: typeof body.photoURL === 'string' ? body.photoURL.slice(0, 250000) : '',
    ctaLabel: body.ctaLabel || 'Work with me',
    showContactButton: body.showContactButton === true,
    publicContactEmail: body.showContactButton ? sanitizePlainText(body.publicContactEmail || '', 160) : '',
    publicWhatsApp: body.showContactButton ? sanitizePlainText(body.publicWhatsApp || '', 40) : '',
    services: Array.isArray(body.services) ? body.services.slice(0, 12) : [],
    skills: Array.isArray(body.skills) ? body.skills.slice(0, 20) : [],
    highlights: Array.isArray(body.highlights) ? body.highlights.slice(0, 8) : [],
    socialLinks: body.socialLinks && typeof body.socialLinks === 'object' ? body.socialLinks : {},
    sectionOrder: Array.isArray(body.sectionOrder) ? body.sectionOrder : ['works', 'testimonials'],
    showWorks: body.showWorks !== false,
    showTestimonials: body.showTestimonials !== false,
    updatedAt: Date.now(),
  };

  await setFirestoreDoc(gate.creds, `publicProfiles/${check.handle}`, cleanDoc);

  if (typeof body.previousHandle === 'string' && body.previousHandle.trim()) {
    await migrateOwnerPortfolioHandle(gate.creds, base, saToken, gate.user.uid, body.previousHandle, check.handle);
  }
  await syncProfileUsername(base, saToken, gate.user.uid, check.handle);

  return jsonResponse({ success: true, profile: cleanDoc }, 200, request, env);
}

async function assertPortfolioHandleOwned(
  creds: ReturnType<typeof parseServiceAccount>,
  handle: string,
  uid: string,
): Promise<boolean> {
  const saToken = await getGoogleAccessToken(creds);
  const base = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents`;
  const existingRes = await fetch(`${base}/publicProfiles/${encodeURIComponent(handle)}`, {
    headers: { Authorization: `Bearer ${saToken}` },
  });
  if (!existingRes.ok) return true;
  const doc = (await existingRes.json()) as { fields?: Record<string, any> };
  const existingUid = doc.fields?.userId ? fromFirestoreValue(doc.fields.userId) : null;
  return !existingUid || existingUid === uid;
}

export async function handleSaveOwnerWork(request: Request, env: Env): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => ({}))) as { handle?: string; work?: Partial<PortfolioWorkItem> };
  const check = validatePortfolioUsername(String(body.handle || ''));
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid handle' }, 400, request, env);

  if (!(await assertPortfolioHandleOwned(gate.creds, check.handle, gate.user.uid))) {
    return jsonResponse({ error: 'This handle belongs to another account.' }, 403, request, env);
  }

  const w = body.work || {};
  const parsed = parsePortfolioMediaUrl(String(w.mediaUrl || ''));
  if (!parsed) {
    return jsonResponse({ error: 'Only YouTube, Vimeo, Google Drive preview, and allowlisted HTTPS image URLs are supported.' }, 400, request, env);
  }

  const isExplicitImage = w.mediaType === 'image';
  const workId = sanitizePlainText(w.id || crypto.randomUUID(), 80);
  const cleanWork: PortfolioWorkItem = {
    id: workId,
    userId: gate.user.uid,
    title: sanitizePlainText(w.title || 'Project', 140),
    category: sanitizePlainText(w.category || 'Project', 60) || 'Project',
    year: sanitizePlainText(w.year || String(new Date().getFullYear()), 10),
    clientLabel: sanitizePlainText(w.clientLabel || '', 80),
    description: sanitizePlainText(w.description || '', 240),
    mediaType: isExplicitImage ? 'image' : parsed.mediaType,
    mediaUrl: parsed.mediaUrl,
    embedUrl: isExplicitImage ? '' : parsed.embedUrl,
    thumbnailUrl: typeof w.thumbnailUrl === 'string' && w.thumbnailUrl.startsWith('https://') ? w.thumbnailUrl : parsed.defaultThumbnailUrl,
    isPortrait: w.isPortrait === true,
    featured: w.featured === true,
    status: w.status === 'published' ? 'published' : 'draft',
    order: typeof w.order === 'number' ? w.order : 0,
    createdAt: typeof w.createdAt === 'number' ? w.createdAt : Date.now(),
    updatedAt: Date.now(),
  };

  await setFirestoreDoc(gate.creds, `publicProfiles/${check.handle}/works/${workId}`, cleanWork);
  return jsonResponse({ success: true, work: cleanWork }, 200, request, env);
}

export async function handleDeleteOwnerWork(request: Request, env: Env, url: URL, workId: string): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;

  const check = validatePortfolioUsername(url.searchParams.get('handle') || '');
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid handle' }, 400, request, env);

  if (!(await assertPortfolioHandleOwned(gate.creds, check.handle, gate.user.uid))) {
    return jsonResponse({ error: 'This handle belongs to another account.' }, 403, request, env);
  }

  const saToken = await getGoogleAccessToken(gate.creds);
  const docUrl = `https://firestore.googleapis.com/v1/projects/${gate.creds.project_id}/databases/(default)/documents/publicProfiles/${encodeURIComponent(check.handle)}/works/${encodeURIComponent(workId)}`;
  const res = await fetch(docUrl, { method: 'DELETE', headers: { Authorization: `Bearer ${saToken}` } });
  if (!res.ok && res.status !== 404) {
    return jsonResponse({ error: 'Failed to delete work item.' }, 500, request, env);
  }
  return jsonResponse({ success: true }, 200, request, env);
}
