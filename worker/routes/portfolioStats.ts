import { Env } from '../types';
import { jsonResponse } from './subscription';
import {
  buildFirestoreDocumentsBase,
  fromFirestoreValue,
  getGoogleAccessToken,
  parseServiceAccount,
  resolveFirestoreDatabaseId,
  toFirestoreValue,
} from '../firestore';
import { requirePaidSubscription } from '../entitlements';

export interface WorkerExecutionContext {
  waitUntil?: (promise: Promise<unknown>) => void;
}

/**
 * Computes the UTC ISO-8601 week key (e.g. "2026-W50") for a timestamp.
 */
export function getIsoWeekKey(ts = Date.now()): string {
  const d = new Date(ts);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/**
 * Increments the weekly portfolio view or submission counter in Firestore `portfolioStats/{uid}`.
 */
export async function incrementPortfolioStat(
  creds: ReturnType<typeof parseServiceAccount>,
  token: string,
  uid: string,
  field: 'views' | 'submissions',
  databaseId = '(default)',
): Promise<void> {
  if (!uid) return;
  try {
    const url = `${buildFirestoreDocumentsBase(creds.project_id, databaseId)}/portfolioStats/${encodeURIComponent(uid)}`;
    const existingRes = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const weeks: Record<string, { views: number; submissions: number }> = {};
    if (existingRes.ok) {
      const doc = (await existingRes.json()) as { fields?: Record<string, any> };
      const parsed = doc.fields?.weeks ? fromFirestoreValue(doc.fields.weeks) : {};
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed as Record<string, any>)) {
          weeks[k] = {
            views: Number(v?.views || 0),
            submissions: Number(v?.submissions || 0),
          };
        }
      }
    }
    const wk = getIsoWeekKey();
    const cur = weeks[wk] || { views: 0, submissions: 0 };
    weeks[wk] = {
      views: Number(cur.views || 0) + (field === 'views' ? 1 : 0),
      submissions: Number(cur.submissions || 0) + (field === 'submissions' ? 1 : 0),
    };
    const patchRes = await fetch(url, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          userId: toFirestoreValue(uid),
          weeks: toFirestoreValue(weeks),
          updatedAt: toFirestoreValue(Date.now()),
        },
      }),
    });
    if (!patchRes.ok) {
      console.error('[PortfolioStats] Failed to persist increment:', patchRes.status);
    }
  } catch (err: any) {
    console.error('[PortfolioStats] Error incrementing stat:', err?.message || err);
  }
}

/**
 * Ensures portfolio stat increments survive Worker response completion via ctx.waitUntil when available,
 * or awaits directly when no ExecutionContext is provided.
 */
export async function schedulePortfolioStatIncrement(
  ctx: WorkerExecutionContext | undefined,
  creds: ReturnType<typeof parseServiceAccount>,
  token: string,
  uid: string,
  field: 'views' | 'submissions',
  databaseId = '(default)',
): Promise<void> {
  const task = incrementPortfolioStat(creds, token, uid, field, databaseId);
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(task);
    return;
  }
  await task;
}

/**
 * GET /api/portfolio/stats
 * Owner-only weekly & total views and submissions summary with no-store freshness.
 */
export async function handleGetPortfolioStats(request: Request, env: Env): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;

  const creds = gate.creds;
  const token = await getGoogleAccessToken(creds);
  const databaseId = resolveFirestoreDatabaseId(env);
  const currentWeekKey = getIsoWeekKey();
  const noStoreHeaders = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Pragma: 'no-cache',
  };

  const url = `${buildFirestoreDocumentsBase(creds.project_id, databaseId)}/portfolioStats/${encodeURIComponent(gate.user.uid)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    return jsonResponse(
      {
        success: true,
        buckets: [],
        totalViews: 0,
        totalSubmissions: 0,
        thisWeekViews: 0,
        thisWeekSubmissions: 0,
        currentWeekKey,
      },
      200,
      request,
      env,
      noStoreHeaders,
    );
  }

  const doc = (await res.json()) as { fields?: Record<string, any> };
  const weeks = doc.fields?.weeks ? fromFirestoreValue(doc.fields.weeks) : {};
  const allBuckets = Object.entries(weeks || {})
    .map(([weekKey, v]: [string, any]) => ({
      weekKey,
      views: Number(v?.views || 0),
      submissions: Number(v?.submissions || 0),
    }))
    .sort((a, b) => b.weekKey.localeCompare(a.weekKey));

  const totalViews = allBuckets.reduce((sum, b) => sum + b.views, 0);
  const totalSubmissions = allBuckets.reduce((sum, b) => sum + b.submissions, 0);
  const thisWeek = allBuckets.find((b) => b.weekKey === currentWeekKey);
  const buckets = allBuckets.slice(0, 8);

  return jsonResponse(
    {
      success: true,
      buckets,
      totalViews,
      totalSubmissions,
      thisWeekViews: thisWeek?.views || 0,
      thisWeekSubmissions: thisWeek?.submissions || 0,
      currentWeekKey,
    },
    200,
    request,
    env,
    noStoreHeaders,
  );
}
