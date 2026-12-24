import type { PortfolioWorkItem } from '../../types/portfolio';
import {
  isConstrainedNetwork,
  preloadAndDecodeImage,
} from '../../test-landing/assetPreloader';
import {
  resolveCardThumbnailCandidates,
  warmVideoProviderConnection,
} from './portfolioMediaHelpers';

const YOUTUBE_ID_RE = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|watch\?v=))([a-zA-Z0-9_-]{11})/;
const DIRECT_VIDEO_RE = /\.(mp4|webm|mov|m4v)(\?.*)?$/i;
const SESSION_WARMED_KEY = 'cf_vid_portfolio_warmed_v1';

/** In-memory cache holding decoded 3-frame previews (URLs or canvas data URLs) per video ID. */
const threeFrameCache = new Map<string, string[]>();
const decodedUrlSet = new Set<string>();
let activeWarmPromise: Promise<void> | null = null;

const PORTFOLIO_CRITICAL_FONTS = [
  '400 1em "DM Serif Display"',
  '600 1em "Spectral"',
  '400 1em "Allo"',
  '500 1em "Allo"',
  '600 1em "Allo"',
  '700 1em "Allo"',
] as const;

const STUDIO_BACKDROPS = [
  '/assets/portfolio/studio-light-top-right.jpg',
  '/assets/portfolio/studio-light-bottom-left.jpg',
] as const;

/** Extracts an 11-character YouTube video ID from standard, short, embed, or shorts URLs. */
function extractYouTubeId(url?: string): string | null {
  if (!url) return null;
  const match = url.match(YOUTUBE_ID_RE);
  return match?.[1] ?? null;
}

/** Returns the 3 cached frame URLs/data-URLs for a given video work ID, if warmed. */
export function getCachedVideoFrames(workId: string): string[] | undefined {
  return threeFrameCache.get(workId);
}

/** Returns true if a poster/image URL has already been decoded into RAM during warm-up. */
export function isImageDecodedInCache(url: string): boolean {
  return decodedUrlSet.has(url);
}

async function decodeAndTrack(url: string, timeoutMs = 2400): Promise<void> {
  if (!url || decodedUrlSet.has(url)) return;
  await preloadAndDecodeImage(url, timeoutMs);
  decodedUrlSet.add(url);
}

/**
 * Extracts and caches 3 real evenly spaced video frames (12%, 48%, 82%) from a direct
 * CORS-enabled MP4/WebM URL using a muted offscreen video + canvas.
 */
async function captureDirectVideoThreeFrames(
  videoUrl: string,
  timeoutMs = 2600,
): Promise<string[]> {
  if (typeof document === 'undefined') return [];

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';

    const frames: string[] = [];
    const ratios = [0.12, 0.48, 0.82];
    let step = 0;
    let settled = false;

    const cleanup = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeEventListener('loadedmetadata', onMeta);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      video.pause();
      video.removeAttribute('src');
      video.load();
      resolve(frames);
    };

    const timer = window.setTimeout(cleanup, timeoutMs);

    const seekNext = () => {
      if (step >= ratios.length || !Number.isFinite(video.duration) || video.duration <= 0) {
        cleanup();
        return;
      }
      try {
        video.currentTime = Math.max(0.05, video.duration * ratios[step]);
      } catch {
        cleanup();
      }
    };

    const onMeta = () => {
      seekNext();
    };

    const onSeeked = () => {
      try {
        const w = Math.min(480, video.videoWidth || 480);
        const h = Math.round(w * ((video.videoHeight || 270) / (video.videoWidth || 480)));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          frames.push(canvas.toDataURL('image/jpeg', 0.72));
        }
      } catch {
        // Ignore tainted-canvas security errors on cross-origin videos without CORS headers.
        cleanup();
        return;
      }
      step += 1;
      seekNext();
    };

    const onError = () => cleanup();

    video.addEventListener('loadedmetadata', onMeta);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('error', onError);
    video.src = videoUrl;
  });
}

/**
 * Warms 3 real frames per video work:
 * - YouTube: preloads & decodes i.ytimg.com/vi/{id}/1.jpg, 2.jpg, 3.jpg alongside primary poster.
 * - Direct MP4/WebM: seeks offscreen video to 12% / 48% / 82% and caches JPEG data URLs.
 * - Drive/Other: warms primary & fallback thumbnail variants into RAM.
 */
async function warmThreeFramesForWork(
  work: PortfolioWorkItem,
  timeoutMs: number,
): Promise<void> {
  if (threeFrameCache.has(work.id)) return;

  const ytId = extractYouTubeId(work.mediaUrl) || extractYouTubeId(work.embedUrl);
  if (ytId) {
    const frameUrls = [
      `https://i.ytimg.com/vi/${ytId}/1.jpg`,
      `https://i.ytimg.com/vi/${ytId}/2.jpg`,
      `https://i.ytimg.com/vi/${ytId}/3.jpg`,
    ];
    threeFrameCache.set(work.id, frameUrls);
    await Promise.allSettled(frameUrls.map((u) => decodeAndTrack(u, timeoutMs)));
    return;
  }

  if (DIRECT_VIDEO_RE.test(work.mediaUrl || '')) {
    const captured = await captureDirectVideoThreeFrames(work.mediaUrl, timeoutMs);
    if (captured.length > 0) {
      threeFrameCache.set(work.id, captured);
    }
    return;
  }

  // Fallback for Drive/non-CORS embeds: warm poster tiers (fast + sharp) into decoded bitmap cache.
  if (work.thumbnailUrl) {
    const [primary, fallback] = resolveCardThumbnailCandidates(work.thumbnailUrl, true);
    const urls = [primary, fallback].filter(Boolean);
    threeFrameCache.set(work.id, urls);
    await Promise.allSettled(urls.map((u) => decodeAndTrack(u, timeoutMs)));
  }
}

/** Preloads Spectral + Allo font faces so headings and UI never shift or repaint late. */
function warmPortfolioFonts(timeoutMs: number): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return Promise.resolve();
  }
  const load = Promise.allSettled(
    PORTFOLIO_CRITICAL_FONTS.map((face) => document.fonts.load(face)),
  ).then(() => undefined);
  const cap = new Promise<void>((resolve) => {
    window.setTimeout(resolve, timeoutMs);
  });
  return Promise.race([load, cap]);
}

/** Marks the portfolio cache key in sessionStorage so revisits know assets were already warmed. */
function markSessionWarmed(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_WARMED_KEY, '1');
    }
  } catch {
    // Ignore restricted storage contexts.
  }
}

function injectHighPriorityImagePreload(url: string): void {
  if (typeof document === 'undefined' || !url || decodedUrlSet.has(url)) return;
  try {
    const existing = document.head.querySelector(`link[rel="preload"][as="image"][href="${CSS.escape(url)}"]`);
    if (existing) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = url;
    link.setAttribute('fetchpriority', 'high');
    document.head.appendChild(link);
  } catch {
    // Ignore invalid CSS.escape / DOM errors.
  }
}

/**
 * Full Video Portfolio warm-up pipeline executed while the MP4 IntroLoader plays as a buffer:
 * pre-warms fonts, studio backdrops, profile photo, client avatars, embed origins, posters, and 3 frames/video.
 */
export function warmPortfolioVideoBuffers(
  works: PortfolioWorkItem[],
  profileImageUrl: string,
  maxWaitMs = 3200,
  clientAvatarUrls: string[] = [],
): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (activeWarmPromise) return activeWarmPromise;

  const uniqueClientAvatars = Array.from(new Set(clientAvatarUrls.filter(Boolean)));
  if (profileImageUrl) injectHighPriorityImagePreload(profileImageUrl);
  for (const avatarUrl of uniqueClientAvatars) {
    injectHighPriorityImagePreload(avatarUrl);
  }

  const videoWorks = works.filter(
    (w) => w.mediaType !== 'image' && (w.mediaType as string) !== 'link',
  );

  // Preconnect video embed providers immediately while loader buffer runs.
  for (const w of videoWorks) {
    if (w.embedUrl) warmVideoProviderConnection(w.embedUrl);
  }

  const constrained = isConstrainedNetwork();
  const perAssetTimeout = constrained ? 1800 : 2500;

  const posterUrls = videoWorks
    .map((w) => resolveCardThumbnailCandidates(w.thumbnailUrl, true)[0])
    .filter(Boolean);

  const coreTasks: Promise<unknown>[] = [
    ...(profileImageUrl ? [decodeAndTrack(profileImageUrl, perAssetTimeout)] : []),
    ...uniqueClientAvatars.map((url) => decodeAndTrack(url, perAssetTimeout)),
    warmPortfolioFonts(maxWaitMs),
    ...STUDIO_BACKDROPS.map((url) => decodeAndTrack(url, perAssetTimeout)),
    ...posterUrls.map((url) => decodeAndTrack(url, perAssetTimeout)),
  ];

  // Warm 3 frames per video (capped to first 6 on constrained networks to save bandwidth).
  const frameTargets = constrained ? videoWorks.slice(0, 4) : videoWorks.slice(0, 8);
  const frameTasks = frameTargets.map((w) => warmThreeFramesForWork(w, perAssetTimeout));

  const work = Promise.allSettled([...coreTasks, ...frameTasks]).then(() => {
    markSessionWarmed();
  });

  const cap = new Promise<void>((resolve) => {
    window.setTimeout(resolve, maxWaitMs);
  });

  activeWarmPromise = Promise.race([work, cap]);
  return activeWarmPromise;
}
