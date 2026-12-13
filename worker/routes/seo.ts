import { Env } from '../types';
import {
  buildFirestoreDocumentsBase,
  fromFirestoreValue,
  getGoogleAccessToken,
  parseServiceAccount,
  resolveFirestoreDatabaseId,
} from '../firestore';
import { validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { isDedicatedAdminHostname } from '../../src/shared/adminHost';

const SITEMAP_LASTMOD = '2026-12-09';

interface SitemapEntry {
  loc: string;
  lastmod: string;
  changefreq: string;
  priority: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatDateIso(ts?: number): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return SITEMAP_LASTMOD;
  try {
    return new Date(ts).toISOString().slice(0, 10);
  } catch {
    return SITEMAP_LASTMOD;
  }
}

/**
 * Queries Firestore for published, search-indexable public creator portfolios to include in /sitemap.xml.
 */
async function fetchIndexablePortfolioEntries(baseUrl: string, env?: Env): Promise<SitemapEntry[]> {
  if (!env?.FIREBASE_SERVICE_ACCOUNT) return [];
  try {
    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const token = await getGoogleAccessToken(creds);
    const base = buildFirestoreDocumentsBase(creds.project_id, resolveFirestoreDatabaseId(env));
    const res = await fetch(`${base}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'publicProfiles' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                { fieldFilter: { field: { fieldPath: 'isPublished' }, op: 'EQUAL', value: { booleanValue: true } } },
                { fieldFilter: { field: { fieldPath: 'searchIndexable' }, op: 'EQUAL', value: { booleanValue: true } } },
              ],
            },
          },
          limit: 500,
        },
      }),
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{ document?: { name: string; fields?: Record<string, any> } }>;
    const entries: SitemapEntry[] = [];
    for (const row of rows) {
      if (!row.document?.fields) continue;
      const docId = row.document.name.split('/').pop() || '';
      const rawUsername = row.document.fields.username ? String(fromFirestoreValue(row.document.fields.username)) : docId;
      const check = validatePortfolioUsername(rawUsername);
      if (!check.valid) continue;
      const updatedAt = row.document.fields.updatedAt ? Number(fromFirestoreValue(row.document.fields.updatedAt)) : 0;
      entries.push({
        loc: `${baseUrl}/portfolio/${encodeURIComponent(check.handle)}`,
        lastmod: formatDateIso(updatedAt),
        changefreq: 'weekly',
        priority: '0.8',
      });
    }
    return entries;
  } catch {
    return [];
  }
}

/**
 * Serves SEO crawler files (/robots.txt, /sitemap.xml, /llms.txt) directly with proper headers.
 */
export async function handleSeoRoutes(url: URL, baseUrl: string, env?: Env): Promise<Response | null> {
  if (isDedicatedAdminHostname(url.hostname)) {
    if (url.pathname === '/robots.txt') {
      return new Response('User-agent: *\nDisallow: /\n', {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
          'X-Robots-Tag': 'noindex, nofollow, noarchive',
        },
      });
    }
    if (url.pathname === '/sitemap.xml' || url.pathname === '/llms.txt') {
      return new Response('Not Found', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Robots-Tag': 'noindex, nofollow, noarchive',
        },
      });
    }
    return null;
  }

  const origin = baseUrl.replace(/\/+$/, '');

  if (url.pathname === '/robots.txt') {
    const robots = `# CrestFlow robots.txt
# Controls search engine and AI search crawler indexing for ${origin}
User-agent: *
Allow: /
Allow: /pricing
Allow: /contact
Allow: /privacy
Allow: /terms
Allow: /refund
Allow: /cookies
Allow: /portfolio/
Allow: /llms.txt

# Disallow private authenticated workspace, token-scoped invoices, and admin routes
Disallow: /admin
Disallow: /api/
Disallow: /invoice/
Disallow: /dashboard
Disallow: /clients
Disallow: /work
Disallow: /work-log
Disallow: /invoices
Disallow: /reviews
Disallow: /profile
Disallow: /settings
Disallow: /billing
Disallow: /subscription
Disallow: /login
Disallow: /signup

Sitemap: ${origin}/sitemap.xml
`;
    return new Response(robots, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }

  if (url.pathname === '/llms.txt') {
    const llms = `# CrestFlow

> CrestFlow (${origin}) is an end-to-end CRM, deliverable workspace, creator portfolio builder, and GST-ready + zero-fee direct UPI QR invoicing platform for independent freelancers, video editors, designers, and solo creative studios. Built by Tilak Popat Films in India.

## Key Capabilities
- Freelancer CRM: Track client retainers, sub-clients, billing cycles, revenue analytics, and approval history.
- Deliverable Work Log & Google Drive Integration: Log videos, edits, and deliverables with optional Google Drive previews.
- GST & Zero-Fee Direct UPI QR Invoicing: Print-ready PDF invoices with GSTIN/HSN/SAC/CGST/SGST/IGST and embedded UPI QR codes (0% platform commission).
- Optional Gmail Delivery: Compose and send PDF invoices and payment reminders directly from your own Gmail account.
- Public Creator Portfolio: Custom portfolio URL (${origin}/portfolio/<username>) with work gallery, verified testimonials, inquiry form, and visit analytics.

## Pricing
- 7-Day Free Trial: INR 0 (no card required, no automatic charge)
- Monthly: INR 79 1st month (28% off INR 109/mo) | Quarterly: INR 299/3 months (9% off INR 327) | Yearly: INR 1,109/year (15% off INR 1,308 · Save INR 199)

## Public Pages
- Home: ${origin}/
- Pricing: ${origin}/pricing
- Contact & Support: ${origin}/contact
- Privacy Policy: ${origin}/privacy
- Terms of Service: ${origin}/terms
- Cancellation & Refund Policy: ${origin}/refund
- Cookie Policy: ${origin}/cookies
`;
    return new Response(llms, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }

  if (url.pathname === '/sitemap.xml') {
    const coreEntries: SitemapEntry[] = [
      { loc: `${origin}/`, lastmod: SITEMAP_LASTMOD, changefreq: 'daily', priority: '1.0' },
      { loc: `${origin}/pricing`, lastmod: SITEMAP_LASTMOD, changefreq: 'weekly', priority: '0.9' },
      { loc: `${origin}/contact`, lastmod: SITEMAP_LASTMOD, changefreq: 'monthly', priority: '0.7' },
      { loc: `${origin}/privacy`, lastmod: SITEMAP_LASTMOD, changefreq: 'monthly', priority: '0.6' },
      { loc: `${origin}/terms`, lastmod: SITEMAP_LASTMOD, changefreq: 'monthly', priority: '0.6' },
      { loc: `${origin}/refund`, lastmod: SITEMAP_LASTMOD, changefreq: 'monthly', priority: '0.6' },
      { loc: `${origin}/cookies`, lastmod: SITEMAP_LASTMOD, changefreq: 'monthly', priority: '0.5' },
    ];
    const portfolioEntries = await fetchIndexablePortfolioEntries(origin, env);
    const allEntries = [...coreEntries, ...portfolioEntries];
    const urlsXml = allEntries
      .map(
        (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
    <changefreq>${escapeXml(entry.changefreq)}</changefreq>
    <priority>${escapeXml(entry.priority)}</priority>
  </url>`,
      )
      .join('\n');

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${urlsXml}
</urlset>`;
    return new Response(sitemap, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  return null;
}
