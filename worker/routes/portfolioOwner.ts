import { Env } from '../types';
import { jsonResponse, getBearerToken } from './subscription';
import { verifyFirebaseIdToken } from '../auth';
import { requireEntitlement } from '../entitlements';
import { fromFirestoreValue, getGoogleAccessToken, parseServiceAccount, setFirestoreDoc } from '../firestore';
import { parsePortfolioMediaUrl, isAllowedImageUrl } from '../../src/shared/portfolioEmbeds';
import { sanitizePlainText, validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { resolveAccessibleAccent } from '../../src/shared/portfolioContrast';
import { PortfolioWorkItem, PublicPortfolioProfile } from '../../src/types/portfolio';

export async function handleGetOwnerPortfolio(request: Request, env: Env, url: URL): Promise<Response> {
  const token = getBearerToken(request);
  const user = token ? await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID || 'crestflow-14f4b') : null;
  if (!user) return jsonResponse({ error: 'Unauthorized' }, 401, request, env);

  const check = validatePortfolioUsername(url.searchParams.get('handle') || '');
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid handle' }, 400, request, env);

  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const saToken = await getGoogleAccessToken(creds);
  const base = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents`;

  const [profRes, worksRes] = await Promise.all([
    fetch(`${base}/publicProfiles/${encodeURIComponent(check.handle)}`, { headers: { Authorization: `Bearer ${saToken}` } }),
    fetch(`${base}/publicProfiles/${encodeURIComponent(check.handle)}/works?pageSize=100`, { headers: { Authorization: `Bearer ${saToken}` } }),
  ]);

  let profile: PublicPortfolioProfile | null = null;
  if (profRes.ok) {
    const doc = (await profRes.json()) as { fields?: Record<string, any> };
    if (doc.fields) {
      const raw: Record<string, any> = {};
      for (const [k, v] of Object.entries(doc.fields)) raw[k] = fromFirestoreValue(v);
      if (raw.userId && raw.userId !== user.uid) {
        return jsonResponse({ error: 'This handle belongs to another account.' }, 403, request, env);
      }
      if (!raw.portfolioId) {
        const newId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
        raw.portfolioId = newId;
        await Promise.all([
          setFirestoreDoc(creds, `publicProfiles/${check.handle}`, { ...raw, portfolioId: newId }),
          setFirestoreDoc(creds, `portfolioLinks/${newId}`, { handle: check.handle, userId: user.uid, updatedAt: Date.now() }),
        ]);
      }
      profile = raw as PublicPortfolioProfile;
    }
  }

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

  return jsonResponse({ success: true, profile, works }, 200, request, env);
}

export async function handleSaveOwnerPortfolio(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => ({}))) as Partial<PublicPortfolioProfile>;
  const check = validatePortfolioUsername(String(body.username || ''));
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid handle' }, 400, request, env);

  if (body.coverImageUrl && !isAllowedImageUrl(body.coverImageUrl)) {
    return jsonResponse({ error: 'Cover image must be an allowlisted HTTPS image host.' }, 400, request, env);
  }

  const saToken = await getGoogleAccessToken(gate.creds);
  const base = `https://firestore.googleapis.com/v1/projects/${gate.creds.project_id}/databases/(default)/documents`;
  let existingPortfolioId = '';
  const existingRes = await fetch(`${base}/publicProfiles/${encodeURIComponent(check.handle)}`, {
    headers: { Authorization: `Bearer ${saToken}` },
  });
  if (existingRes.ok) {
    const doc = (await existingRes.json()) as { fields?: Record<string, any> };
    const existingUid = doc.fields?.userId ? fromFirestoreValue(doc.fields.userId) : null;
    if (existingUid && existingUid !== gate.user.uid) {
      return jsonResponse({ error: 'This handle belongs to another account.' }, 403, request, env);
    }
    existingPortfolioId = doc.fields?.portfolioId ? String(fromFirestoreValue(doc.fields.portfolioId)) : '';
  }

  const portfolioId = existingPortfolioId || crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  const preset = 'studio_dark';
  const { accent } = resolveAccessibleAccent('#2563EB', preset);

  const cleanDoc: PublicPortfolioProfile = {
    userId: gate.user.uid,
    username: check.handle,
    portfolioId,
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

  await Promise.all([
    setFirestoreDoc(gate.creds, `publicProfiles/${check.handle}`, cleanDoc),
    setFirestoreDoc(gate.creds, `portfolioLinks/${portfolioId}`, { handle: check.handle, userId: gate.user.uid, updatedAt: Date.now() }),
  ]);
  return jsonResponse({ success: true, profile: cleanDoc }, 200, request, env);
}

export async function handleSaveOwnerWork(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => ({}))) as { handle?: string; work?: Partial<PortfolioWorkItem> };
  const check = validatePortfolioUsername(String(body.handle || ''));
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid handle' }, 400, request, env);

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
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const check = validatePortfolioUsername(url.searchParams.get('handle') || '');
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid handle' }, 400, request, env);

  const saToken = await getGoogleAccessToken(gate.creds);
  const docUrl = `https://firestore.googleapis.com/v1/projects/${gate.creds.project_id}/databases/(default)/documents/publicProfiles/${encodeURIComponent(check.handle)}/works/${encodeURIComponent(workId)}`;
  const res = await fetch(docUrl, { method: 'DELETE', headers: { Authorization: `Bearer ${saToken}` } });
  if (!res.ok && res.status !== 404) {
    return jsonResponse({ error: 'Failed to delete work item.' }, 500, request, env);
  }
  return jsonResponse({ success: true }, 200, request, env);
}
