import { Env } from '../types';
import { jsonResponse } from './subscription';
import {
  buildFirestoreDocumentsBase,
  fromFirestoreValue,
  getGoogleAccessToken,
  parseServiceAccount,
  resolveFirestoreDatabaseId,
} from '../firestore';
import { getEntitlementFromFirestore, requirePaidSubscription, resolveEffectiveStatus } from '../entitlements';
import { INACTIVE_REQUEST_PAUSE_DAYS } from '../../src/shared/pricing';
import { parsePortfolioMediaUrl, sanitizeExternalHttpsUrl } from '../../src/shared/portfolioEmbeds';
import { resolvePortfolioAccentColor } from '../../src/shared/portfolioSanitize';
import { validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { extractInstagramHandle, extractInstagramOgImageUrl, normalizeInstagramUrl, resolveClientAvatarUrl } from '../../src/shared/avatarUtils';
import { PortfolioTestimonial, PortfolioWorkItem, PublicPortfolioProfile } from '../../src/types/portfolio';
import { handlePublicPortfolioSubmit } from './publicPortfolioSubmit';
import { handleGetOwnerPortfolio, handleSaveOwnerPortfolio, handleSaveOwnerWork, handleDeleteOwnerWork } from './portfolioOwner';
import { handleGetPublicPortfolioAvatar, handleSyncPortfolioAvatar } from './publicPortfolioAvatar';
import {
  handleGetPortfolioStats,
  incrementPortfolioStat,
  schedulePortfolioStatIncrement,
  WorkerExecutionContext,
} from './portfolioStats';

export { handleGetPortfolioStats, incrementPortfolioStat };

function projectWhitelistedProfile(raw: Record<string, any>, handle: string): PublicPortfolioProfile {
  const showContact = raw.showContactButton === true;
  return {
    userId: String(raw.userId || ''),
    username: String(raw.username || handle),
    isPublished: raw.isPublished === true,
    searchIndexable: raw.searchIndexable === true,
    themePreset: 'studio_dark',
    accentColor: resolvePortfolioAccentColor(raw.accentColor),
    portfolioCategory:
      raw.portfolioCategory === 'video' ||
      raw.portfolioCategory === 'design' ||
      raw.portfolioCategory === 'code' ||
      raw.portfolioCategory === 'studio' ||
      raw.portfolioCategory === 'unicorn'
        ? raw.portfolioCategory
        : undefined,
    name: String(raw.name || 'Freelancer'),
    jobTitle: String(raw.jobTitle || ''),
    headline: String(raw.headline || ''),
    bio: String(raw.bio || ''),
    aboutText: String(raw.aboutText || ''),
    heroQuote: typeof raw.heroQuote === 'string' ? raw.heroQuote : '',
    heroQuoteAuthor: typeof raw.heroQuoteAuthor === 'string' ? raw.heroQuoteAuthor : '',
    videoShowcaseTitle: typeof raw.videoShowcaseTitle === 'string' ? raw.videoShowcaseTitle.slice(0, 60) : '',
    videoShowcaseSubtitle: typeof raw.videoShowcaseSubtitle === 'string' ? raw.videoShowcaseSubtitle.slice(0, 140) : '',
    imageShowcaseTitle: typeof raw.imageShowcaseTitle === 'string' ? raw.imageShowcaseTitle.slice(0, 60) : '',
    imageShowcaseSubtitle: typeof raw.imageShowcaseSubtitle === 'string' ? raw.imageShowcaseSubtitle.slice(0, 140) : '',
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
    hashtags: Array.isArray(raw.hashtags) ? raw.hashtags.slice(0, 10) : [],
    featuredClients: Array.isArray(raw.featuredClients) ? raw.featuredClients.slice(0, 12) : [],
    socialLinks: raw.socialLinks && typeof raw.socialLinks === 'object' ? raw.socialLinks : {},
    sectionOrder: Array.isArray(raw.sectionOrder) ? raw.sectionOrder : ['works', 'testimonials'],
    showWorks: raw.showWorks !== false,
    showTestimonials: raw.showTestimonials !== false,
    updatedAt: Number(raw.updatedAt || 0),
  };
}

/**
 * GET /api/public/portfolio/:username
 * Edge-cached public endpoint returning only whitelisted portfolio fields, published works, and approved reviews.
 * Resolves strictly by validated lowercase alphanumeric portfolio username.
 */
export async function handleGetPublicPortfolio(
  request: Request,
  env: Env,
  rawUsername: string,
  ctx?: WorkerExecutionContext,
): Promise<Response> {
  const check = validatePortfolioUsername(rawUsername);
  if (!check.valid) {
    return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);
  }

  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const token = await getGoogleAccessToken(creds);
  const databaseId = resolveFirestoreDatabaseId(env);
  const base = buildFirestoreDocumentsBase(creds.project_id, databaseId);
  const handle = check.handle;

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
  const [worksRes, reviewsRes, clientsRes, ent] = await Promise.all([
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
    fetch(`${base}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'clients' }],
          where: {
            fieldFilter: { field: { fieldPath: 'userId' }, op: 'EQUAL', value: { stringValue: profile.userId } },
          },
          limit: 50,
        },
      }),
    }).catch(() => null),
    getEntitlementFromFirestore(creds, profile.userId, databaseId).catch(() => null),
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

  const boardClients: Array<{ id: string; name: string; subtitle?: string; workSummary?: string; avatarUrl?: string; socialUrl?: string }> = [];
  const clientAvatarByKey = new Map<string, string>();
  const clientSocialByKey = new Map<string, string>();
  if (clientsRes?.ok) {
    const cJson = (await clientsRes.json()) as Array<{ document?: { name: string; fields?: Record<string, any> } }>;
    for (const row of cJson) {
      if (!row.document?.fields) continue;
      const item: Record<string, any> = {};
      for (const [k, v] of Object.entries(row.document.fields)) item[k] = fromFirestoreValue(v);
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (!name) continue;
      const rawInsta = typeof item.instagram === 'string' ? item.instagram : undefined;
      const socialUrl = normalizeInstagramUrl(rawInsta) || sanitizeExternalHttpsUrl(rawInsta || '');
      const avatarUrl = resolveClientAvatarUrl({
        logoUrl: typeof item.logoUrl === 'string' ? item.logoUrl : undefined,
        instagram: socialUrl || rawInsta,
        email: typeof item.email === 'string' ? item.email : undefined,
      });
      const normKey = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
      if (normKey && avatarUrl && !clientAvatarByKey.has(normKey)) {
        clientAvatarByKey.set(normKey, avatarUrl);
      }
      if (normKey && socialUrl && !clientSocialByKey.has(normKey)) {
        clientSocialByKey.set(normKey, socialUrl);
      }
      boardClients.push({
        id: row.document.name.split('/').pop() || String(item.id || normKey),
        name,
        subtitle: typeof item.clientFrom === 'string' && item.clientFrom ? `Since ${item.clientFrom}` : 'Client',
        workSummary: typeof item.workExperience === 'string' && item.workExperience.trim() ? item.workExperience.trim() : 'Dashboard Client',
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(socialUrl ? { socialUrl } : {}),
      });
    }
  }

  if (Array.isArray(profile.featuredClients) && profile.featuredClients.length > 0) {
    profile.featuredClients = profile.featuredClients.map((fc: any) => {
      const normKey = typeof fc?.name === 'string' ? fc.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '') : '';
      const resolvedSocial =
        (typeof fc?.socialUrl === 'string' && (normalizeInstagramUrl(fc.socialUrl) || sanitizeExternalHttpsUrl(fc.socialUrl))) ||
        (normKey ? clientSocialByKey.get(normKey) : undefined);
      const resolvedAvatar =
        (typeof fc?.avatarUrl === 'string' && fc.avatarUrl.trim()) ||
        resolveClientAvatarUrl({
          instagram: resolvedSocial,
          email: typeof fc?.email === 'string' ? fc.email : undefined,
        }) ||
        (normKey ? clientAvatarByKey.get(normKey) : undefined);
      return {
        ...fc,
        ...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : {}),
        ...(resolvedSocial ? { socialUrl: resolvedSocial } : {}),
      };
    });
  }

  let acceptingRequests = true;
  let expiryGraceActive = false;
  const effective = resolveEffectiveStatus(ent);
  if (
    effective === 'trialing' ||
    effective === 'none' ||
    effective === 'expired' ||
    effective === 'suspended' ||
    ent?.plan === 'pro_trial' ||
    ent?.billingCycle === 'trial'
  ) {
    return jsonResponse({ error: '404 Error — Portfolio unavailable or plan expired' }, 404, request, env);
  }

  await schedulePortfolioStatIncrement(ctx, creds, token, profile.userId, 'views', databaseId);

  const res = jsonResponse(
    {
      success: true,
      profile,
      works,
      testimonials,
      ...(boardClients.length > 0 ? { boardClients } : {}),
      acceptingRequests,
      expiryGraceActive,
      turnstileSiteKey: (env.VITE_TURNSTILE_SITE_KEY || '').trim() || undefined,
      firebaseProjectId: creds.project_id,
      firebaseDatabaseId: databaseId,
    },
    200,
    request,
    env,
    {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
    },
  );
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

const IG_AVATAR_CACHE_TTL_SEC = 60 * 60 * 24 * 7; // 7 days (bytes cached on CF edge)

function buildAvatarImageResponse(
  body: ArrayBuffer,
  contentType: string,
  source: 'direct' | 'unavatar' | 'cache',
): Response {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': `public, max-age=${IG_AVATAR_CACHE_TTL_SEC}`,
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'X-Avatar-Source': source,
    },
  });
}

export async function fetchInstagramAvatarBytes(
  handle: string,
  env: Env,
): Promise<{ body: ArrayBuffer; contentType: string; source: 'direct' | 'unavatar' } | { status: string }> {
  let ogImg: string | undefined;
  let lastPageStatus = 0;

  try {
    for (const ua of ['facebookexternalhit/1.1', 'WhatsApp/2.23.20.0', 'Mozilla/5.0']) {
      const pageRes = await fetch(`https://www.instagram.com/${encodeURIComponent(handle)}/`, {
        headers: { 'User-Agent': ua },
        redirect: 'follow',
      });
      lastPageStatus = pageRes.status;
      if (!pageRes.ok) continue;
      const html = await pageRes.text();
      ogImg = extractInstagramOgImageUrl(html);
      if (ogImg) break;
    }
    if (ogImg) {
      const imgRes = await fetch(ogImg, { headers: { 'User-Agent': 'facebookexternalhit/1.1' } });
      const contentType = (imgRes.headers.get('content-type') || '').toLowerCase();
      if (imgRes.ok && contentType.startsWith('image/')) {
        return { body: await imgRes.arrayBuffer(), contentType, source: 'direct' };
      }
    }
  } catch {
    // Fall through to unavatar.io backup below.
  }

  // Backup: unavatar.io (free tier: 25 uncached/day anon, 50/day with UNAVATAR_API_KEY).
  try {
    const headers: Record<string, string> = {};
    const apiKey = (env.UNAVATAR_API_KEY || '').trim();
    const uaUrl = new URL(`https://unavatar.io/instagram/${encodeURIComponent(handle)}`);
    uaUrl.searchParams.set('fallback', 'false');
    if (apiKey) {
      if (apiKey.startsWith('pk_')) uaUrl.searchParams.set('token', apiKey);
      else headers['x-api-key'] = apiKey;
    }

    const uaRes = await fetch(uaUrl.toString(), { headers, redirect: 'follow' });
    const contentType = (uaRes.headers.get('content-type') || '').toLowerCase();
    if (uaRes.ok && contentType.startsWith('image/')) {
      return { body: await uaRes.arrayBuffer(), contentType, source: 'unavatar' };
    }
    return { status: `no-og:${lastPageStatus};ua:${uaRes.status}` };
  } catch {
    return { status: `no-og:${lastPageStatus};ua:err` };
  }
}

/**
 * Dispatcher for all public & authenticated portfolio endpoints.
 */
export async function handlePortfolioRoutes(
  request: Request,
  env: Env,
  url: URL,
  ctx?: WorkerExecutionContext,
): Promise<Response | null> {
  if (url.pathname === '/api/public/instagram-avatar' && request.method === 'GET') {
    const handle = extractInstagramHandle(url.searchParams.get('handle') || '');
    if (!handle) return jsonResponse({ error: 'Invalid Instagram handle' }, 400, request, env);

    const cache =
      typeof caches !== 'undefined' ? (caches as unknown as { default?: Cache }).default : undefined;
    const cacheKey = new Request(
      `https://avatar-cache.crestflow.space/instagram/${encodeURIComponent(handle)}`,
    );

    if (cache) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const cachedBytes = await cached.arrayBuffer();
        const cachedType = cached.headers.get('content-type') || 'image/jpeg';
        return buildAvatarImageResponse(cachedBytes, cachedType, 'cache');
      }
    }

    const result = await fetchInstagramAvatarBytes(handle, env);
    if ('status' in result) {
      return new Response(null, {
        status: 404,
        headers: {
          'X-Avatar-Status': result.status,
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    const response = buildAvatarImageResponse(result.body, result.contentType, result.source);
    if (cache) {
      const cachePut = cache.put(cacheKey, response.clone()).catch(() => undefined);
      if (ctx?.waitUntil) ctx.waitUntil(cachePut);
      else await cachePut;
    }
    return response;
  }
  const avatarMatch = url.pathname.match(/^\/api\/public\/portfolio\/([a-zA-Z0-9_-]+)\/avatar$/);
  if (avatarMatch && request.method === 'GET') return handleGetPublicPortfolioAvatar(request, env, avatarMatch[1]);
  const submitMatch = url.pathname.match(/^\/api\/public\/portfolio\/([a-zA-Z0-9_-]+)\/submit$/);
  if (submitMatch && request.method === 'POST') return handlePublicPortfolioSubmit(request, env, submitMatch[1], ctx);
  const getMatch = url.pathname.match(/^\/api\/public\/portfolio\/([a-zA-Z0-9_-]+)$/);
  if (getMatch && request.method === 'GET') return handleGetPublicPortfolio(request, env, getMatch[1], ctx);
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
