/**
 * Dry-run migration script: projects existing `profiles` / `public_profiles` documents
 * into `publicProfiles/{username}` with ONLY public-safe fields, defaulting `isPublished: false`.
 *
 * Usage:
 *   npx tsx scripts/migrate-public-profiles-dry-run.ts
 *   npx tsx scripts/migrate-public-profiles-dry-run.ts --apply   (writes only when explicitly passed)
 */

import { getGoogleAccessToken, parseServiceAccount, fromFirestoreValue, toFirestoreValue } from '../worker/firestore';
import { cleanUsername, isValidUsername, RESERVED_HANDLES } from '../src/lib/userHandle';
import { sanitizePlainText } from '../src/shared/portfolioValidation';

async function main() {
  const apply = process.argv.includes('--apply');
  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!rawSa) {
    console.log('[dry-run] FIREBASE_SERVICE_ACCOUNT not set; outputting sample dry-run transformation.');
    console.log(
      JSON.stringify(
        {
          targetCollection: 'publicProfiles/sample-creator',
          isPublished: false,
          searchIndexable: false,
          omittedPrivateFields: ['email', 'phone', 'upiId', 'gstin', 'pan', 'address', 'plan', 'entitlement'],
        },
        null,
        2,
      ),
    );
    return;
  }

  const creds = parseServiceAccount(rawSa);
  const token = await getGoogleAccessToken(creds);
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents`;

  const res = await fetch(`${baseUrl}/profiles?pageSize=200`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Failed to list profiles: ${res.status}`);
  const data = (await res.json()) as { documents?: Array<{ name: string; fields?: Record<string, any> }> };

  let planned = 0;
  let skipped = 0;

  for (const doc of data.documents || []) {
    const raw: Record<string, any> = {};
    for (const [k, v] of Object.entries(doc.fields || {})) raw[k] = fromFirestoreValue(v);
    const uid = doc.name.split('/').pop() || raw.userId;
    const candidate = cleanUsername(raw.username || raw.name || uid);
    if (!candidate || !isValidUsername(candidate) || RESERVED_HANDLES.has(candidate)) {
      skipped += 1;
      continue;
    }

    const projected = {
      userId: String(raw.userId || uid),
      username: candidate,
      isPublished: false,
      searchIndexable: false,
      themePreset: 'studio_dark',
      accentColor: '#E0002B',
      name: sanitizePlainText(raw.name || 'Freelancer', 120),
      jobTitle: sanitizePlainText(raw.professionalTitle || 'Freelancer', 120),
      headline: sanitizePlainText(raw.servicesDescription || '', 80),
      bio: sanitizePlainText(raw.workExperienceBio || '', 2000),
      aboutText: sanitizePlainText(raw.workExperienceBio || '', 5000),
      availability: 'open',
      responseTimeText: 'within 24 hours',
      freelanceStartDate: typeof raw.freelanceStartDate === 'string' ? raw.freelanceStartDate : '',
      photoURL: typeof raw.photoURL === 'string' && raw.photoURL.startsWith('https://') ? raw.photoURL : '',
      ctaLabel: 'Work with me',
      showContactButton: false,
      services: [],
      skills: [],
      highlights: [],
      socialLinks: {},
      sectionOrder: ['works', 'testimonials'],
      showWorks: true,
      showTestimonials: true,
      updatedAt: Date.now(),
    };

    planned += 1;
    if (!apply) {
      console.log(`[DRY-RUN] Would create publicProfiles/${candidate} (uid=${uid}, isPublished=false)`);
    } else {
      const fields: Record<string, any> = {};
      for (const [k, v] of Object.entries(projected)) fields[k] = toFirestoreValue(v);
      const patchRes = await fetch(`${baseUrl}/publicProfiles/${encodeURIComponent(candidate)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields }),
      });
      if (!patchRes.ok) {
        console.warn(`[APPLY] Failed publicProfiles/${candidate}: ${patchRes.status}`);
      }
    }
  }

  console.log(`Migration summary (${apply ? 'APPLIED' : 'DRY-RUN'}): planned=${planned}, skipped=${skipped}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
