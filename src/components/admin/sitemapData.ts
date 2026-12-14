export type PageCategory = 'public' | 'client' | 'workspace' | 'admin';

export interface SitemapPageItem {
  id: string;
  name: string;
  path: string;
  samplePath: string;
  category: PageCategory;
  description: string;
  accessLevel: 'Public' | 'Client' | 'Authenticated Freelancer' | 'Super Admin';
  inXmlSitemap: boolean;
}

export const SITEMAP_PAGES: SitemapPageItem[] = [
  // 1. Public Marketing & Legal Pages
  {
    id: 'pricing',
    name: 'Pricing & Membership Plans',
    path: '/pricing',
    samplePath: '/pricing',
    category: 'public',
    description: 'Compare 7-day free trial and CrestFlow Pro plans with direct Razorpay checkout.',
    accessLevel: 'Public',
    inXmlSitemap: true,
  },
  {
    id: 'billing',
    name: 'Subscription Billing & Checkout',
    path: '/billing',
    samplePath: '/billing',
    category: 'public',
    description: 'Instant Razorpay / UPI checkout gateway and cardless 7-day free trial management.',
    accessLevel: 'Public',
    inXmlSitemap: true,
  },
  {
    id: 'contact',
    name: 'Contact & Support',
    path: '/contact',
    samplePath: '/contact',
    category: 'public',
    description: 'Automated inquiry intake dispatches directly to support.crestflow@gmail.com with 48h SLA auto-reply.',
    accessLevel: 'Public',
    inXmlSitemap: true,
  },
  {
    id: 'privacy',
    name: 'Privacy Policy',
    path: '/privacy',
    samplePath: '/privacy',
    category: 'public',
    description: 'Data security practices, Firestore isolation, and privacy disclosures.',
    accessLevel: 'Public',
    inXmlSitemap: true,
  },
  {
    id: 'terms',
    name: 'Terms of Service',
    path: '/terms',
    samplePath: '/terms',
    category: 'public',
    description: 'Platform service level agreements, acceptable usage, and liability terms.',
    accessLevel: 'Public',
    inXmlSitemap: true,
  },
  {
    id: 'refund',
    name: 'Cancellation & Refund Policy',
    path: '/refund',
    samplePath: '/refund',
    category: 'public',
    description: 'Razorpay subscription cancellation rules and payment refund policies.',
    accessLevel: 'Public',
    inXmlSitemap: true,
  },
  {
    id: 'cookies',
    name: 'Cookie Policy',
    path: '/cookies',
    samplePath: '/cookies',
    category: 'public',
    description: 'Essential session cookie and local browser storage disclosures.',
    accessLevel: 'Public',
    inXmlSitemap: true,
  },
  {
    id: 'not_found',
    name: '404 Error Screen',
    path: '/404',
    samplePath: '/404',
    category: 'public',
    description: 'Custom animated retro TV not found page with one-click return to app.',
    accessLevel: 'Public',
    inXmlSitemap: false,
  },

  // 2. Public Freelancer & Client Portals
  {
    id: 'user_onboarding',
    name: 'Public Creator Portfolio & Direct Onboarding',
    path: '/portfolio/:username',
    samplePath: '/portfolio/tilakpopat',
    category: 'client',
    description: 'Public creator portfolio with work showcase, reviews, and direct project inquiry intake.',
    accessLevel: 'Public',
    inXmlSitemap: true,
  },
  {
    id: 'client_feedback',
    name: 'Client Testimonial & Review Form',
    path: '/?feedback=true',
    samplePath: '/?feedback=true',
    category: 'client',
    description: 'Direct star rating and testimonial intake form for completed client deliverables.',
    accessLevel: 'Client',
    inXmlSitemap: false,
  },

  // 3. Authenticated Freelancer Workspace Tabs
  {
    id: 'ws_dashboard',
    name: 'Freelancer Dashboard',
    path: '/dashboard',
    samplePath: '/dashboard',
    category: 'workspace',
    description: 'Live revenue comparisons, career streak counters, metrics, and client distribution charts.',
    accessLevel: 'Authenticated Freelancer',
    inXmlSitemap: false,
  },
  {
    id: 'ws_clients',
    name: 'Client & Retainer Manager',
    path: '/clients',
    samplePath: '/clients',
    category: 'workspace',
    description: 'Client roster, billing rates, sub-client assignments, and incoming onboarding briefs.',
    accessLevel: 'Authenticated Freelancer',
    inXmlSitemap: false,
  },
  {
    id: 'ws_work',
    name: 'Work Log & Reel Tracker',
    path: '/work',
    samplePath: '/work',
    category: 'workspace',
    description: 'Delivery log tracking videos, reels, shooting schedules, and completion dates.',
    accessLevel: 'Authenticated Freelancer',
    inXmlSitemap: false,
  },
  {
    id: 'ws_invoices',
    name: 'Invoice Creation & Billing',
    path: '/invoices',
    samplePath: '/invoices',
    category: 'workspace',
    description: 'Professional invoice generator with PDF exports, payment status flags, and UPI QR codes.',
    accessLevel: 'Authenticated Freelancer',
    inXmlSitemap: false,
  },
  {
    id: 'ws_reviews',
    name: 'Testimonials & Reviews Hub',
    path: '/reviews',
    samplePath: '/reviews',
    category: 'workspace',
    description: 'Review moderation and testimonial showcases for freelancer credibility.',
    accessLevel: 'Authenticated Freelancer',
    inXmlSitemap: false,
  },
  {
    id: 'ws_onboarding',
    name: 'Client Intake Hub & QR Code',
    path: '/onboarding',
    samplePath: '/onboarding',
    category: 'workspace',
    description: 'Freelancer control center for managing incoming onboarding leads and copying public links.',
    accessLevel: 'Authenticated Freelancer',
    inXmlSitemap: false,
  },
  {
    id: 'ws_profile',
    name: 'Account, Handle & AI Settings',
    path: '/profile',
    samplePath: '/profile',
    category: 'workspace',
    description: 'Customize public username, bio, career start date, UPI ID, and Gemini API keys.',
    accessLevel: 'Authenticated Freelancer',
    inXmlSitemap: false,
  },

  // 4. Admin Command Center
  {
    id: 'admin_center',
    name: 'Admin Command Center (Dedicated Subdomain)',
    path: 'https://admin.crestflow.space',
    samplePath: 'https://admin.crestflow.space',
    category: 'admin',
    description: 'Standalone Admin portal isolated on admin.crestflow.space: user subscriptions, VIP whitelist, platform history, email mailers, and sitemaps.',
    accessLevel: 'Super Admin',
    inXmlSitemap: false,
  },
];

