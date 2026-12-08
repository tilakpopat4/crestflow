import { Env } from '../types';
import { jsonResponse } from './subscription';
import { requirePaidSubscription } from '../entitlements';
import {
  buildFirestoreDocumentsBase,
  fromFirestoreValue,
  getGoogleAccessToken,
  parseServiceAccount,
  resolveFirestoreDatabaseId,
  setFirestoreDoc,
} from '../firestore';
import { isAllowedImageUrl } from '../../src/shared/portfolioEmbeds';
import { buildCanonicalPortfolioDoc, buildCanonicalWorkDoc } from '../../src/shared/portfolioSanitize';
import { validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { PortfolioWorkItem, PublicPortfolioProfile } from '../../src/types/portfolio';
import { findOwnerPortfolioDoc, migrateOwnerPortfolioHandle, syncProfileUsername } from './portfolioMigration';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, no-cache, must-revalidate', Pragma: 'no-cache' };

export async function handleGetOwnerPortfolio(request: Request, env: Env, url: URL): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;
  const user = gate.user;

  const rawHandle = (url.searchParams.get('handle') || '').trim();
  const creds = gate.creds;
  const databaseId = resolveFirestoreDatabaseId(env);
  const saToken = await getGoogleAccessToken(creds);
  const base = buildFirestoreDocumentsBase(creds.project_id, databaseId);

  const found = await findOwnerPortfolioDoc(base, saToken, user.uid, rawHandle || undefined);
  if (!found) {
    return jsonResponse(
      { success: true, profile: null, works: [], handle: '', firebaseProjectId: creds.project_id, firebaseDatabaseId: databaseId },
      200,
      request,
      env,
      NO_STORE_HEADERS,
    );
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

  return jsonResponse(
    { success: true, profile, works, handle: found.handle, firebaseProjectId: creds.project_id, firebaseDatabaseId: databaseId },
    200,
    request,
    env,
    NO_STORE_HEADERS,
  );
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

  const databaseId = resolveFirestoreDatabaseId(env);
  const saToken = await getGoogleAccessToken(gate.creds);
  const base = buildFirestoreDocumentsBase(gate.creds.project_id, databaseId);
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

  const cleanDoc = buildCanonicalPortfolioDoc(body, gate.user.uid, check.handle);

  await setFirestoreDoc(gate.creds, `publicProfiles/${check.handle}`, cleanDoc, {
    merge: false,
    databaseId,
  });

  if (typeof body.previousHandle === 'string' && body.previousHandle.trim()) {
    await migrateOwnerPortfolioHandle(
      gate.creds,
      base,
      saToken,
      gate.user.uid,
      body.previousHandle,
      check.handle,
      databaseId,
    );
  }
  await syncProfileUsername(base, saToken, gate.user.uid, check.handle);

  return jsonResponse(
    { success: true, profile: cleanDoc, firebaseProjectId: gate.creds.project_id, firebaseDatabaseId: databaseId },
    200,
    request,
    env,
    NO_STORE_HEADERS,
  );
}

async function assertPortfolioHandleOwned(
  creds: ReturnType<typeof parseServiceAccount>,
  handle: string,
  uid: string,
  databaseId: string,
): Promise<boolean> {
  const saToken = await getGoogleAccessToken(creds);
  const base = buildFirestoreDocumentsBase(creds.project_id, databaseId);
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

  const databaseId = resolveFirestoreDatabaseId(env);
  if (!(await assertPortfolioHandleOwned(gate.creds, check.handle, gate.user.uid, databaseId))) {
    return jsonResponse({ error: 'This handle belongs to another account.' }, 403, request, env);
  }

  let cleanWork: PortfolioWorkItem;
  try {
    cleanWork = buildCanonicalWorkDoc(body.work || {}, gate.user.uid);
  } catch (err: any) {
    return jsonResponse({ error: err?.message || 'Invalid work sample.' }, 400, request, env);
  }

  await setFirestoreDoc(gate.creds, `publicProfiles/${check.handle}/works/${cleanWork.id}`, cleanWork, {
    merge: false,
    databaseId,
  });
  return jsonResponse(
    { success: true, work: cleanWork, firebaseProjectId: gate.creds.project_id, firebaseDatabaseId: databaseId },
    200,
    request,
    env,
    NO_STORE_HEADERS,
  );
}

export async function handleDeleteOwnerWork(request: Request, env: Env, url: URL, workId: string): Promise<Response> {
  const gate = await requirePaidSubscription(request, env);
  if (!gate.ok) return gate.response;

  const check = validatePortfolioUsername(url.searchParams.get('handle') || '');
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid handle' }, 400, request, env);

  const databaseId = resolveFirestoreDatabaseId(env);
  if (!(await assertPortfolioHandleOwned(gate.creds, check.handle, gate.user.uid, databaseId))) {
    return jsonResponse({ error: 'This handle belongs to another account.' }, 403, request, env);
  }

  const saToken = await getGoogleAccessToken(gate.creds);
  const base = buildFirestoreDocumentsBase(gate.creds.project_id, databaseId);
  const docUrl = `${base}/publicProfiles/${encodeURIComponent(check.handle)}/works/${encodeURIComponent(workId)}`;
  const res = await fetch(docUrl, { method: 'DELETE', headers: { Authorization: `Bearer ${saToken}` } });
  if (!res.ok && res.status !== 404) {
    return jsonResponse({ error: 'Failed to delete work item.' }, 500, request, env);
  }
  return jsonResponse(
    { success: true, firebaseProjectId: gate.creds.project_id, firebaseDatabaseId: databaseId },
    200,
    request,
    env,
    NO_STORE_HEADERS,
  );
}
