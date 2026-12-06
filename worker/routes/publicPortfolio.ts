import { Env } from '../types';
import { jsonResponse } from './subscription';
import { parseServiceAccount, getGoogleAccessToken, fromFirestoreValue, toFirestoreValue } from '../firestore';
import { getEntitlementFromFirestore, requirePaidSubscription, resolveEffectiveStatus } from '../entitlements';
import { INACTIVE_REQUEST_PAUSE_DAYS } from '../../src/shared/pricing';
import { parsePortfolioMediaUrl } from '../../src/shared/portfolioEmbeds';
import { validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { PortfolioTestimonial, PortfolioWorkItem, PublicPortfolioProfile } from '../../src/types/portfolio';
import { handlePublicPortfolioSubmit } from './publicPortfolioSubmit';
import { handleGetOwnerPortfolio, handleSaveOwnerPortfolio, handleSaveOwnerWork, handleDeleteOwnerWork } from './portfolioOwner';
import { handleGetPublicPortfolioAvatar, handleSyncPortfolioAvatar } from './publicPortfolioAvatar';

function getIsoWeekKey(ts = Date.now()): string {
  const d = new Date(ts);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export async function incrementPortfolioStat(
  creds: ReturnType<typeof parseServiceAccount>,
  token: string,
  uid: string,
  field: 'views' | 'submissions',
): Promise<void> {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents/portfolioStats/${encodeURIComponent(uid)}`;
    const existingRes = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const weeks: Record<string, { views: number; submissions: number }> = {};
    if (existingRes.ok) {
      const doc = (await existingRes.json()) as { fields?: Record<string, any> };
      const parsed = doc.fields?.weeks ? fromFirestoreValue(doc.fields.weeks) : {};
      if (parsed && typeof parsed === 'object') Object.assign(weeks, parsed);
    }
    const wk = getIsoWeekKey();
    const cur = weeks[wk] || { views: 0, submissions: 0 };
    weeks[wk] = { views: cur.views + (field === 'views' ? 1 : 0), submissions: cur.submissions + (field === 'submissions' ? 1 : 0) };
    await fetch(url, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { userId: toFirestoreValue(uid), weeks: toFirestoreValue(weeks), updatedAt: toFirestoreValue(Date.now()) } }),
    });
  } catch {}
}

function projectWhitelistedProfile(raw: Record<string, any>, handle: string): PublicPortfolioProfile {
  const showContact = raw.showContactButton === true;
  return {
    userId: String(raw.userId || ''),
    username: String(raw.username || handle),
    isPublished: raw.isPublished === true,
    searchIndexable: raw.searchIndexable === true,
    themePreset: 'studio_dark',
    accentColor: '#2563EB',
    name: String(raw.name || 'Freelancer'),
    jobTitle: String(raw.jobTitle || ''),
    headline: String(raw.headline || ''),
    bio: String(raw.bio || ''),
    aboutText: String(raw.aboutText || ''),
    availability: raw.availability === 'limited' || raw.availability === 'closed' ? raw.availability : 'open',
    responseTimeText: String(raw.responseTimeText || 'within 24 hours'),
    location: typeof raw.location === 'string' ? raw.location : '',
    freelanceStartDate: typeof raw.freelanceStartDate === 'string' ? raw.freelanceStartDate : '',
    coverImageUrl: typeof raw.coverImageUrl === 'string' ? raw.coverImageUrl : '',
    photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : '',
    ctaLabel: raw.ctaLabel || 'Work with me',
    showContactButton: showContact,
    publicContactEmail: showContact && typeof raw.publicContactEmail === 'string' ? raw.publicContactEmail : undefined,
    publicWhatsApp: showContact && typeof raw.publicWhatsApp === 'string' ? raw.publicWhatsApp : undefined,
    services: Array.isArray(raw.services) ? raw.services.slice(0, 12) : [],
    skills: Array.isArray(raw.skills) ? raw.skills.slice(0, 20) : [],
    highlights: Array.isArray(raw.highlights) ? raw.highlights.slice(0, 8) : [],
    socialLinks: raw.socialLinks && typeof raw.socialLinks === 'object' ? raw.socialLinks : {},
    sectionOrder: Array.isArray(raw.sectionOrder) ? raw.sectionOrder : ['works', 'testimonials'],
    showWorks: raw.showWorks !== false,
    showTestimonials: raw.showTestimonials !== false,
    updatedAt: Number(raw.updatedAt || 0),
  };
}

export async function resolveHandleByPortfolioId(
  base: string,
  token: string,
  portfolioId: string,
): Promise<string | null> {
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(portfolioId)) return null;
  const linkRes = await fetch(`${base}/portfolioLinks/${encodeURIComponent(portfolioId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!linkRes.ok) return null;
  const linkDoc = (await linkRes.json()) as { fields?: Record<string, any> };
  const handle = linkDoc.fields?.handle ? String(fromFirestoreValue(linkDoc.fields.handle)) : '';
  return handle || null;
}

/**
 * GET /api/public/portfolio/:portfolioId
 * Edge-cached public endpoint returning only whitelisted portfolio fields, published works, and approved reviews.
 * Requires an unguessable portfolioId so usernames cannot be enumerated.
 */
export async function handleGetPublicPortfolio(request: Request, env: Env, rawPortfolioId: string): Promise<Response> {
  const portfolioId = rawPortfolioId.trim();
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(portfolioId)) {
    return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);
  }

  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const token = await getGoogleAccessToken(creds);
  const base = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents`;

  const handle = await resolveHandleByPortfolioId(base, token, portfolioId);
  if (!handle) return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);

  const profRes = await fetch(`${base}/publicProfiles/${encodeURIComponent(handle)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!profRes.ok) return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);
  const profDoc = (await profRes.json()) as { fields?: Record<string, any> };
  if (!profDoc.fields) return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);

  const raw: Record<string, any> = {};
  for (const [k, v] of Object.entries(profDoc.fields)) raw[k] = fromFirestoreValue(v);
  if (raw.isPublished !== true) return jsonResponse({ error: 'Portfolio is not published' }, 404, request, env);

  const profile = projectWhitelistedProfile(raw, handle);
  const [worksRes, reviewsRes, ent] = await Promise.all([
    fetch(`${base}/publicProfiles/${encodeURIComponent(handle)}/works?pageSize=100`, { headers: { Authorization: `Bearer ${token}` } }),
    fetch(`${base}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'reviews' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                { fieldFilter: { field: { fieldPath: 'userId' }, op: 'EQUAL', value: { stringValue: profile.userId } } },
                { fieldFilter: { field: { fieldPath: 'isApproved' }, op: 'EQUAL', value: { booleanValue: true } } },
              ],
            },
          },
          limit: 20,
        },
      }),
    }),
    getEntitlementFromFirestore(creds, profile.userId).catch(() => null),
  ]);

  const works: PortfolioWorkItem[] = [];
  if (worksRes.ok) {
    const wJson = (await worksRes.json()) as { documents?: Array<{ fields?: Record<string, any> }> };
    for (const d of wJson.documents || []) {
      if (!d.fields) continue;
      const item: Record<string, any> = {};
      for (const [k, v] of Object.entries(d.fields)) item[k] = fromFirestoreValue(v);
      if (item.status === 'published') works.push(item as PortfolioWorkItem);
    }
    works.sort((a, b) => Number(b.featured) - Number(a.featured) || (a.order ?? 0) - (b.order ?? 0));
  }

  const testimonials: PortfolioTestimonial[] = [];
  if (reviewsRes.ok) {
    const rJson = (await reviewsRes.json()) as Array<{ document?: { name: string; fields?: Record<string, any> } }>;
    for (const row of rJson) {
      if (!row.document?.fields) continue;
      const item: Record<string, any> = {};
      for (const [k, v] of Object.entries(row.document.fields)) item[k] = fromFirestoreValue(v);
      testimonials.push({
        id: row.document.name.split('/').pop() || String(item.id || ''),
        clientName: String(item.clientName || 'Client'),
        projectName: typeof item.projectName === 'string' ? item.projectName : undefined,
        rating: Number(item.rating || 5),
        feedbackText: String(item.feedbackText || ''),
        createdAt: Number(item.createdAt || 0),
      });
    }
  }

  let acceptingRequests = true;
  let expiryGraceActive = false;
  const effective = resolveEffectiveStatus(ent);
  if (effective === 'trialing' || effective === 'none' || ent?.plan === 'pro_trial' || ent?.billingCycle === 'trial') {
    return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);
  }
  if (effective === 'suspended') acceptingRequests = false;
  else if (effective === 'expired' && ent?.validUntil) {
    const expiredMs = Date.now() - new Date(ent.validUntil).getTime();
    if (expiredMs > INACTIVE_REQUEST_PAUSE_DAYS * 86400 * 1000) acceptingRequests = false;
    else expiryGraceActive = true;
  }

  void incrementPortfolioStat(creds, token, profile.userId, 'views');

  const res = jsonResponse({ success: true, profile, works, testimonials, acceptingRequests, expiryGraceActive }, 200, request, env);
  res.headers.set('Cache-Control', 'public, max-age=60, s-maxage=120');
  return res;
}

/**
 * POST /api/portfolio/work-metadata
 * Authenticated endpoint that resolves embed metadata & fetches thumbnails at SAVE time.
 */
export async function handleFetchPortfolioWorkMetadata(request: Request, env: Env): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => ({}))) as { mediaUrl?: string };
  const parsed = parsePortfolioMediaUrl(String(body.mediaUrl || ''));
  if (!parsed) {
    return jsonResponse({ error: 'Only YouTube, Vimeo, Google Drive preview, and allowlisted HTTPS image URLs are supported.' }, 400, request, env);
  }

  let mediaType = parsed.mediaType;
  let embedUrl = parsed.embedUrl;
  let thumbnailUrl = parsed.defaultThumbnailUrl;
  if (parsed.mediaType === 'vimeo' && parsed.videoId) {
    try {
      const oembed = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${parsed.videoId}`)}`);
      if (oembed.ok) {
        const j = (await oembed.json()) as { thumbnail_url?: string };
        if (j.thumbnail_url && j.thumbnail_url.startsWith('https://')) thumbnailUrl = j.thumbnail_url;
      }
    } catch {}
  } else if (parsed.mediaType === 'drive' && parsed.videoId) {
    try {
      const probe = await fetch(`https://drive.google.com/uc?export=view&id=${parsed.videoId}`, { method: 'HEAD', redirect: 'follow' });
      const ct = probe.headers.get('content-type') || '';
      if (probe.ok && ct.toLowerCase().startsWith('image/')) {
        mediaType = 'image';
        embedUrl = '';
        thumbnailUrl = `https://drive.google.com/thumbnail?id=${parsed.videoId}&sz=w1600`;
      }
    } catch {}
  }

  return jsonResponse({ success: true, ...parsed, mediaType, embedUrl, thumbnailUrl }, 200, request, env);
}

/**
 * GET /api/portfolio/stats
 * Owner-only weekly views & submissions summary.
 */
export async function handleGetPortfolioStats(request: Request, env: Env): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;

  const creds = gate.creds;
  const token = await getGoogleAccessToken(creds);
  const url = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents/portfolioStats/${encodeURIComponent(gate.user.uid)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return jsonResponse({ success: true, buckets: [] }, 200, request, env);
  const doc = (await res.json()) as { fields?: Record<string, any> };
  const weeks = doc.fields?.weeks ? fromFirestoreValue(doc.fields.weeks) : {};
  const buckets = Object.entries(weeks || {})
    .map(([weekKey, v]: [string, any]) => ({ weekKey, views: Number(v?.views || 0), submissions: Number(v?.submissions || 0) }))
    .sort((a, b) => b.weekKey.localeCompare(a.weekKey))
    .slice(0, 8);
  return jsonResponse({ success: true, buckets }, 200, request, env);
}

/**
 * Dispatcher for all public & authenticated portfolio endpoints.
 */
export async function handlePortfolioRoutes(request: Request, env: Env, url: URL): Promise<Response | null> {
  const avatarMatch = url.pathname.match(/^\/api\/public\/portfolio\/([a-zA-Z0-9_-]+)\/avatar$/);
  if (avatarMatch && request.method === 'GET') return handleGetPublicPortfolioAvatar(request, env, avatarMatch[1]);
  const submitMatch = url.pathname.match(/^\/api\/public\/portfolio\/([a-zA-Z0-9_-]+)\/submit$/);
  if (submitMatch && request.method === 'POST') return handlePublicPortfolioSubmit(request, env, submitMatch[1]);
  const getMatch = url.pathname.match(/^\/api\/public\/portfolio\/([a-zA-Z0-9_-]+)$/);
  if (getMatch && request.method === 'GET') return handleGetPublicPortfolio(request, env, getMatch[1]);
  if (url.pathname === '/api/portfolio/sync-avatar' && request.method === 'POST') return handleSyncPortfolioAvatar(request, env);
  if (url.pathname === '/api/portfolio/work-metadata' && request.method === 'POST') return handleFetchPortfolioWorkMetadata(request, env);
  if (url.pathname === '/api/portfolio/stats' && request.method === 'GET') return handleGetPortfolioStats(request, env);
  if (url.pathname === '/api/portfolio/me' && request.method === 'GET') return handleGetOwnerPortfolio(request, env, url);
  if (url.pathname === '/api/portfolio/me' && request.method === 'POST') return handleSaveOwnerPortfolio(request, env);
  if (url.pathname === '/api/portfolio/works' && request.method === 'POST') return handleSaveOwnerWork(request, env);
  const delWorkMatch = url.pathname.match(/^\/api\/portfolio\/works\/([a-zA-Z0-9_-]+)$/);
  if (delWorkMatch && request.method === 'DELETE') return handleDeleteOwnerWork(request, env, url, delWorkMatch[1]);
  return null;
}
