import {
  Client,
  ClientProject,
  ProjectCategory,
  ProjectMilestone,
  ProjectScopeItem,
  ServiceRequest,
} from '../types';
import { formatCurrencyAmount } from './currencyUtils';
import { parseYMDToTimestamp } from './dateUtils';
import { generateUUID } from './utils';

export interface ProjectTemplateOption {
  id: ProjectCategory;
  label: string;
  subtitle: string;
  defaultRevisions: number;
  defaultTechStack: string[];
  milestonePresets: Array<{ title: string; ratio: number }>;
  scopePresets: string[];
}

export const PROJECT_TEMPLATES: ProjectTemplateOption[] = [
  {
    id: 'web_dev',
    label: 'Web / App Build',
    subtitle: 'Sites, SaaS, e-commerce, APIs',
    defaultRevisions: 2,
    defaultTechStack: ['React', 'TypeScript', 'Tailwind'],
    milestonePresets: [
      { title: 'Kickoff & Architecture Advance (30%)', ratio: 0.3 },
      { title: 'Staging Build & Core Features (40%)', ratio: 0.4 },
      { title: 'QA, Launch & Source Handover (30%)', ratio: 0.3 },
    ],
    scopePresets: [
      'Responsive UI & mobile breakpoints',
      'Staging deployment & preview link',
      'SEO meta tags, favicon & performance pass',
      'Production deploy, SSL & handover docs',
    ],
  },
  {
    id: 'design',
    label: 'Brand & UI Design',
    subtitle: 'Figma systems, landing UI, branding',
    defaultRevisions: 3,
    defaultTechStack: ['Figma'],
    milestonePresets: [
      { title: 'Discovery & Moodboard Advance (40%)', ratio: 0.4 },
      { title: 'High-Fidelity Design & Prototype (40%)', ratio: 0.4 },
      { title: 'Final Assets & Design System Export (20%)', ratio: 0.2 },
    ],
    scopePresets: [
      'Wireframes & visual direction',
      'Desktop + mobile responsive frames',
      'Component library & style tokens',
      'Exported SVG/PNG & developer handoff',
    ],
  },
  {
    id: 'video',
    label: 'Campaign / Launch Film',
    subtitle: 'One-off edit, commercial, YouTube',
    defaultRevisions: 2,
    defaultTechStack: ['Premiere Pro', 'After Effects'],
    milestonePresets: [
      { title: 'Booking & Script/Cut Advance (50%)', ratio: 0.5 },
      { title: 'Final Master, Color & Sound Export (50%)', ratio: 0.5 },
    ],
    scopePresets: [
      'Rough cut & pacing approval',
      'Motion graphics & captions',
      'Color grade & audio mix',
      'Final 4K / 1080p masters delivered',
    ],
  },
  {
    id: 'consulting',
    label: 'Audit / Consulting',
    subtitle: 'CRO, SEO, architecture, sprint',
    defaultRevisions: 1,
    defaultTechStack: ['Audit', 'Roadmap'],
    milestonePresets: [
      { title: 'Audit Kickoff Fee (50%)', ratio: 0.5 },
      { title: 'Final Report & Walkthrough Call (50%)', ratio: 0.5 },
    ],
    scopePresets: [
      'Full discovery & bottleneck review',
      'Actionable priority roadmap',
      'Recorded walkthrough / live handoff',
    ],
  },
  {
    id: 'custom',
    label: 'Custom One-Off',
    subtitle: 'Flexible scope & milestones',
    defaultRevisions: 2,
    defaultTechStack: [],
    milestonePresets: [
      { title: 'Project Advance (50%)', ratio: 0.5 },
      { title: 'Final Delivery (50%)', ratio: 0.5 },
    ],
    scopePresets: ['Core deliverable completed', 'Client sign-off & handover'],
  },
];

export function buildProjectFromTemplate(params: {
  title: string;
  category: ProjectCategory;
  totalBudget: number;
  deadline?: number;
  summary?: string;
}): ClientProject {
  const tpl = PROJECT_TEMPLATES.find((t) => t.id === params.category) || PROJECT_TEMPLATES[0];
  const budget = Math.max(0, Math.round(params.totalBudget));
  const now = Date.now();

  let allocated = 0;
  const milestones: ProjectMilestone[] = tpl.milestonePresets.map((preset, idx) => {
    const isLast = idx === tpl.milestonePresets.length - 1;
    const amount = isLast ? Math.max(0, budget - allocated) : Math.round(budget * preset.ratio);
    allocated += amount;
    return {
      id: generateUUID(),
      title: preset.title,
      amount,
      status: 'pending',
    };
  });

  const scopeItems: ProjectScopeItem[] = tpl.scopePresets.map((label) => ({
    id: generateUUID(),
    label,
    done: false,
  }));

  return {
    id: generateUUID(),
    title: params.title.trim(),
    category: params.category,
    status: 'in_progress',
    summary: params.summary?.trim() || '',
    totalBudget: budget,
    startDate: now,
    deadline: params.deadline,
    techStack: [...tpl.defaultTechStack],
    revisionsIncluded: tpl.defaultRevisions,
    revisionsUsed: 0,
    milestones,
    scopeItems,
    links: {},
    credentials: [],
    handoverNotes: '',
    createdAt: now,
    updatedAt: now,
  };
}

export function computeProjectMetrics(project: ClientProject) {
  const milestoneTotal = project.milestones.reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
  const invoicedAmount = project.milestones
    .filter((m) => m.status === 'invoiced')
    .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
  const readyToInvoiceAmount = project.milestones
    .filter((m) => m.status === 'completed')
    .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
  const completedMilestones = project.milestones.filter(
    (m) => m.status === 'completed' || m.status === 'invoiced',
  ).length;
  const doneScope = project.scopeItems.filter((s) => s.done).length;
  const scopePct =
    project.scopeItems.length > 0
      ? Math.round((doneScope / project.scopeItems.length) * 100)
      : completedMilestones > 0 && project.milestones.length > 0
        ? Math.round((completedMilestones / project.milestones.length) * 100)
        : 0;

  const isOverRevisions =
    project.revisionsIncluded > 0 && project.revisionsUsed > project.revisionsIncluded;
  const isOverdue =
    typeof project.deadline === 'number' &&
    project.deadline > 0 &&
    project.status !== 'completed' &&
    project.deadline < Date.now();

  return {
    effectiveBudget: project.totalBudget > 0 ? project.totalBudget : milestoneTotal,
    invoicedAmount,
    readyToInvoiceAmount,
    completedMilestones,
    doneScope,
    scopePct,
    isOverRevisions,
    isOverdue,
  };
}

export function formatProjectStatusUpdate(client: Client, project: ClientProject): string {
  const metrics = computeProjectMetrics(project);
  const lines: string[] = [
    `Project Update: ${project.title} (${client.name})`,
    `Status: ${project.status.replace('_', ' ').toUpperCase()} | Scope Progress: ${metrics.scopePct}% (${metrics.doneScope}/${project.scopeItems.length} items)`,
    `Milestones: ${metrics.completedMilestones}/${project.milestones.length} completed | Invoiced: ${formatCurrencyAmount(metrics.invoicedAmount, client.currency)} / ${formatCurrencyAmount(metrics.effectiveBudget, client.currency)}`,
  ];

  if (project.links.stagingUrl) lines.push(`Staging / Preview: ${project.links.stagingUrl}`);
  if (project.links.liveUrl) lines.push(`Live URL: ${project.links.liveUrl}`);
  if (project.links.designUrl) lines.push(`Design Link: ${project.links.designUrl}`);

  const nextMilestone = project.milestones.find(
    (m) => m.status === 'in_progress' || m.status === 'pending',
  );
  if (nextMilestone) {
    lines.push(
      `Next Milestone: ${nextMilestone.title} (${formatCurrencyAmount(nextMilestone.amount, client.currency)})`,
    );
  }
  return lines.join('\n');
}

function inferCategoryFromServiceType(serviceType?: string): ProjectCategory {
  const s = (serviceType || '').toLowerCase();
  if (/web|app|site|dev|code|software|saas|frontend|backend/.test(s)) return 'web_dev';
  if (/design|ui|ux|brand|figma|logo/.test(s)) return 'design';
  if (/video|reel|edit|film|motion|youtube/.test(s)) return 'video';
  if (/audit|consult|strategy|seo|marketing/.test(s)) return 'consulting';
  return 'custom';
}

export function buildProjectFromServiceRequest(request: ServiceRequest): ClientProject | null {
  const brief = request.projectBrief;
  const hasBrief = !!(
    brief &&
    (brief.title ||
      brief.category ||
      brief.budget ||
      brief.deadline ||
      (brief.techStack && brief.techStack.length > 0) ||
      (brief.deliverables && brief.deliverables.length > 0) ||
      brief.designUrl ||
      brief.repoUrl ||
      brief.liveUrl)
  );
  const hasMeta = !!(request.serviceType || request.budgetRange || request.timeline || request.referenceLinks);

  if (!hasBrief && !hasMeta) return null;

  const category: ProjectCategory =
    brief?.category || inferCategoryFromServiceType(request.serviceType);
  const title =
    brief?.title?.trim() ||
    (request.serviceType ? `${request.serviceType} Project` : `${request.clientName} Project`);
  const parsedBudget =
    typeof brief?.budget === 'number' && brief.budget > 0
      ? brief.budget
      : Number(String(request.budgetRange || '').replace(/[^0-9.]/g, '')) || 0;
  const deadline =
    brief?.deadline && /^\d{4}-\d{2}-\d{2}$/.test(brief.deadline)
      ? parseYMDToTimestamp(brief.deadline)
      : undefined;

  const summaryParts: string[] = [];
  if (request.projectDetails?.trim()) summaryParts.push(request.projectDetails.trim());
  if (request.budgetRange) summaryParts.push(`Budget range: ${request.budgetRange}`);
  if (request.timeline) summaryParts.push(`Requested timeline: ${request.timeline}`);

  const project = buildProjectFromTemplate({
    title,
    category,
    totalBudget: parsedBudget,
    deadline,
    summary: summaryParts.join('\n'),
  });

  if (brief?.techStack && brief.techStack.length > 0) {
    project.techStack = brief.techStack;
  }
  if (brief?.deliverables && brief.deliverables.length > 0) {
    project.scopeItems = brief.deliverables.map((label) => ({
      id: generateUUID(),
      label,
      done: false,
    }));
  }
  project.links = {
    ...(brief?.designUrl ? { designUrl: brief.designUrl } : {}),
    ...(brief?.repoUrl ? { repoUrl: brief.repoUrl } : {}),
    ...(brief?.liveUrl ? { liveUrl: brief.liveUrl } : {}),
    ...(!brief?.designUrl && !brief?.liveUrl && request.referenceLinks
      ? { stagingUrl: request.referenceLinks }
      : {}),
  };

  return project;
}
