/**
 * Pre-hydration semantic HTML and route-specific JSON-LD structured data for /pricing and /contact.
 * Keeps worker/publicSeoHtml.ts concise while giving search engines full crawlable content.
 */

export const PRICING_PREHYDRATION_HTML = `<div style="max-width:960px;margin:0 auto;padding:48px 24px;font-family:Inter,system-ui,-apple-system,sans-serif;color:#111111;background:#FFFFFF;line-height:1.65;">
  <header style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E4E4E7;padding-bottom:20px;margin-bottom:32px;">
    <a href="/" style="color:#111111;font-weight:700;text-decoration:none;">CrestFlow</a>
    <nav aria-label="Primary links" style="display:flex;gap:16px;font-size:14px;">
      <a href="/" style="color:#111111;">Home</a>
      <a href="/contact" style="color:#111111;">Contact</a>
      <a href="/privacy" style="color:#111111;">Privacy Policy</a>
      <a href="/terms" style="color:#111111;">Terms</a>
      <a href="/refund" style="color:#111111;">Refund Policy</a>
    </nav>
  </header>
  <main>
    <h1 style="font-size:34px;line-height:1.15;margin:0 0 12px;">CrestFlow Pricing — Zero-Commission Freelancer CRM &amp; UPI Invoicing</h1>
    <p style="font-size:16px;color:#3F3F46;margin:0 0 24px;">Start with a 7-day free trial (no card required, no automatic charge). Keep 100% of every client payment via direct zero-fee UPI QR invoicing.</p>
    <section style="margin-bottom:24px;">
      <h2>Transparent Plans (INR)</h2>
      <ul>
        <li><strong>7-Day Free Trial — &#8377;0:</strong> Explore client management, deliverable tracking, and GST/UPI PDF invoicing with no credit card required.</li>
        <li><strong>CrestFlow Pro Monthly — &#8377;79 1st month (28% off &#8377;109/mo):</strong> Unlimited clients, GST &amp; UPI QR invoices, Google Drive &amp; Gmail integrations, and public creator portfolio.</li>
        <li><strong>CrestFlow Pro Quarterly — &#8377;299/3 months (9% off &#8377;327):</strong> Save 9% with full CrestFlow Pro workspace access for 90 days.</li>
        <li><strong>CrestFlow Pro Yearly — &#8377;1,109/year (15% off &#8377;1,308 &middot; Save &#8377;199):</strong> Best value annual plan (~&#8377;92/month) with the biggest total savings and 0% commission on client payouts.</li>
      </ul>
    </section>
  </main>
</div>`;

export const CONTACT_PREHYDRATION_HTML = `<div style="max-width:920px;margin:0 auto;padding:48px 24px;font-family:Inter,system-ui,-apple-system,sans-serif;color:#111111;background:#FFFFFF;line-height:1.65;">
  <header style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E4E4E7;padding-bottom:20px;margin-bottom:32px;">
    <a href="/" style="color:#111111;font-weight:700;text-decoration:none;">CrestFlow</a>
    <nav aria-label="Primary links" style="display:flex;gap:16px;font-size:14px;">
      <a href="/" style="color:#111111;">Home</a>
      <a href="/pricing" style="color:#111111;">Pricing</a>
      <a href="/privacy" style="color:#111111;">Privacy Policy</a>
      <a href="/terms" style="color:#111111;">Terms</a>
    </nav>
  </header>
  <main>
    <h1 style="font-size:34px;line-height:1.15;margin:0 0 12px;">Contact CrestFlow Support</h1>
    <p style="font-size:16px;color:#3F3F46;margin:0 0 24px;">Need help with freelancer CRM setup, GST &amp; UPI QR invoicing, Google Drive/Gmail integrations, or billing? Reach the CrestFlow team directly.</p>
    <ul>
      <li><strong>Email:</strong> <a href="mailto:support.crestflow@gmail.com">support.crestflow@gmail.com</a></li>
      <li><strong>Operator:</strong> Tilak Popat Films (Grievance Officer: Tilak Popat)</li>
      <li><strong>Location:</strong> Uvarsad, Gandhinagar, Gujarat, India</li>
    </ul>
  </main>
</div>`;

/**
 * Serializes JSON-LD safely so script tags can never be closed prematurely.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Builds route-specific JSON-LD script block for subpages like /pricing, /contact, and legal routes.
 */
export function buildSubpageJsonLd(canonicalPath: string, title: string, description: string, origin: string): string {
  const fullUrl = canonicalPath === '/' ? `${origin}/` : `${origin}${canonicalPath}`;
  const pageName = title.replace(/\s*\|\s*CrestFlow$/i, '').trim() || 'CrestFlow';
  const pageType = canonicalPath === '/contact' ? 'ContactPage' : 'WebPage';

  const graph: Record<string, unknown>[] = [
    {
      '@type': pageType,
      '@id': `${fullUrl}#webpage`,
      url: fullUrl,
      name: title,
      description,
      isPartOf: { '@id': `${origin}/#website` },
      inLanguage: 'en-IN',
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: pageName, item: fullUrl },
      ],
    },
  ];

  return `<script type="application/ld+json">${serializeJsonLd({ '@context': 'https://schema.org', '@graph': graph })}</script>`;
}
