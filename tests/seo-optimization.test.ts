import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { handleSeoRoutes } from '../worker/routes/seo';
import { handleStaticAsset } from '../worker/staticHandler';
import { injectPersonalizedOnboardingMeta } from '../worker/onboardingMeta';
import { resolveCorsOrigin } from '../worker/routes/subscription';

const ROOT = process.cwd();
const INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');

function createMockAssetsEnv() {
  return {
    BASE_URL: 'https://crestflow.space',
    ASSETS: {
      fetch: async () =>
        new Response(INDEX_HTML, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }),
    },
  } as any;
}

describe('CrestFlow Comprehensive SEO & Crawler Verification Suite', () => {
  it('1. index.html satisfies title/description length guidelines, hreflang, OpenGraph, Twitter, and valid rich JSON-LD graph', () => {
    const titleMatch = INDEX_HTML.match(/<title>([^<]+)<\/title>/i);
    assert.ok(titleMatch, 'Missing <title>');
    const titleText = titleMatch[1].replace(/&amp;/g, '&').trim();
    assert.ok(titleText.length >= 30 && titleText.length <= 65, `Title length out of optimal range: ${titleText.length}`);

    const descMatch = INDEX_HTML.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
    assert.ok(descMatch, 'Missing meta description');
    const descText = descMatch[1].replace(/&amp;/g, '&').trim();
    assert.ok(descText.length >= 120 && descText.length <= 160, `Description length out of 120-160 range: ${descText.length}`);

    assert.ok(INDEX_HTML.includes('hreflang="en-IN"'));
    assert.ok(INDEX_HTML.includes('hreflang="en"'));
    assert.ok(INDEX_HTML.includes('hreflang="x-default"'));
    assert.ok(INDEX_HTML.includes('rel="sitemap"'));
    assert.ok(INDEX_HTML.includes('property="og:type" content="website"'));
    assert.ok(INDEX_HTML.includes('name="twitter:card" content="summary_large_image"'));

    const ldMatch = INDEX_HTML.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    assert.ok(ldMatch, 'Missing Schema.org JSON-LD block');
    const parsed = JSON.parse(ldMatch[1]);
    assert.equal(parsed['@context'], 'https://schema.org');
    assert.ok(Array.isArray(parsed['@graph']));

    const types = parsed['@graph'].flatMap((node: any) => (Array.isArray(node['@type']) ? node['@type'] : [node['@type']]));
    for (const requiredType of ['WebSite', 'SoftwareApplication', 'WebApplication', 'Organization', 'HowTo', 'FAQPage']) {
      assert.ok(types.includes(requiredType), `JSON-LD @graph missing ${requiredType}`);
    }
    assert.equal(
      types.includes('BreadcrumbList'),
      false,
      'Homepage JSON-LD must omit BreadcrumbList so Google displays clean root URL without fake breadcrumb path',
    );

    const faq = parsed['@graph'].find((n: any) => n['@type'] === 'FAQPage');
    assert.ok(faq.mainEntity.length >= 6, 'FAQPage should include at least 6 high-intent questions');
  });

  it('2. /robots.txt, /sitemap.xml, and /llms.txt are served cleanly and synchronized with public/ assets', async () => {
    const robotsRes = await handleSeoRoutes(new URL('https://crestflow.space/robots.txt'), 'https://crestflow.space');
    assert.ok(robotsRes);
    assert.equal(robotsRes.status, 200);
    const robotsText = await robotsRes.text();
    assert.ok(robotsText.includes('Allow: /portfolio/'));
    assert.ok(robotsText.includes('Allow: /llms.txt'));
    assert.ok(robotsText.includes('Disallow: /billing'));
    assert.ok(robotsText.includes('Disallow: /invoice/'));
    assert.ok(robotsText.includes('Sitemap: https://crestflow.space/sitemap.xml'));

    const sitemapRes = await handleSeoRoutes(new URL('https://crestflow.space/sitemap.xml'), 'https://crestflow.space');
    assert.ok(sitemapRes);
    const sitemapXml = await sitemapRes.text();
    assert.ok(sitemapXml.includes('<loc>https://crestflow.space/</loc>'));
    assert.ok(sitemapXml.includes('<loc>https://crestflow.space/pricing</loc>'));
    assert.ok(sitemapXml.includes('<loc>https://crestflow.space/cookies</loc>'));
    assert.equal(sitemapXml.includes('/billing</loc>'), false, 'Authenticated /billing must not appear in sitemap.xml');

    const llmsRes = await handleSeoRoutes(new URL('https://crestflow.space/llms.txt'), 'https://crestflow.space');
    assert.ok(llmsRes);
    const llmsText = await llmsRes.text();
    assert.ok(llmsText.includes('# CrestFlow'));
    assert.ok(llmsText.includes('https://crestflow.space/pricing'));

    assert.ok(fs.existsSync(path.join(ROOT, 'public/llms.txt')));
    const staticRobots = fs.readFileSync(path.join(ROOT, 'public/robots.txt'), 'utf-8');
    assert.ok(staticRobots.includes('Allow: /portfolio/'));
    assert.ok(staticRobots.includes('Allow: /llms.txt'));
  });

  it('3. /pricing and /contact serve pre-hydration HTML + per-route canonical/hreflang + JSON-LD while private routes get X-Robots-Tag noindex', async () => {
    const env = createMockAssetsEnv();

    const pricingRes = await handleStaticAsset(new Request('https://crestflow.space/pricing'), env);
    assert.equal(pricingRes.status, 200);
    assert.equal(pricingRes.headers.get('X-Robots-Tag'), null);
    const pricingHtml = await pricingRes.text();
    assert.ok(pricingHtml.includes('<link rel="canonical" href="https://crestflow.space/pricing" />'));
    assert.ok(pricingHtml.includes('hreflang="en-IN" href="https://crestflow.space/pricing"'));
    assert.ok(pricingHtml.includes('CrestFlow Pricing'));
    assert.ok(pricingHtml.includes('"@type":"BreadcrumbList"'));

    const contactRes = await handleStaticAsset(new Request('https://crestflow.space/contact'), env);
    assert.equal(contactRes.status, 200);
    const contactHtml = await contactRes.text();
    assert.ok(contactHtml.includes('Contact CrestFlow Support'));
    assert.ok(contactHtml.includes('"@type":"ContactPage"'));

    for (const privatePath of ['/dashboard', '/admin', '/billing', '/login']) {
      const privRes = await handleStaticAsset(new Request(`https://crestflow.space${privatePath}`), env);
      assert.equal(privRes.headers.get('X-Robots-Tag'), 'noindex, nofollow', `${privatePath} must send X-Robots-Tag noindex`);
    }
  });

  it('4. Public portfolios inject og:type=profile and escaped ProfilePage + Person JSON-LD without XSS risk', () => {
    const html = injectPersonalizedOnboardingMeta(
      INDEX_HTML,
      {
        userId: 'u_1',
        username: 'tilakpopat',
        name: 'Tilak </script><script>alert(1)</script>',
        professionalTitle: 'Video Editor',
        headline: 'Commercial Video Editor & Colorist',
        searchIndexable: true,
        isPublished: true,
      },
      'https://crestflow.space/portfolio/tilakpopat',
      'tilakpopat',
    );
    assert.ok(html.includes('<meta property="og:type" content="profile" />'));
    assert.ok(html.includes('"@type":"ProfilePage"'));
    assert.ok(html.includes('"@type":"Person"'));
    assert.equal(html.includes('Tilak </script><script>'), false, 'JSON-LD must escape < to prevent script breakout');
  });

  it('5. Standalone admin.crestflow.space serves Admin Console with noindex & CORS while crestflow.space/admin returns 404', async () => {
    const env = createMockAssetsEnv();

    const mainAdminRes = await handleStaticAsset(new Request('https://crestflow.space/admin'), env);
    assert.equal(mainAdminRes.status, 404);
    assert.equal(mainAdminRes.headers.get('X-Robots-Tag'), 'noindex, nofollow');

    const mainSitemapRes = await handleStaticAsset(new Request('https://crestflow.space/sitemap'), env);
    assert.equal(mainSitemapRes.status, 404);

    const subdomainRootRes = await handleStaticAsset(new Request('https://admin.crestflow.space/'), env);
    assert.equal(subdomainRootRes.status, 200);
    assert.equal(subdomainRootRes.headers.get('X-Robots-Tag'), 'noindex, nofollow, noarchive');
    const subdomainHtml = await subdomainRootRes.text();
    assert.ok(subdomainHtml.includes('<title>Admin Console | CrestFlow</title>'));
    assert.ok(subdomainHtml.includes('content="noindex, nofollow, noarchive"'));

    const subdomainLegacyRes = await handleStaticAsset(new Request('https://admin.crestflow.space/admin'), env);
    assert.equal(subdomainLegacyRes.status, 302);
    assert.equal(subdomainLegacyRes.headers.get('Location'), 'https://admin.crestflow.space/');

    const adminRobots = await handleSeoRoutes(new URL('https://admin.crestflow.space/robots.txt'), 'https://crestflow.space');
    assert.ok(adminRobots);
    assert.equal(adminRobots.status, 200);
    assert.equal(adminRobots.headers.get('X-Robots-Tag'), 'noindex, nofollow, noarchive');
    assert.ok((await adminRobots.text()).includes('Disallow: /'));

    const adminSitemap = await handleSeoRoutes(new URL('https://admin.crestflow.space/sitemap.xml'), 'https://crestflow.space');
    assert.ok(adminSitemap);
    assert.equal(adminSitemap.status, 404);

    const adminLlms = await handleSeoRoutes(new URL('https://admin.crestflow.space/llms.txt'), 'https://crestflow.space');
    assert.ok(adminLlms);
    assert.equal(adminLlms.status, 404);

    const adminCorsReq = new Request('https://admin.crestflow.space/api/admin/settings', {
      headers: { Origin: 'https://admin.crestflow.space' },
    });
    assert.equal(resolveCorsOrigin(adminCorsReq, env), 'https://admin.crestflow.space');

    const evilCorsReq = new Request('https://admin.crestflow.space/api/admin/settings', {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.notEqual(resolveCorsOrigin(evilCorsReq, env), 'https://evil.example.com');
  });

  it('6. All touched SEO files remain <= 300 lines per AGENTS.md', () => {
    for (const rel of [
      'worker/routes/seo.ts',
      'worker/publicSeoHtml.ts',
      'worker/publicSeoPages.ts',
      'worker/staticHandler.ts',
      'worker/onboardingMeta.ts',
      'src/lib/seoMeta.ts',
      'src/shared/adminHost.ts',
    ]) {
      const lines = fs.readFileSync(path.join(ROOT, rel), 'utf-8').split(/\r?\n/).length;
      assert.ok(lines <= 300, `${rel} exceeded 300 lines (${lines})`);
    }
  });
});
