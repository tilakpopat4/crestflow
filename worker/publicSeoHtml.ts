/**
 * Pre-hydration semantic HTML and route-specific SEO metadata injector for public routes.
 * Ensures automated crawlers, OAuth verification scanners, and non-JS clients receive
 * complete, truthful CrestFlow app-purpose and Privacy Policy content at / and /privacy
 * before the React SPA hydrates (zero visual change to the hydrated React UI).
 */

import { buildSubpageJsonLd, CONTACT_PREHYDRATION_HTML, PRICING_PREHYDRATION_HTML } from './publicSeoPages';

interface PublicRouteMeta {
  title: string;
  description: string;
  canonicalPath: string;
  bodyHtml?: string;
}

const HOMEPAGE_PREHYDRATION_HTML = `<div style="max-width:960px;margin:0 auto;padding:48px 24px;font-family:Inter,system-ui,-apple-system,sans-serif;color:#111111;background:#FFFFFF;line-height:1.65;">
  <header style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E4E4E7;padding-bottom:20px;margin-bottom:32px;">
    <strong>CrestFlow</strong>
    <nav aria-label="Primary links" style="display:flex;gap:16px;font-size:14px;">
      <a href="/privacy" style="color:#111111;">Privacy Policy</a>
      <a href="/terms" style="color:#111111;">Terms of Service</a>
      <a href="/refund" style="color:#111111;">Refund Policy</a>
      <a href="/cookies" style="color:#111111;">Cookie Policy</a>
      <a href="/contact" style="color:#111111;">Contact</a>
      <a href="/login" style="color:#111111;">Sign In</a>
    </nav>
  </header>
  <main>
    <h1 style="font-size:36px;line-height:1.15;margin:0 0 16px;">CrestFlow — End-to-End CRM, Deliverable Workspace &amp; UPI Invoicing for Freelancers</h1>
    <p style="font-size:16px;color:#3F3F46;margin:0 0 24px;">
      CrestFlow is a dedicated client workspace and business management application built by Tilak Popat Films for independent freelancers, video editors, designers, and solo creative studios. Manage client profiles, log project deliverables, collect client approvals, publish a creator portfolio, and issue GST-ready PDF invoices with zero-commission direct UPI QR payments.
    </p>
    <section style="margin-bottom:24px;">
      <h2 style="font-size:20px;margin:0 0 10px;">Core Workspace Features</h2>
      <ul>
        <li><strong>Clients Management:</strong> Organize client briefs, retainers, payment cycles, sub-clients, and project approval history in one workspace.</li>
        <li><strong>Deliverable Tracking &amp; Google Drive Integration:</strong> Log video edits and project deliverables, optionally uploading your own deliverable previews to your Google Drive using the narrow <code>drive.file</code> permission only for files created through CrestFlow.</li>
        <li><strong>Invoice Management &amp; Optional Gmail Delivery:</strong> Generate print-ready PDF invoices with embedded UPI QR codes for direct zero-fee payment, and optionally send invoices from your own Gmail account using <code>gmail.send</code> only when you click Send.</li>
        <li><strong>Personalized Portfolio &amp; Client Reviews:</strong> Share a curated portfolio link and collect verified client testimonials.</li>
      </ul>
    </section>
    <section style="margin-bottom:24px;">
      <h2 style="font-size:20px;margin:0 0 10px;">Google APIs Terms of Service &amp; User Data Compliance</h2>
      <p style="color:#3F3F46;">
        CrestFlow uses Google Sign-In, Google Drive (<code>https://www.googleapis.com/auth/drive.file</code>), and Gmail (<code>https://www.googleapis.com/auth/gmail.send</code>) strictly to power user-initiated freelancer CRM, deliverable sharing, and invoice delivery workflows.
        CrestFlow&apos;s use and transfer to any other app of information received from Google APIs strictly adheres to the
        <a href="https://developers.google.com/terms/api-services-user-data-policy" style="color:#111111;">Google API Services User Data Policy</a>, including the Limited Use requirements, and the
        <a href="https://developers.google.com/terms" style="color:#111111;">Google APIs Terms of Service</a>.
        CrestFlow is strictly business workflow software: it does not provide AI image generation, does not use Google APIs or user data for AI-generated non-consensual intimate imagery (AI NCII), and never uses Google Workspace data to train generalized AI or machine learning models.
      </p>
    </section>
    <section>
      <h2 style="font-size:20px;margin:0 0 10px;">Transparent Plans</h2>
      <p style="color:#3F3F46;">Start with a 7-day free trial (no card required, no automatic charge), then choose Monthly (&#8377;79 1st month, &#8377;109/month regular), Quarterly (&#8377;299/quarter), or Yearly (&#8377;1,109/year) plans with 0% commission on client UPI payouts.</p>
    </section>
  </main>
  <footer style="margin-top:36px;padding-top:20px;border-top:1px solid #E4E4E7;font-size:13px;color:#52525B;">
    <p>&copy; 2026 CrestFlow (Tilak Popat Films) &middot; Support: <a href="mailto:support.crestflow@gmail.com" style="color:#111111;">support.crestflow@gmail.com</a> &middot; <a href="/privacy" style="color:#111111;">Privacy Policy</a> &middot; <a href="/terms" style="color:#111111;">Terms of Service</a></p>
  </footer>
</div>`;

const PRIVACY_PREHYDRATION_HTML = `<div style="max-width:920px;margin:0 auto;padding:48px 24px;font-family:Inter,system-ui,-apple-system,sans-serif;color:#111111;background:#FFFFFF;line-height:1.7;">
  <header style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E4E4E7;padding-bottom:20px;margin-bottom:32px;">
    <a href="/" style="color:#111111;font-weight:700;text-decoration:none;">CrestFlow</a>
    <nav aria-label="Legal navigation" style="display:flex;gap:16px;font-size:14px;">
      <a href="/" style="color:#111111;">Home</a>
      <a href="/terms" style="color:#111111;">Terms of Service</a>
      <a href="/refund" style="color:#111111;">Refund Policy</a>
      <a href="/cookies" style="color:#111111;">Cookie Policy</a>
      <a href="/contact" style="color:#111111;">Contact</a>
    </nav>
  </header>
  <main>
    <h1 style="font-size:34px;line-height:1.15;margin:0 0 8px;">CrestFlow Privacy Policy</h1>
    <p style="font-size:14px;color:#52525B;margin:0 0 28px;">Effective &amp; Last Updated: December 2026 &middot; Operator: Tilak Popat Films &middot; Website: https://crestflow.space</p>

    <section style="margin-bottom:24px;">
      <h2>01. Overview</h2>
      <p>This Privacy Policy explains how <strong>Tilak Popat Films</strong> (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) collects, uses, stores, protects, and deletes information when you use <strong>CrestFlow</strong> (<code>https://crestflow.space</code>), our end-to-end freelancer CRM, deliverable tracking, client portal, and UPI invoicing application (&quot;Service&quot;). For details on essential browser cookies and local storage keys, see our <a href="/cookies">Cookie Policy</a>.</p>
    </section>

    <section style="margin-bottom:24px;">
      <h2>02. Information We Collect</h2>
      <ul>
        <li><strong>Account Identity:</strong> Your email address, display name, and profile photo provided when you sign in via Google Sign-In or email authentication.</li>
        <li><strong>Freelancer Profile &amp; Portfolio:</strong> Optional professional title, business bio, portfolio showcase links, and freelance start date entered by you.</li>
        <li><strong>Invoicing &amp; Payout Details:</strong> Your personal or business UPI ID (VPA), optional GSTIN/billing address, and optional bank account details that you enter solely to display on your own client invoices.</li>
        <li><strong>Client &amp; Workspace Records:</strong> Client names, contact details, deliverable work logs, invoice line items, and payment statuses that you create and manage inside your workspace.</li>
        <li><strong>CrestFlow Guide (AI Support Chat):</strong> Support messages, active screen labels, and optional screenshots you attach when requesting help.</li>
      </ul>
    </section>

    <section style="margin-bottom:24px;">
      <h2>03. Google API Services User Data Policy &amp; Limited Use</h2>
      <p><strong>CrestFlow&apos;s use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</strong></p>
      <p>CrestFlow requests Google permissions strictly on an opt-in, user-initiated basis for the exact scopes below:</p>
      <ul>
        <li><strong>Google Sign-In (<code>openid</code>, <code>email</code>, <code>profile</code>):</strong> Used solely to authenticate your CrestFlow account, identify your workspace, and pre-fill your account name, email, and avatar.</li>
        <li><strong>Google Drive (<code>https://www.googleapis.com/auth/drive.file</code>):</strong> Used only when you explicitly choose to upload a client deliverable video or preview asset from CrestFlow into your own Google Drive and generate a shareable link. Because <code>drive.file</code> is restricted to files created or opened by CrestFlow, we never read, browse, index, or modify any other files in your Google Drive.</li>
        <li><strong>Gmail (<code>https://www.googleapis.com/auth/gmail.send</code>):</strong> Used exclusively when you explicitly click to send a generated PDF invoice or payment reminder to your client from your own Gmail address. CrestFlow never reads your Gmail inbox, never accesses incoming emails, and never sends unsolicited or automated marketing emails through your Gmail account (platform notices are sent separately from <code>support.crestflow@gmail.com</code>).</li>
      </ul>
    </section>

    <section style="margin-bottom:24px;">
      <h2>04. How We Use Information &amp; Google APIs Terms of Service Compliance</h2>
      <ul>
        <li>To operate your CRM workspace, track client retainers and deliverables, and generate PDF invoices with dynamic UPI QR codes for direct zero-commission client payment.</li>
        <li>To host token-scoped client invoice links and optional published portfolio pages configured by you.</li>
        <li>To execute user-initiated Google Drive deliverable uploads and Gmail invoice sends strictly at your request.</li>
        <li>To process CrestFlow Pro subscription orders and verified webhooks via Razorpay.</li>
        <li><strong>No Sale, No Ads, No AI Training, No Human Access, No AI NCII:</strong> We never sell your data or Google user data, never share it with third-party advertisers or data brokers, and never use Google Workspace API data to develop, improve, or train generalized AI or machine learning models. CrestFlow staff do not read Google user data except with explicit affirmative consent for support troubleshooting, for security/legal compliance, or when aggregated and anonymized. CrestFlow complies strictly with the <a href="https://developers.google.com/terms">Google APIs Terms of Service</a> and does not generate images or use Google APIs for AI-generated non-consensual intimate imagery (AI NCII).</li>
      </ul>
    </section>

    <section style="margin-bottom:24px;">
      <h2>05. Data Storage, Security &amp; Third-Party Processors</h2>
      <p>Workspace records are stored securely in Google Cloud / Firebase Firestore with strict per-user access control rules, encrypted in transit via HTTPS/TLS and at rest. Short-lived Google OAuth access tokens for Gmail sends and encrypted server-side Drive OAuth tokens (used strictly for user-initiated <code>drive.file</code> uploads until disconnected or revoked) are never shared with third parties. Optional CrestFlow Guide AI replies are processed server-side via NVIDIA NIM, Cloudflare Workers AI, or Google Gemini API strictly to answer your support query. Subscription payments are processed exclusively by Razorpay under PCI-DSS security standards; CrestFlow never sees or stores credit card numbers, CVVs, or banking passwords.</p>
    </section>

    <section style="margin-bottom:24px;">
      <h2>06. Data Retention, Deletion &amp; Revoking Google Access</h2>
      <p>Your account and workspace records are retained only while your account remains active. You may export your workspace data (JSON/CSV) or permanently delete your account and associated records directly inside CrestFlow Profile Settings, or by emailing <a href="mailto:support.crestflow@gmail.com">support.crestflow@gmail.com</a>. Verified deletion requests are purged from active databases within 30 business days, except where retention is legally required under Indian financial and tax compliance laws. You may revoke CrestFlow&apos;s access to your Google account, Drive, or Gmail at any time from your <a href="https://myaccount.google.com/permissions">Google Account Permissions page</a>.</p>
    </section>

    <section style="margin-bottom:24px;">
      <h2>07. User Rights &amp; Governing Law (India)</h2>
      <p>You may access, correct, export, or delete your personal information at any time. This Privacy Policy is governed by the laws of India, including the Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023, subject to the jurisdiction of courts in Gandhinagar, Gujarat, India.</p>
    </section>

    <section>
      <h2>08. Contact &amp; Grievance Redressal</h2>
      <p>Grievance Officer: Tilak Popat &middot; Organization: Tilak Popat Films &middot; Location: Uvarsad, Gandhinagar, Gujarat, India &middot; Email: <a href="mailto:support.crestflow@gmail.com">support.crestflow@gmail.com</a>.</p>
    </section>
  </main>
</div>`;

const PUBLIC_ROUTE_META: Record<string, PublicRouteMeta> = {
  '/': {
    title: 'CrestFlow | End-to-End CRM for Freelancers & UPI Invoicing',
    description:
      'CrestFlow is the end-to-end CRM, deliverable tracker, and direct UPI invoicing workspace for freelancers and creators, with optional Google Drive and Gmail integrations.',
    canonicalPath: '/',
    bodyHtml: HOMEPAGE_PREHYDRATION_HTML,
  },
  '/landing': {
    title: 'CrestFlow | End-to-End CRM for Freelancers & UPI Invoicing',
    description:
      'CrestFlow is the end-to-end CRM, deliverable tracker, and direct UPI invoicing workspace for freelancers and creators, with optional Google Drive and Gmail integrations.',
    canonicalPath: '/',
    bodyHtml: HOMEPAGE_PREHYDRATION_HTML,
  },
  '/promo': {
    title: 'CrestFlow | End-to-End CRM for Freelancers & UPI Invoicing',
    description:
      'CrestFlow is the end-to-end CRM, deliverable tracker, and direct UPI invoicing workspace for freelancers and creators, with optional Google Drive and Gmail integrations.',
    canonicalPath: '/',
    bodyHtml: HOMEPAGE_PREHYDRATION_HTML,
  },
  '/privacy': {
    title: 'Privacy Policy | CrestFlow',
    description:
      'CrestFlow Privacy Policy detailing data collection, Google API Services User Data Policy (Limited Use), Drive and Gmail scope usage, retention, deletion, and user rights.',
    canonicalPath: '/privacy',
    bodyHtml: PRIVACY_PREHYDRATION_HTML,
  },
  '/privacy-policy': {
    title: 'Privacy Policy | CrestFlow',
    description:
      'CrestFlow Privacy Policy detailing data collection, Google API Services User Data Policy (Limited Use), Drive and Gmail scope usage, retention, deletion, and user rights.',
    canonicalPath: '/privacy',
    bodyHtml: PRIVACY_PREHYDRATION_HTML,
  },
  '/terms': {
    title: 'Terms of Service | CrestFlow',
    description: 'Terms of Service, acceptable use, and subscription policies for CrestFlow by Tilak Popat Films.',
    canonicalPath: '/terms',
  },
  '/terms-of-service': {
    title: 'Terms of Service | CrestFlow',
    description: 'Terms of Service, acceptable use, and subscription policies for CrestFlow by Tilak Popat Films.',
    canonicalPath: '/terms',
  },
  '/refund': {
    title: 'Cancellation & Refund Policy | CrestFlow',
    description: 'Cancellation and refund terms for CrestFlow Pro subscriptions and services.',
    canonicalPath: '/refund',
  },
  '/refund-policy': {
    title: 'Cancellation & Refund Policy | CrestFlow',
    description: 'Cancellation and refund terms for CrestFlow Pro subscriptions and services.',
    canonicalPath: '/refund',
  },
  '/cookies': {
    title: 'Cookie Policy | CrestFlow',
    description: 'How CrestFlow uses essential session cookies and browser storage.',
    canonicalPath: '/cookies',
  },
  '/cookie-policy': {
    title: 'Cookie Policy | CrestFlow',
    description: 'How CrestFlow uses essential session cookies and browser storage.',
    canonicalPath: '/cookies',
  },
  '/contact': {
    title: 'Contact & Support | CrestFlow',
    description: 'Contact the CrestFlow support and grievance team at Tilak Popat Films for CRM, UPI invoicing, or billing help.',
    canonicalPath: '/contact',
    bodyHtml: CONTACT_PREHYDRATION_HTML,
  },
  '/pricing': {
    title: 'Pricing Plans | CrestFlow',
    description:
      'Transparent, zero-commission freelancer CRM pricing. Start a 7-day free trial, then choose CrestFlow Pro from ₹79/month or ₹1,109/year.',
    canonicalPath: '/pricing',
    bodyHtml: PRICING_PREHYDRATION_HTML,
  },
  '/plans': {
    title: 'Pricing Plans | CrestFlow',
    description:
      'Transparent, zero-commission freelancer CRM pricing. Start a 7-day free trial, then choose CrestFlow Pro from ₹79/month or ₹1,109/year.',
    canonicalPath: '/pricing',
    bodyHtml: PRICING_PREHYDRATION_HTML,
  },
};

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Enriches static SPA HTML with route-accurate metadata and pre-hydration semantic HTML
 * for public routes (/ and /privacy, plus canonical metadata for legal/pricing routes).
 */
export function injectPublicRouteHtml(rawHtml: string, cleanPath: string, baseUrl = 'https://crestflow.space'): string | null {
  const meta = PUBLIC_ROUTE_META[cleanPath];
  if (!meta) return null;

  const normalizedOrigin = baseUrl.replace(/\/+$/, '');
  const fullCanonical = meta.canonicalPath === '/' ? `${normalizedOrigin}/` : `${normalizedOrigin}${meta.canonicalPath}`;
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);

  let html = rawHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/<meta\s+name="title"\s+content="[^"]*"\s*\/?>/i, `<meta name="title" content="${safeTitle}" />`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${fullCanonical}" />`)
    .replace(/<link\s+rel="alternate"\s+hreflang="en-IN"\s+href="[^"]*"\s*\/?>/i, `<link rel="alternate" hreflang="en-IN" href="${fullCanonical}" />`)
    .replace(/<link\s+rel="alternate"\s+hreflang="en"\s+href="[^"]*"\s*\/?>/i, `<link rel="alternate" hreflang="en" href="${fullCanonical}" />`)
    .replace(/<link\s+rel="alternate"\s+hreflang="x-default"\s+href="[^"]*"\s*\/?>/i, `<link rel="alternate" hreflang="x-default" href="${fullCanonical}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${fullCanonical}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:url" content="${fullCanonical}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${safeDesc}" />`);

  if (meta.canonicalPath !== '/') {
    const subpageSchema = buildSubpageJsonLd(meta.canonicalPath, meta.title, meta.description, normalizedOrigin);
    html = html.replace('</head>', `    ${subpageSchema}\n  </head>`);
  }

  if (meta.bodyHtml) {
    if (/<noscript>[\s\S]*?<\/noscript>/i.test(html)) {
      html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, `<noscript>${meta.bodyHtml}</noscript>`);
    } else {
      html = html.replace('<div id="root"></div>', `<div id="root"></div><noscript>${meta.bodyHtml}</noscript>`);
    }
  }

  return html;
}
