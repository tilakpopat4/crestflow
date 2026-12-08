import { fromFirestoreValue, parseServiceAccount, setFirestoreDoc, toFirestoreValue } from '../firestore';
import { validatePortfolioUsername } from '../../src/shared/portfolioValidation';

export interface FoundOwnerPortfolio {
  handle: string;
  raw: Record<string, any>;
}

/**
 * Resolves the authenticated owner's existing publicProfiles document, preferring
 * a valid requested handle and falling back to a userId query for renamed/legacy handles.
 */
export async function findOwnerPortfolioDoc(
  base: string,
  saToken: string,
  uid: string,
  preferredHandle?: string,
): Promise<FoundOwnerPortfolio | null> {
  const check = preferredHandle ? validatePortfolioUsername(preferredHandle) : { valid: false, handle: '' };
  if (check.valid) {
    const res = await fetch(`${base}/publicProfiles/${encodeURIComponent(check.handle)}`, {
      headers: { Authorization: `Bearer ${saToken}` },
    });
    if (res.ok) {
      const doc = (await res.json()) as { fields?: Record<string, any> };
      if (doc.fields) {
        const raw: Record<string, any> = {};
        for (const [k, v] of Object.entries(doc.fields)) raw[k] = fromFirestoreValue(v);
        if (!raw.userId || raw.userId === uid) {
          return { handle: check.handle, raw };
        }
      }
    }
  }

  const queryRes = await fetch(`${base}:runQuery`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'publicProfiles' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'userId' },
            op: 'EQUAL',
            value: { stringValue: uid },
          },
        },
        limit: 1,
      },
    }),
  });
  if (!queryRes.ok) return null;

  const rows = (await queryRes.json()) as Array<{ document?: { name: string; fields?: Record<string, any> } }>;
  const match = rows.find((r) => r.document?.fields);
  if (!match?.document?.fields) return null;

  const docId = match.document.name.split('/').pop() || '';
  if (!docId) return null;
  const raw: Record<string, any> = {};
  for (const [k, v] of Object.entries(match.document.fields)) raw[k] = fromFirestoreValue(v);
  if (raw.userId !== uid) return null;
  return { handle: docId, raw };
}

/**
 * Safely migrates portfolio works and removes the previous publicProfiles/{previousHandle}
 * document when the authenticated owner renames their portfolio URL handle.
 */
export async function migrateOwnerPortfolioHandle(
  creds: ReturnType<typeof parseServiceAccount>,
  base: string,
  saToken: string,
  uid: string,
  previousHandle: string,
  nextHandle: string,
  databaseId = '(default)',
): Promise<void> {
  const prev = previousHandle.trim().toLowerCase();
  if (!prev || prev === nextHandle || !/^[a-zA-Z0-9_-]{1,64}$/.test(prev)) return;

  const prevProfUrl = `${base}/publicProfiles/${encodeURIComponent(prev)}`;
  const prevProfRes = await fetch(prevProfUrl, { headers: { Authorization: `Bearer ${saToken}` } });
  let prevDocExists = false;
  if (prevProfRes.ok) {
    const prevDoc = (await prevProfRes.json()) as { fields?: Record<string, any> };
    const prevUid = prevDoc.fields?.userId ? String(fromFirestoreValue(prevDoc.fields.userId)) : '';
    if (prevUid && prevUid !== uid) return;
    prevDocExists = Boolean(prevDoc.fields);
  }

  const worksRes = await fetch(`${prevProfUrl}/works?pageSize=100`, {
    headers: { Authorization: `Bearer ${saToken}` },
  });
  if (worksRes.ok) {
    const wJson = (await worksRes.json()) as { documents?: Array<{ name: string; fields?: Record<string, any> }> };
    for (const d of wJson.documents || []) {
      if (!d.fields) continue;
      const item: Record<string, any> = {};
      for (const [k, v] of Object.entries(d.fields)) item[k] = fromFirestoreValue(v);
      if (item.userId && item.userId !== uid) continue;
      const workId = d.name.split('/').pop() || String(item.id || '');
      if (!workId) continue;
      await setFirestoreDoc(
        creds,
        `publicProfiles/${nextHandle}/works/${workId}`,
        { ...item, id: workId, userId: uid },
        { merge: false, databaseId },
      );
      await fetch(`${prevProfUrl}/works/${encodeURIComponent(workId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${saToken}` },
      });
    }
  }

  if (prevDocExists) {
    await fetch(prevProfUrl, { method: 'DELETE', headers: { Authorization: `Bearer ${saToken}` } });
  }
}

/**
 * Syncs the updated portfolio username back to profiles/{uid} so Profile and Portfolio stay aligned.
 */
export async function syncProfileUsername(
  base: string,
  saToken: string,
  uid: string,
  nextHandle: string,
): Promise<void> {
  const patchUrl = `${base}/profiles/${encodeURIComponent(uid)}?updateMask.fieldPaths=username&updateMask.fieldPaths=updatedAt`;
  await fetch(patchUrl, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        username: toFirestoreValue(nextHandle),
        updatedAt: toFirestoreValue(Date.now()),
      },
    }),
  }).catch(() => {});
}
