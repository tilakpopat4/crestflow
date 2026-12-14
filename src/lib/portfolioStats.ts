import { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { PortfolioStatsSummary, PortfolioWeeklyStatsBucket } from '../types/portfolio';
import { fetchPortfolioApiWithAuth } from './portfolioApi';
import { isDirectFirestoreFallbackAllowed, isProductionSiteOrigin } from './portfolioParity';
import { safeReadJson } from './safeJson';

interface RawPortfolioStatsResponse {
  success?: boolean;
  buckets?: PortfolioWeeklyStatsBucket[];
  totalViews?: number;
  totalSubmissions?: number;
  thisWeekViews?: number;
  thisWeekSubmissions?: number;
  currentWeekKey?: string;
}

/**
 * Computes the UTC ISO-8601 week key (e.g. "2026-W50") matching worker/routes/portfolioStats.ts.
 */
export function getCurrentIsoWeekKey(ts = Date.now()): string {
  const d = new Date(ts);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/**
 * Aggregates weekly buckets into a normalized PortfolioStatsSummary with safe numeric totals.
 */
export function summarizePortfolioStats(
  buckets: PortfolioWeeklyStatsBucket[],
  overrides: Partial<Omit<PortfolioStatsSummary, 'buckets'>> = {},
): PortfolioStatsSummary {
  const normalized = (Array.isArray(buckets) ? buckets : [])
    .map((b) => ({
      weekKey: String(b?.weekKey || ''),
      views: Math.max(0, Number(b?.views || 0)),
      submissions: Math.max(0, Number(b?.submissions || 0)),
    }))
    .filter((b) => b.weekKey.length > 0)
    .sort((a, b) => b.weekKey.localeCompare(a.weekKey));

  const currentWeekKey = overrides.currentWeekKey || getCurrentIsoWeekKey();
  const currentBucket = normalized.find((b) => b.weekKey === currentWeekKey);
  const summedViews = normalized.reduce((sum, b) => sum + b.views, 0);
  const summedSubmissions = normalized.reduce((sum, b) => sum + b.submissions, 0);

  return {
    buckets: normalized.slice(0, 8),
    totalViews: typeof overrides.totalViews === 'number' ? Math.max(0, overrides.totalViews) : summedViews,
    totalSubmissions:
      typeof overrides.totalSubmissions === 'number' ? Math.max(0, overrides.totalSubmissions) : summedSubmissions,
    thisWeekViews:
      typeof overrides.thisWeekViews === 'number' ? Math.max(0, overrides.thisWeekViews) : currentBucket?.views || 0,
    thisWeekSubmissions:
      typeof overrides.thisWeekSubmissions === 'number'
        ? Math.max(0, overrides.thisWeekSubmissions)
        : currentBucket?.submissions || 0,
    currentWeekKey,
  };
}

/**
 * Reads owner portfolio visit stats directly from Firestore `portfolioStats/{uid}` in local/preview fallback mode.
 */
async function loadOwnerPortfolioStatsFromFirestore(user: User): Promise<PortfolioStatsSummary> {
  try {
    const snap = await getDoc(doc(db, 'portfolioStats', user.uid));
    if (!snap.exists()) return summarizePortfolioStats([]);
    const data = snap.data() as { weeks?: Record<string, { views?: number; submissions?: number }> };
    const buckets: PortfolioWeeklyStatsBucket[] = Object.entries(data?.weeks || {}).map(([weekKey, v]) => ({
      weekKey,
      views: Number(v?.views || 0),
      submissions: Number(v?.submissions || 0),
    }));
    return summarizePortfolioStats(buckets);
  } catch {
    return summarizePortfolioStats([]);
  }
}

/**
 * Loads the authenticated owner's portfolio visit & request stats with 401 token refresh
 * and preview-only Firestore fallback when `/api/portfolio/stats` is unavailable locally.
 */
export async function loadOwnerPortfolioStats(user: User): Promise<PortfolioStatsSummary> {
  try {
    const res = await fetchPortfolioApiWithAuth(user, '/api/portfolio/stats');
    const json = await safeReadJson<RawPortfolioStatsResponse>(res);
    if (res.ok && json?.success) {
      return summarizePortfolioStats(Array.isArray(json.buckets) ? json.buckets : [], {
        totalViews: typeof json.totalViews === 'number' ? json.totalViews : undefined,
        totalSubmissions: typeof json.totalSubmissions === 'number' ? json.totalSubmissions : undefined,
        thisWeekViews: typeof json.thisWeekViews === 'number' ? json.thisWeekViews : undefined,
        thisWeekSubmissions: typeof json.thisWeekSubmissions === 'number' ? json.thisWeekSubmissions : undefined,
        currentWeekKey: typeof json.currentWeekKey === 'string' ? json.currentWeekKey : undefined,
      });
    }
    if (!isDirectFirestoreFallbackAllowed(res.status)) {
      return summarizePortfolioStats([]);
    }
  } catch {
    if (isProductionSiteOrigin()) {
      return summarizePortfolioStats([]);
    }
  }

  return loadOwnerPortfolioStatsFromFirestore(user);
}
