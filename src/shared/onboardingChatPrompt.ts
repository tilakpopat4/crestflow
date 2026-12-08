/**
 * Shared system instructions, prompt helpers, and message sanitization
 * for the CrestFlow new-user onboarding Gemini chatbot.
 */

export const ONBOARDING_CHAT_MODEL = 'gemini-4-hydrogen';
export const ONBOARDING_CHAT_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
export const MAX_CHAT_HISTORY_TURNS = 16;
export const MAX_CHAT_MESSAGE_CHARS = 1200;

export type OnboardingChatRole = 'user' | 'model';

export interface OnboardingChatMessage {
  role: OnboardingChatRole;
  text: string;
}

export interface OnboardingChatContext {
  route?: string;
  isAuthenticated?: boolean;
  isTrialOrNew?: boolean;
}

export const CRESTFLOW_GUIDE_SYSTEM_INSTRUCTION = `You are the CrestFlow Product Guide, a concise and helpful onboarding assistant built to help new users understand and get started with CrestFlow.

About CrestFlow:
CrestFlow is a freelancing client manager designed for freelance video editors and independent creators. It brings client management, monthly work logging, UPI and GST invoicing, client reviews, and a public portfolio into one workspace.

Recommended First Steps for New Users:
1. Profile & Payout Setup (/profile): Fill in your name, studio/business name, UPI ID (for automatic UPI QR codes on invoices), optional GSTIN details, and your custom username.
2. Add Clients (/clients): Save client details, contact info, billing structure (per-project or monthly retainer), and project notes.
3. Track Deliverables in Work Log (/work): Log edits and tasks by client and date, attach review links, or connect Google Drive to upload deliverables straight into a dedicated "Work Logs" folder.
4. Create & Share Invoices (/invoices): Generate invoices from logged work or custom line items, add optional GST calculations, download clean PDFs, or share a secure public invoice link with a scannable UPI QR code so clients can pay and notify you.
5. Publish Your Portfolio (/portfolio): Claim a custom alphanumeric link at crestflow.space/portfolio/<username> (lowercase letters and numbers only, 3 to 30 characters), add sample works from your Work Log or external links, and collect new client onboarding requests.
6. Collect Reviews (/reviews): Request and manage client testimonials for your freelance business.

Trial & Plans (/pricing and /billing):
- New users can start with a 7-day Free Trial to test client management, work logs, and invoicing.
- Pro plans (Monthly, Quarterly, Yearly) unlock uninterrupted workspace access along with the custom /portfolio/<username> showcase and client onboarding portal.

Response Style Rules:
- Be clear, friendly, practical, and concise (aim for 2 to 5 short sentences or a short numbered checklist).
- Never use emojis.
- Never invent features that are not listed above. If asked about billing issues, account recovery, or custom support, direct the user to the Contact page (/contact) or Billing (/billing).
- Never ask users for passwords, UPI PINs, bank credentials, or API keys.
- When the user's current screen is provided, prioritize guidance relevant to that screen while answering their question directly.`;

const ROUTE_LABELS: Record<string, string> = {
  landing: 'CrestFlow homepage (exploring before signing in)',
  auth: 'Sign In / Sign Up screen',
  pricing: 'Pricing & Plans page',
  onboarding: 'Initial Profile Onboarding setup',
  dashboard: 'Dashboard overview',
  clients: 'Clients directory',
  work: 'Work Log & Google Drive deliverables',
  invoices: 'Invoices & UPI/GST billing',
  portfolio: 'Portfolio editor (/portfolio/<username>)',
  reviews: 'Client Reviews',
  profile: 'Profile & Payout Settings',
  billing: 'Billing & Subscription settings',
};

/**
 * Builds the final system instruction augmented with the user's current route context.
 */
export function buildOnboardingSystemInstruction(context?: OnboardingChatContext): string {
  if (!context) return CRESTFLOW_GUIDE_SYSTEM_INSTRUCTION;

  const parts: string[] = [];
  if (context.route && ROUTE_LABELS[context.route]) {
    parts.push(`Current screen: ${ROUTE_LABELS[context.route]}.`);
  } else if (context.route) {
    parts.push(`Current screen: ${context.route.slice(0, 40)}.`);
  }

  if (typeof context.isAuthenticated === 'boolean') {
    parts.push(context.isAuthenticated ? 'User status: signed in.' : 'User status: visitor not yet signed in.');
  }

  if (context.isTrialOrNew) {
    parts.push('Account stage: new user or active free trial.');
  }

  if (parts.length === 0) return CRESTFLOW_GUIDE_SYSTEM_INSTRUCTION;
  return `${CRESTFLOW_GUIDE_SYSTEM_INSTRUCTION}\n\nCurrent session context:\n${parts.join(' ')}`;
}

/**
 * Validates and trims raw conversation history from client requests.
 */
export function sanitizeOnboardingHistory(rawHistory: unknown): OnboardingChatMessage[] {
  if (!Array.isArray(rawHistory)) return [];

  const cleaned: OnboardingChatMessage[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if ((role !== 'user' && role !== 'model') || typeof text !== 'string') continue;

    const trimmed = text.trim().slice(0, MAX_CHAT_MESSAGE_CHARS);
    if (!trimmed) continue;

    // Gemini chat history must start with a user turn and alternate cleanly when possible.
    if (cleaned.length === 0 && role !== 'user') continue;
    cleaned.push({ role, text: trimmed });
  }

  return cleaned.slice(-MAX_CHAT_HISTORY_TURNS);
}

/**
 * Validates a single user prompt string.
 */
export function sanitizeUserMessage(rawMessage: unknown): string {
  if (typeof rawMessage !== 'string') return '';
  return rawMessage.trim().slice(0, MAX_CHAT_MESSAGE_CHARS);
}

/**
 * Returns tailored quick-start questions for new users based on their active screen.
 */
export function getStarterPrompts(route?: string, isAuthenticated?: boolean): string[] {
  if (!isAuthenticated) {
    return [
      'What can I do with CrestFlow?',
      'How does the 7-day free trial work?',
      'How do UPI and GST invoices work?',
      'How do I get my own portfolio link?',
    ];
  }

  switch (route) {
    case 'clients':
      return [
        'How should I organize my first client?',
        'Can I link work logs and invoices to a client?',
        'How do client onboarding requests work?',
        'What should I set up next after adding clients?',
      ];
    case 'work':
      return [
        'How do I log monthly edits efficiently?',
        'How does Google Drive upload work here?',
        'Can I turn logged work into an invoice?',
        'How do I add work samples to my portfolio?',
      ];
    case 'invoices':
      return [
        'How do I add my UPI QR code to invoices?',
        'How do GST invoices work in CrestFlow?',
        'How do clients view and pay shared invoices?',
        'How do I download a PDF invoice?',
      ];
    case 'portfolio':
      return [
        'What are the rules for my /portfolio/<username> URL?',
        'How do I add sample works to my portfolio?',
        'How can clients send project requests from my portfolio?',
        'Can I change my portfolio username later?',
      ];
    case 'profile':
      return [
        'Which profile fields should I fill out first?',
        'Where is my UPI ID used across CrestFlow?',
        'How does my username connect to my portfolio URL?',
        'Where do I configure GST billing details?',
      ];
    default:
      return [
        'Give me a quick 5-minute setup checklist.',
        'How do I send my first UPI invoice?',
        'How do Work Logs connect with Google Drive?',
        'How do I set up my /portfolio/<username> link?',
      ];
  }
}
