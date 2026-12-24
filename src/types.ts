export interface SubClient {
  id: string;
  name: string;
  code?: string;
  notes?: string;
  logoUrl?: string;
  instagram?: string;
  email?: string;
  phone?: string;
  clientFrom?: string; // e.g. YYYY-MM
  workExperience?: string;
  createdAt?: number;
}

import type {
  GstRegistrationType, GstDocumentType, InvoiceLifecycleStatus, GstVerificationStatus,
  GstAddress, GstAuditEntry, GstPartySnapshot, GstTotalsPaise,
} from './types/gst';

export type {
  GstRegistrationType, GstDocumentType, InvoiceLifecycleStatus, GstVerificationStatus,
  GstAddress, GstAuditEntry, GstPartySnapshot, GstTotalsPaise,
};

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  currency?: string; // 'INR' | 'USD' | 'EUR' | 'GBP'
  logoUrl?: string;
  instagram?: string;
  clientFrom?: string; // e.g. YYYY-MM
  workExperience?: string;
  paymentBasis?: 'per_reel' | 'monthly_retainer'; // 'per_reel' (default) or 'monthly_retainer'
  monthlyRetainerAmount?: number; // Fixed monthly basis payment in ₹ (doesn't require per-reel calculation)
  defaultRate: number;
  onSiteShootRate?: number;
  websiteMakingRate?: number;
  lastPaymentDate?: number; // timestamp in ms of previous payment date
  paymentCycleDays?: number; // default 30 days
  revisionsIncluded?: number; // Revisions included per deliverable (e.g. 2 revisions)
  emailRemindersEnabled?: boolean; // toggle for overdue payment email reminders
  notificationsMuted?: boolean; // manually mute bell & email due notifications for this client
  notes?: string;
  isClosed?: boolean; // soft-archive: work is closed, data is preserved
  closedAt?: number; // timestamp when client was closed
  createdAt: number;
  updatedAt?: number;
  subClients?: SubClient[]; // List of sub-clients belonging to this client
  projects?: ClientProject[]; // One-off / milestone projects for web devs & freelancers
  gstin?: string;
  legalName?: string;
  billingAddress?: GstAddress;
  stateCode?: string;
  stateName?: string;
  clientType?: 'business' | 'individual';
}

export type ClientPaymentBasis = 'per_reel' | 'monthly_retainer';

export interface Reel {
  id: string;
  title: string;
  quantity: number;
  rate: number;
  subClientId?: string;
  subClientName?: string;
  videoUrl?: string;
  workItemId?: string;
  sacCode?: string;
  unit?: string;
  discountPaise?: number;
  gstRate?: number;
  taxablePaise?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  igstPaise?: number;
  totalPaise?: number;
}

export interface DeliverableComment {
  id: string;
  timestamp?: string; // e.g. "01:23"
  text: string;
  author: string; // Client name or email
  createdAt: number;
}

export interface WorkItem {
  id: string;
  clientId: string;
  clientEmail?: string;
  subClientId?: string;
  subClientName?: string;
  description: string;
  quantity: number;
  rate: number;
  date: number;
  status: 'Uninvoiced' | 'Invoiced';
  invoiceId?: string;
  videoUrl?: string;
  approvalStatus?: 'pending_review' | 'approved' | 'changes_requested';
  revisionCount?: number;
  comments?: DeliverableComment[];
  approvedAt?: number;
  createdAt: number;
  updatedAt?: number;
}
export interface InvoiceDeliverable {
  id?: string;
  title: string;
  quantity: number;
  videoUrl?: string;
  date?: number;
  subClientName?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber?: string;
  date: number;
  clientId: string;
  clientEmail?: string;
  clientName: string;
  reels: Reel[];
  totalAmount: number;
  status: 'Pending' | 'Paid';
  discountAmount?: number;
  discountDescription?: string;
  extraCostAmount?: number;
  extraCostDescription?: string;
  lastPaymentDate?: number;
  invoiceType?: 'per_item' | 'per_reel' | 'monthly_retainer'; // 'per_item' (default) or 'monthly_retainer' (fixed monthly payment)
  billingMonth?: string; // e.g. "October 2026"
  linkedWorkItemIds?: string[];
  deliverables?: InvoiceDeliverable[]; // Snapshot of completed deliverables without rates for monthly retainer invoices
  payeeName?: string;
  payeeUpiId?: string;
  shareEnabled?: boolean;
  paymentClaim?: {
    claimedAt: number;
    claimedBy?: string;
    note?: string;
    reference?: string;
  };
  documentType?: GstDocumentType;
  lifecycleStatus?: InvoiceLifecycleStatus;
  financialYear?: string;
  sequenceNumber?: number;
  supplyDate?: number;
  dueDate?: number;
  placeOfSupplyStateCode?: string;
  placeOfSupplyStateName?: string;
  reverseCharge?: boolean;
  pricesIncludeGst?: boolean;
  taxMode?: 'intra_cgst_sgst' | 'inter_igst' | 'export_lut' | 'none';
  isExportUnderLut?: boolean;
  lutNumber?: string;
  irn?: string;
  ackNumber?: string;
  ackDate?: string;
  eWayBillNumber?: string;
  originalInvoiceId?: string;
  originalInvoiceNumber?: string;
  adjustmentReason?: string;
  cancellationReason?: string;
  cancelledAt?: number;
  issuedAt?: number;
  gstTotalsPaise?: GstTotalsPaise;
  gstSnapshot?: {
    supplier: GstPartySnapshot;
    client: GstPartySnapshot;
    lines: Reel[];
    gstRegistrationType: GstRegistrationType;
  };
  digitalSignature?: {
    signatureId: string;
    algorithm: 'SHA-256';
    digestHex: string;
    signedAt: number;
    signedBy: string;
  };
}

import type { SubscriptionStatus, SubscriptionPlan } from './types/billing';
export * from './types/billing';
export interface SampleWorkItem {
  id: string;
  title: string;
  videoUrl: string; // Google Drive link or video embed link
  description?: string;
  category?: string; // e.g. "Reels", "Commercial", "Short Film", "Long Form"
  clientName?: string;
  thumbnailUrl?: string;
  createdAt: number;
}

export interface UserProfile {
  id: string;
  userId?: string;
  username?: string; // Custom public handle (e.g. tilakpopat) for clean URLs
  name: string;
  email?: string;
  phone: string;
  upiId: string;
  paymentApps?: string[];
  paypalHandle?: string;
  cardPaymentLink?: string;
  wiseHandle?: string;
  alwaysFreshUser?: boolean;
  professionalTitle: string;
  servicesDescription: string;
  defaultRate?: number;
  photoURL?: string;
  isPublicProfile?: boolean; // Enables public client onboarding discovery
  gettingStartedDismissed?: boolean; // Permanently dismisses Getting Started checklist
  accountNumber?: string;
  ifscCode?: string;
  bankName?: string;
  geminiApiKey?: string;
  freelanceStartDate?: string; // Freelancer's career start date in YYYY-MM-DD format
  workExperienceBio?: string; // Optional career overview / work experience bio
  sampleWorks?: SampleWorkItem[]; // Manually curated video library connected to Google Drive
  createdAt: number;
  updatedAt?: number;
  // SaaS Subscription fields (79/- per month)
  subscriptionStatus?: SubscriptionStatus;
  subscriptionPlan?: SubscriptionPlan;
  currentPeriodStart?: number;
  currentPeriodEnd?: number;
  lastPaymentId?: string;
  lastPaymentAmount?: number;
}

export interface UserProfilePrivate {
  accountNumber?: string;
  ifscCode?: string;
  bankName?: string;
  geminiApiKey?: string;
  updatedAt?: number;
  gstRegistrationType?: GstRegistrationType;
  gstin?: string;
  legalName?: string;
  tradeName?: string;
  registeredAddress?: GstAddress;
  stateCode?: string;
  stateName?: string;
  pan?: string;
  turnoverOver5CrConfirmed?: boolean;
  lutNumber?: string;
  lutFinancialYear?: string;
  showGstinOnPublicProfile?: boolean;
  defaultGstRate?: number;
  invoicePrefix?: string;
  gstLogoUrl?: string;
  gstSignatureUrl?: string;
  gstEntityType?: string;
  gstVerificationStatus?: GstVerificationStatus;
  gstDeclarationAccepted?: boolean;
  gstDeclarationAcceptedAt?: number;
  gstPortalCheckedAt?: number;
  gstAuditTrail?: GstAuditEntry[];
}
export interface StickyNote {
  id: string;
  clientId: string; // client ID, or 'general' / '' for general notes
  content: string;
  color: 'yellow' | 'blue' | 'green' | 'pink' | 'purple';
  createdAt: number;
  updatedAt?: number;
  userId?: string;
}
export interface ClientReview {
  id: string;
  clientId?: string;
  clientName: string;
  rating: number; // 1 to 5 stars
  feedbackText: string;
  projectName?: string;
  userId: string;
  reviewerUid?: string;
  reviewerEmail?: string;
  isApproved?: boolean;
  isPublic?: boolean;
  createdAt: number;
  updatedAt?: number;
}
export interface ServiceRequestProjectBrief {
  title?: string;
  category?: ProjectCategory;
  budget?: number;
  deadline?: string; // YYYY-MM-DD
  techStack?: string[];
  deliverables?: string[];
  designUrl?: string;
  repoUrl?: string;
  liveUrl?: string;
}

export interface ServiceRequest {
  id: string;
  userId: string;
  clientName: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  clientPhotoUrl?: string;
  projectDetails: string;
  serviceType?: string;
  budgetRange?: string;
  timeline?: string;
  referenceLinks?: string;
  projectBrief?: ServiceRequestProjectBrief;
  instagram?: string;
  proposedRate?: number;
  status: 'pending' | 'accepted' | 'declined' | 'waiting';
  createdAt: number;
  submittedByUid?: string;
  submittedByEmail?: string;
  updatedAt?: number;
}
export type ProjectCategory = 'web_dev' | 'design' | 'video' | 'consulting' | 'custom';
export type ProjectStatus = 'discovery' | 'in_progress' | 'client_review' | 'completed' | 'on_hold';
export type ProjectMilestoneStatus = 'pending' | 'in_progress' | 'completed' | 'invoiced';

export interface ProjectMilestone {
  id: string;
  title: string;
  amount: number;
  dueDate?: number;
  status: ProjectMilestoneStatus;
  invoiceId?: string;
}

export interface ProjectScopeItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ProjectCredentialEntry {
  id: string;
  label: string;
  username?: string;
  secret: string;
}

export interface ProjectLinks {
  stagingUrl?: string;
  liveUrl?: string;
  repoUrl?: string;
  designUrl?: string;
  driveUrl?: string;
}

export interface ClientProject {
  id: string;
  title: string;
  category: ProjectCategory;
  status: ProjectStatus;
  summary?: string;
  totalBudget: number;
  startDate?: number;
  deadline?: number;
  techStack?: string[];
  revisionsIncluded: number;
  revisionsUsed: number;
  milestones: ProjectMilestone[];
  scopeItems: ProjectScopeItem[];
  links: ProjectLinks;
  credentials: ProjectCredentialEntry[];
  handoverNotes?: string;
  createdAt: number;
  updatedAt?: number;
}

export type { SubscriptionState } from './hooks/useSubscription';

