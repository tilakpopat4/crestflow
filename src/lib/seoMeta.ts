import { SITE_URL } from './siteConfig';

/**
 * Manages document head metadata dynamically across SPA routes.
 */

export interface PageMeta {
  title: string;
  description: string;
  canonicalPath: string;
}

export const ROUTE_METADATA: Record<string, PageMeta> = {
  dashboard: {
    title: 'CrestFlow | End-to-End CRM for Freelancers & UPI Invoicing',
    description: 'The complete end-to-end CRM for freelancers and creators. Manage clients, track deliverables, automate 6:00 AM invoice delivery, and receive zero-fee direct UPI payments.',
    canonicalPath: '/',
  },
  pricing: {
    title: 'Pricing Plans | CrestFlow',
    description: 'Transparent, zero-commission pricing for freelancers. Start with a 7-day free trial, then choose CrestFlow Pro with automated invoicing and UPI QR codes.',
    canonicalPath: '/pricing',
  },
  terms: {
    title: 'Terms of Service | CrestFlow',
    description: 'Terms of service, usage guidelines, and subscription policies for CrestFlow.',
    canonicalPath: '/terms',
  },
  privacy: {
    title: 'Privacy Policy | CrestFlow',
    description: 'Privacy policy, data protection, and transparency details for CrestFlow users and clients.',
    canonicalPath: '/privacy',
  },
  refund: {
    title: 'Cancellation & Refund Policy | CrestFlow',
    description: 'Cancellation and refund terms for CrestFlow Pro subscriptions and services.',
    canonicalPath: '/refund',
  },
  cookies: {
    title: 'Cookie Policy | CrestFlow',
    description: 'How CrestFlow uses essential session cookies and browser storage.',
    canonicalPath: '/cookies',
  },
  contact: {
    title: 'Contact & Support | CrestFlow',
    description: 'Get in touch with the CrestFlow support and grievance team.',
    canonicalPath: '/contact',
  },
  login: {
    title: 'Sign In | CrestFlow',
    description: 'Sign in to access your CrestFlow dashboard, automated invoicing, and client portals.',
    canonicalPath: '/login',
  },
  signup: {
    title: 'Sign Up | CrestFlow',
    description: 'Create your CrestFlow account to manage clients and collect direct UPI payments with zero fees.',
    canonicalPath: '/signup',
  },
};

export function updatePageMeta(route: string): void {
  if (typeof document === 'undefined') return;
  const meta = ROUTE_METADATA[route] || ROUTE_METADATA.dashboard;

  document.title = meta.title;

  let descEl = document.querySelector('meta[name="description"]');
  if (!descEl) {
    descEl = document.createElement('meta');
    descEl.setAttribute('name', 'description');
    document.head.appendChild(descEl);
  }
  descEl.setAttribute('content', meta.description);

  let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (canonicalEl) {
    const origin = typeof window !== 'undefined' ? window.location.origin : SITE_URL;
    canonicalEl.href = `${origin}${meta.canonicalPath}`;
  }
}
