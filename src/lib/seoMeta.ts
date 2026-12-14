import { SITE_URL } from './siteConfig';

/**
 * Manages document head metadata dynamically across SPA routes (title, description,
 * robots, canonical, OpenGraph, and Twitter cards).
 */

export interface PageMeta {
  title: string;
  description: string;
  canonicalPath: string;
  robots?: string;
}

const INDEX_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const NOINDEX_ROBOTS = 'noindex, nofollow';

export const ROUTE_METADATA: Record<string, PageMeta> = {
  landing: {
    title: 'CrestFlow | End-to-End CRM for Freelancers & UPI Invoicing',
    description:
      'Manage freelance clients, track deliverables, automate GST PDF & zero-fee UPI QR invoices, and share your creator portfolio. Start a 7-day free trial.',
    canonicalPath: '/',
    robots: INDEX_ROBOTS,
  },
  dashboard: {
    title: 'CrestFlow | End-to-End CRM for Freelancers & UPI Invoicing',
    description:
      'Manage freelance clients, track deliverables, automate GST PDF & zero-fee UPI QR invoices, and share your creator portfolio. Start a 7-day free trial.',
    canonicalPath: '/',
    robots: INDEX_ROBOTS,
  },
  pricing: {
    title: 'Pricing Plans | CrestFlow',
    description:
      'Transparent, zero-commission freelancer CRM pricing. Start a 7-day free trial, then choose CrestFlow Pro from ₹58/month.',
    canonicalPath: '/pricing',
    robots: INDEX_ROBOTS,
  },
  terms: {
    title: 'Terms of Service | CrestFlow',
    description:
      'Terms of service, acceptable use guidelines, and subscription policies for CrestFlow freelancer CRM and UPI invoicing.',
    canonicalPath: '/terms',
    robots: INDEX_ROBOTS,
  },
  privacy: {
    title: 'Privacy Policy | CrestFlow',
    description:
      'CrestFlow Privacy Policy detailing data protection, Google API Limited Use compliance, retention, deletion, and user rights.',
    canonicalPath: '/privacy',
    robots: INDEX_ROBOTS,
  },
  refund: {
    title: 'Cancellation & Refund Policy | CrestFlow',
    description:
      'Transparent cancellation and refund terms for CrestFlow Pro monthly, quarterly, and yearly subscriptions.',
    canonicalPath: '/refund',
    robots: INDEX_ROBOTS,
  },
  cookies: {
    title: 'Cookie Policy | CrestFlow',
    description:
      'Learn how CrestFlow uses essential session cookies and browser storage without third-party advertising trackers.',
    canonicalPath: '/cookies',
    robots: INDEX_ROBOTS,
  },
  contact: {
    title: 'Contact & Support | CrestFlow',
    description:
      'Contact the CrestFlow support and grievance team at Tilak Popat Films for CRM, UPI invoicing, or billing help.',
    canonicalPath: '/contact',
    robots: INDEX_ROBOTS,
  },
  login: {
    title: 'Sign In | CrestFlow',
    description: 'Sign in to access your CrestFlow workspace, automated invoicing, and client portals.',
    canonicalPath: '/login',
    robots: NOINDEX_ROBOTS,
  },
  signup: {
    title: 'Sign Up | CrestFlow',
    description: 'Create your CrestFlow account to manage clients and collect direct zero-fee UPI payments.',
    canonicalPath: '/signup',
    robots: NOINDEX_ROBOTS,
  },
  clients: {
    title: 'Clients | CrestFlow',
    description: 'Manage freelance clients, retainers, and billing cycles in CrestFlow.',
    canonicalPath: '/clients',
    robots: NOINDEX_ROBOTS,
  },
  work: {
    title: 'Work Log | CrestFlow',
    description: 'Track client deliverables and approvals in CrestFlow.',
    canonicalPath: '/work',
    robots: NOINDEX_ROBOTS,
  },
  invoices: {
    title: 'Invoices | CrestFlow',
    description: 'Create and manage GST & UPI QR invoices in CrestFlow.',
    canonicalPath: '/invoices',
    robots: NOINDEX_ROBOTS,
  },
  reviews: {
    title: 'Client Reviews | CrestFlow',
    description: 'Collect and approve client testimonials in CrestFlow.',
    canonicalPath: '/reviews',
    robots: NOINDEX_ROBOTS,
  },
  profile: {
    title: 'Profile & Settings | CrestFlow',
    description: 'Manage your CrestFlow freelancer profile, UPI ID, and integrations.',
    canonicalPath: '/profile',
    robots: NOINDEX_ROBOTS,
  },
  billing: {
    title: 'Billing & Subscription | CrestFlow',
    description: 'Manage your CrestFlow Pro subscription and billing history.',
    canonicalPath: '/billing',
    robots: NOINDEX_ROBOTS,
  },
  admin: {
    title: 'Admin Console | CrestFlow',
    description: 'CrestFlow administrative workspace.',
    canonicalPath: '/admin',
    robots: NOINDEX_ROBOTS,
  },
  feature_tile: {
    title: 'Clients Management | FeatureTile Preview',
    description: 'Monochrome FeatureTile component preview for Clients Management.',
    canonicalPath: '/feature-tile',
    robots: NOINDEX_ROBOTS,
  },
  utils: {
    title: 'Utils | CrestFlow',
    description: 'CrestFlow workspace utilities.',
    canonicalPath: '/utils',
    robots: NOINDEX_ROBOTS,
  },
  not_found: {
    title: 'Page Not Found | CrestFlow',
    description: 'The requested page could not be found on CrestFlow.',
    canonicalPath: '/404',
    robots: NOINDEX_ROBOTS,
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function updatePageMeta(route: string): void {
  if (typeof document === 'undefined') return;
  const meta = ROUTE_METADATA[route] || ROUTE_METADATA.dashboard;
  const origin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : SITE_URL;
  const canonicalHref = meta.canonicalPath === '/' ? `${origin}/` : `${origin}${meta.canonicalPath}`;

  document.title = meta.title;
  upsertMeta('name', 'title', meta.title);
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots || INDEX_ROBOTS);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', canonicalHref);
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:url', canonicalHref);

  let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.href = canonicalHref;
}
