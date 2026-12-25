export type PortfolioThemePreset = 'studio_dark' | 'editorial_light' | 'bold_color';
export type PortfolioAvailability = 'open' | 'limited' | 'closed';
export type PortfolioMediaType = 'youtube' | 'vimeo' | 'drive' | 'image' | 'link';
export type PortfolioWorkStatus = 'draft' | 'published';

export type PortfolioCtaLabel =
  | 'Work with me'
  | 'Book a discovery call'
  | 'Start a project'
  | 'Request a quote';

export interface PortfolioServiceItem {
  id: string;
  name: string;
  startingPriceInr?: number;
}

export interface PortfolioSocialLinks {
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  x?: string;
  website?: string;
}

export interface PortfolioClientEntry {
  id: string;
  name: string;
  subtitle?: string;
  workSummary?: string;
  email?: string;
  avatarUrl?: string;
  socialUrl?: string;
}

export type PortfolioCategorySlug = 'video' | 'design' | 'code' | 'studio' | 'unicorn';

export interface PublicPortfolioProfile {
  userId: string;
  username: string;
  isPublished: boolean;
  searchIndexable: boolean;
  themePreset: PortfolioThemePreset;
  accentColor: string;
  portfolioCategory?: PortfolioCategorySlug;
  name: string;
  jobTitle: string;
  headline: string;
  bio: string;
  aboutText: string;
  heroQuote?: string;
  heroQuoteAuthor?: string;
  videoShowcaseTitle?: string;
  videoShowcaseSubtitle?: string;
  imageShowcaseTitle?: string;
  imageShowcaseSubtitle?: string;
  availability: PortfolioAvailability;
  responseTimeText: string;
  location?: string;
  freelanceStartDate?: string;
  coverImageUrl?: string;
  photoURL?: string;
  ctaLabel: PortfolioCtaLabel;
  showContactButton: boolean;
  publicContactEmail?: string;
  publicWhatsApp?: string;
  services: PortfolioServiceItem[];
  skills: string[];
  highlights: string[];
  hashtags?: string[];
  featuredClients?: PortfolioClientEntry[];
  socialLinks: PortfolioSocialLinks;
  sectionOrder: Array<'works' | 'testimonials'>;
  showWorks: boolean;
  showTestimonials: boolean;
  updatedAt: number;
}

export interface PortfolioWorkItem {
  id: string;
  userId: string;
  title: string;
  category: string;
  year: string;
  clientLabel?: string;
  description: string;
  mediaType: PortfolioMediaType;
  mediaUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
  isPortrait: boolean;
  featured: boolean;
  status: PortfolioWorkStatus;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface PortfolioTestimonial {
  id: string;
  clientName: string;
  clientPhotoUrl?: string;
  projectName?: string;
  rating: number;
  feedbackText: string;
  createdAt: number;
}

export interface PublicPortfolioResponse {
  success: boolean;
  profile: PublicPortfolioProfile;
  works: PortfolioWorkItem[];
  testimonials: PortfolioTestimonial[];
  boardClients?: PortfolioClientEntry[];
  acceptingRequests: boolean;
  expiryGraceActive?: boolean;
  turnstileSiteKey?: string;
  firebaseProjectId?: string;
  firebaseDatabaseId?: string;
}

export interface PortfolioWeeklyStatsBucket {
  weekKey: string;
  views: number;
  submissions: number;
}

export interface PortfolioStatsSummary {
  buckets: PortfolioWeeklyStatsBucket[];
  totalViews: number;
  totalSubmissions: number;
  thisWeekViews: number;
  thisWeekSubmissions: number;
  currentWeekKey: string;
}
