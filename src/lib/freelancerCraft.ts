import { ProjectCategory, ProjectLinks, UserProfile } from '../types';

export type FreelancerCraftId = 'web_dev' | 'video' | 'design' | 'consulting' | 'custom';

export interface CraftLinkFieldConfig {
  key: keyof ProjectLinks;
  label: string;
  placeholder: string;
}

export interface FreelancerCraftConfig {
  id: FreelancerCraftId;
  badgeLabel: string;
  showWorkLogs: boolean;
  showProjects: boolean;
  defaultClientTab: 'work' | 'projects';
  defaultProjectCategory: ProjectCategory;
  perUnitTitle: string;
  perUnitSubtitle: string;
  perUnitBadge: string;
  perUnitRateSuffix: string;
  defaultRateLabel: string;
  defaultRateSubtext: string;
  showShootRate: boolean;
  websiteRateLabel: string;
  websiteRateSubtext: string;
  projectTabSubtitle: string;
  linkFields: CraftLinkFieldConfig[];
  vaultTitle: string;
  vaultPlaceholderLabel: string;
  notesPlaceholder: string;
}

const CRAFT_CONFIGS: Record<FreelancerCraftId, FreelancerCraftConfig> = {
  web_dev: {
    id: 'web_dev',
    badgeLabel: 'Web & App Developer',
    showWorkLogs: false,
    showProjects: true,
    defaultClientTab: 'projects',
    defaultProjectCategory: 'web_dev',
    perUnitTitle: 'Per Milestone / Project',
    perUnitSubtitle: 'Billed per milestone or feature',
    perUnitBadge: 'Per Milestone',
    perUnitRateSuffix: ' / milestone',
    defaultRateLabel: 'Sprint / Unit Rate',
    defaultRateSubtext: 'Per feature / milestone',
    showShootRate: false,
    websiteRateLabel: 'Website / App Build Rate',
    websiteRateSubtext: 'Base fixed-scope build',
    projectTabSubtitle:
      'Manage milestones, staging/repo links, env credentials, and client handover.',
    linkFields: [
      { key: 'stagingUrl', label: 'Staging / Preview', placeholder: 'https://staging.example.com' },
      { key: 'liveUrl', label: 'Production / Live', placeholder: 'https://example.com' },
      { key: 'repoUrl', label: 'GitHub / Git Repo', placeholder: 'https://github.com/org/repo' },
      { key: 'designUrl', label: 'Figma / Spec', placeholder: 'https://figma.com/file/...' },
      { key: 'driveUrl', label: 'Docs / Assets', placeholder: 'https://drive.google.com/...' },
    ],
    vaultTitle: 'Staging Logins & Env Refs',
    vaultPlaceholderLabel: 'Label (e.g. WP / Vercel)',
    notesPlaceholder:
      'DNS records, hosting renewal date, deployment steps, or client handover instructions...',
  },
  video: {
    id: 'video',
    badgeLabel: 'Video & Motion Editor',
    showWorkLogs: true,
    showProjects: true,
    defaultClientTab: 'work',
    defaultProjectCategory: 'video',
    perUnitTitle: 'Per Reel / Deliverable',
    perUnitSubtitle: 'Calculated per video item',
    perUnitBadge: 'Per-Reel Rate',
    perUnitRateSuffix: ' / reel',
    defaultRateLabel: 'Default Reel Rate',
    defaultRateSubtext: 'Per video edit',
    showShootRate: true,
    websiteRateLabel: 'Campaign / Web Rate',
    websiteRateSubtext: 'Full launch / website',
    projectTabSubtitle:
      'Track full launch campaigns, multi-part edits, review links & master exports.',
    linkFields: [
      { key: 'stagingUrl', label: 'Frame.io / Review Cut', placeholder: 'https://frame.io/...' },
      { key: 'liveUrl', label: 'Published Video', placeholder: 'https://youtube.com/...' },
      { key: 'driveUrl', label: 'Raw Footage Drive', placeholder: 'https://drive.google.com/...' },
      { key: 'designUrl', label: 'Moodboard / Script', placeholder: 'https://notion.so/...' },
      { key: 'repoUrl', label: 'Music / SFX License', placeholder: 'https://artlist.io/...' },
    ],
    vaultTitle: 'Footage, Review & License Refs',
    vaultPlaceholderLabel: 'Label (e.g. Frame.io / Drive)',
    notesPlaceholder:
      'Aspect ratios (9:16 / 16:9), LUTs, caption style, audio stems, or delivery specs...',
  },
  design: {
    id: 'design',
    badgeLabel: 'Brand & UI Designer',
    showWorkLogs: true,
    showProjects: true,
    defaultClientTab: 'projects',
    defaultProjectCategory: 'design',
    perUnitTitle: 'Per Screen / Deliverable',
    perUnitSubtitle: 'Calculated per design asset or milestone',
    perUnitBadge: 'Per Deliverable',
    perUnitRateSuffix: ' / asset',
    defaultRateLabel: 'Per Asset / Screen Rate',
    defaultRateSubtext: 'Per deliverable',
    showShootRate: false,
    websiteRateLabel: 'Full Brand / UI System',
    websiteRateSubtext: 'Fixed design sprint',
    projectTabSubtitle:
      'Organize Figma prototypes, brand kits, revision rounds & developer handoff.',
    linkFields: [
      { key: 'designUrl', label: 'Figma / Prototype', placeholder: 'https://figma.com/file/...' },
      { key: 'stagingUrl', label: 'Preview / Deck', placeholder: 'https://pitch.com/...' },
      { key: 'driveUrl', label: 'Brand Assets Drive', placeholder: 'https://drive.google.com/...' },
      { key: 'liveUrl', label: 'Live Site / Launch', placeholder: 'https://example.com' },
      { key: 'repoUrl', label: 'Design Tokens / Repo', placeholder: 'https://github.com/...' },
    ],
    vaultTitle: 'Font Licenses & Brand Portal Refs',
    vaultPlaceholderLabel: 'Label (e.g. Font / Brand Kit)',
    notesPlaceholder:
      'Color hex codes, font licenses, export formats (SVG/PNG/PDF), or dev handoff notes...',
  },
  consulting: {
    id: 'consulting',
    badgeLabel: 'Strategy & Consulting',
    showWorkLogs: true,
    showProjects: true,
    defaultClientTab: 'projects',
    defaultProjectCategory: 'consulting',
    perUnitTitle: 'Per Session / Deliverable',
    perUnitSubtitle: 'Calculated per call, audit, or deliverable',
    perUnitBadge: 'Per Session',
    perUnitRateSuffix: ' / session',
    defaultRateLabel: 'Session / Audit Rate',
    defaultRateSubtext: 'Per call or deliverable',
    showShootRate: false,
    websiteRateLabel: 'Full Growth / Audit Sprint',
    websiteRateSubtext: 'Fixed engagement',
    projectTabSubtitle:
      'Track audits, strategy roadmaps, client workshops & milestone billing.',
    linkFields: [
      { key: 'designUrl', label: 'Audit Doc / Notion', placeholder: 'https://notion.so/...' },
      { key: 'stagingUrl', label: 'Loom / Call Recording', placeholder: 'https://loom.com/...' },
      { key: 'liveUrl', label: 'Client Website', placeholder: 'https://example.com' },
      { key: 'driveUrl', label: 'Shared Reports Drive', placeholder: 'https://drive.google.com/...' },
      { key: 'repoUrl', label: 'Analytics / Dashboard', placeholder: 'https://analytics.google.com/...' },
    ],
    vaultTitle: 'Analytics & Tool Access Refs',
    vaultPlaceholderLabel: 'Label (e.g. GA4 / Search Console)',
    notesPlaceholder:
      'KPI baselines, stakeholder contacts, next review call agenda, and action items...',
  },
  custom: {
    id: 'custom',
    badgeLabel: 'Multi-Craft Freelancer',
    showWorkLogs: true,
    showProjects: true,
    defaultClientTab: 'work',
    defaultProjectCategory: 'custom',
    perUnitTitle: 'Per Deliverable / Unit',
    perUnitSubtitle: 'Calculated per deliverable or project unit',
    perUnitBadge: 'Per Deliverable',
    perUnitRateSuffix: ' / item',
    defaultRateLabel: 'Default Unit Rate',
    defaultRateSubtext: 'Per deliverable',
    showShootRate: true,
    websiteRateLabel: 'Fixed Project Rate',
    websiteRateSubtext: 'One-off build / sprint',
    projectTabSubtitle:
      'Built for web builds, design sprints & fixed-scope client projects.',
    linkFields: [
      { key: 'stagingUrl', label: 'Staging / Preview', placeholder: 'https://staging.example.com' },
      { key: 'liveUrl', label: 'Production / Live', placeholder: 'https://example.com' },
      { key: 'repoUrl', label: 'GitHub / Git Repo', placeholder: 'https://github.com/org/repo' },
      { key: 'designUrl', label: 'Figma / Design', placeholder: 'https://figma.com/file/...' },
      { key: 'driveUrl', label: 'Drive / Assets', placeholder: 'https://drive.google.com/...' },
    ],
    vaultTitle: 'Staging Logins / Setup Refs',
    vaultPlaceholderLabel: 'Label (e.g. Admin / Portal)',
    notesPlaceholder:
      'Delivery specs, credentials notes, renewal dates, or client handover instructions...',
  },
};

export function resolveFreelancerCraft(profile?: Pick<UserProfile, 'professionalTitle'> | null): FreelancerCraftId {
  const title = (profile?.professionalTitle || '').toLowerCase();
  if (!title) return 'custom';
  if (/web|dev|developer|engineer|software|full\s*stack|frontend|backend|app|react|shopify|wordpress|code/.test(title)) {
    return 'web_dev';
  }
  if (/video|editor|motion|reel|film|colorist|youtube|cinema/.test(title)) {
    return 'video';
  }
  if (/design|ui|ux|brand|graphic|illustrator|figma|product/.test(title)) {
    return 'design';
  }
  if (/consult|strateg|copy|market|seo|growth|coach|studio/.test(title)) {
    return 'consulting';
  }
  return 'custom';
}

export function getFreelancerCraftConfig(profile?: Pick<UserProfile, 'professionalTitle'> | null): FreelancerCraftConfig {
  const craftId = resolveFreelancerCraft(profile);
  return CRAFT_CONFIGS[craftId];
}
