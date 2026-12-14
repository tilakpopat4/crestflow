/**
 * Compiles CrestFlow's verified knowledge base (kb), UI label dictionary (ui_labels),
 * and unsupported feature guardrails (not_supported) into data/crestflow_layer2_rag_ready.json.
 * Strips repetitive boilerplate tails and enriches chunks with English + Hinglish keywords.
 */

import fs from 'node:fs';
import path from 'node:path';

interface RawKbItem {
  id: string;
  feature: string;
  page: string;
  text: string;
}

interface RawUnsupportedItem {
  question: string;
  verified_by: string;
}

interface RawUiLabelsPage {
  buttons?: string[];
  tabs?: string[];
  fields?: string[];
  statuses?: string[];
  messages?: string[];
  empty_states?: string[];
  source?: string;
}

interface Layer2Chunk {
  id: string;
  doc_type: 'how_to_guide' | 'unsupported_feature_guardrail' | 'ui_dictionary';
  feature: string;
  page: string;
  priority: string;
  priority_rank: number;
  hinglish_keywords: string;
  question?: string;
  text: string;
}

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'public', 'assets', 'aistudio');
const OUT_PATH = path.join(ROOT, 'data', 'crestflow_layer2_rag_ready.json');

const BOILERPLATE_PATTERNS = [
  /\s*You can switch between "Dashboard", "Clients", "Work Log", "Invoices", "Reviews", and "Portfolio" at any time using the centered bottom dock\./g,
  /\s*If you are in Explorer mode, you will see the "Sample data" indicator and clicking locked write actions opens the upgrade sheet so you can click "Start 7-day free trial" or "View plans"\./g,
  /\s*For account-level defaults such as "UPI ID \/ VPA" or GST settings, open "Open account menu" in the bottom dock \(or "Open Profile Settings" on mobile\) and choose "Profile & Settings"\./g,
];

const FEATURE_PRIORITY: Record<string, { priority: string; rank: number }> = {
  invoices: { priority: 'flagship', rank: 1 },
  clients: { priority: 'flagship', rank: 1 },
  worklog: { priority: 'flagship', rank: 1 },
  portfolio: { priority: 'pro_flagship', rank: 2 },
  dashboard: { priority: 'core', rank: 2 },
  reviews: { priority: 'core', rank: 2 },
  onboarding: { priority: 'onboarding', rank: 2 },
  errors: { priority: 'troubleshooting', rank: 2 },
  auth: { priority: 'support', rank: 3 },
  billing: { priority: 'support', rank: 3 },
  profile: { priority: 'support', rank: 3 },
  platforms: { priority: 'support', rank: 3 },
  header: { priority: 'navigation', rank: 3 },
  utils: { priority: 'support', rank: 3 },
  legal: { priority: 'support', rank: 3 },
  chatbot: { priority: 'meta', rank: 4 },
  admin: { priority: 'internal_admin', rank: 5 },
};

const FEATURE_KEYWORDS: Record<string, string> = {
  invoices: 'bill banana, invoice kaise banaye, payment bill',
  clients: 'client add kaise kare, naya client, client profile',
  worklog: 'kaam log kaise kare, deliverable track, work log',
  portfolio: 'apna portfolio banana, portfolio link, public portfolio',
  dashboard: 'dashboard overview, home screen',
  reviews: 'client review, testimonial, feedback',
  onboarding: 'naya account setup, workspace setup, getting started',
  errors: 'error fix, problem solve, troubleshooting',
  auth: 'login problem, sign in, sign up, account access',
  billing: 'plan price, CrestFlow Pro, subscription billing',
  profile: 'profile settings, account settings',
  platforms: 'desktop app, Android app, mobile browser',
  header: 'top header, navigation, global bar',
  utils: 'utils page, daily tools, roadmap',
  legal: 'contact support, policy pages',
  chatbot: 'CrestFlow Guide, help widget',
  admin: 'admin command center, internal admin',
  general: 'unsupported feature, not supported, feature limit',
};

/**
 * Extracts the concise title from a guide chunk header like "[Dashboard > Title] ...".
 */
function extractGuideTitle(text: string): string {
  const match = text.match(/^\[[^\]]+>\s*([^\]]+)\]/);
  return match ? match[1].trim() : '';
}

/**
 * Removes repeated navigation/explorer boilerplate from KB text for sharper RAG retrieval.
 */
function cleanKbText(raw: string): string {
  let out = raw;
  for (const pattern of BOILERPLATE_PATTERNS) {
    out = out.replace(pattern, '');
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Generates contextual Hinglish + English keywords tailored to a chunk's text and feature.
 */
function buildChunkKeywords(feature: string, text: string, extra?: string): string {
  const base = FEATURE_KEYWORDS[feature] || FEATURE_KEYWORDS.general;
  const lower = text.toLowerCase();
  const extras: string[] = [];

  if (lower.includes('blocknote') || lower.includes('notes')) extras.push('blocknote, scratchpad notes, local notes, slash menu');
  if (lower.includes('/utils') || lower.includes('converter') || lower.includes('calculator')) extras.push('/utils, daily tools, file converter, calculator, roadmap');
  if (lower.includes('coffee cup') || lower.includes('cup fill')) extras.push('reviews cup card, coffee cup rating, 1 to 5 preview');
  if (lower.includes('flippable') || lower.includes('membership card')) extras.push('flippable membership card, flip card, valid until');
  if (lower.includes('cmd+k') || lower.includes('ctrl+k') || lower.includes('search pill')) extras.push('Cmd+K, Ctrl+K, slash shortcut, expandable search pill');
  if (lower.includes('turnstile') || lower.includes('#hire') || lower.includes('project brief')) extras.push('direct client onboarding, #hire brief form, Turnstile, lead conversion');
  if (lower.includes('retro tv') || lower.includes('404')) extras.push('retro tv 404, page not found, broken link');
  if (lower.includes('upi') || lower.includes('qr')) extras.push('UPI QR, VPA, scan and pay, zero commission');
  if (lower.includes('gst') || lower.includes('gstr-1')) extras.push('GST invoice, CGST SGST IGST, SAC code, GSTR-1 CSV, CA filing');
  if (lower.includes('stripe') || lower.includes('paypal') || lower.includes('credit card')) extras.push('Stripe, PayPal, Wise, credit card, debit card, netbanking');
  if (lower.includes('admin') || lower.includes('whitelist')) extras.push('admin portal, admin.crestflow.space, VIP whitelist, super admin');
  if (extra) extras.push(extra);

  return [base, ...extras].join(', ');
}

/**
 * Classifies an unsupported-feature guardrail item into its best matching feature and UI page.
 */
function classifyGuardrail(item: RawUnsupportedItem): { feature: string; page: string } {
  const combined = `${item.question} ${item.verified_by}`.toLowerCase();

  if (combined.includes('admin') || combined.includes('/admin')) {
    return { feature: 'admin', page: 'Admin Command Center (Internal)' };
  }
  if (combined.includes('/utils') || combined.includes('utilspage')) {
    return { feature: 'utils', page: 'Utils Page' };
  }
  if (combined.includes('invoice') || combined.includes('gst') || combined.includes('gstr') || combined.includes('e-way') || combined.includes('tds') || combined.includes('stripe') || combined.includes('paypal') || combined.includes('quotation') || combined.includes('proforma')) {
    return { feature: 'invoices', page: 'Invoices' };
  }
  if (combined.includes('portfolio') || combined.includes('brief') || combined.includes('calendly') || combined.includes('custom domain') || combined.includes('resume')) {
    return { feature: 'portfolio', page: 'Portfolio' };
  }
  if (combined.includes('review') || combined.includes('feedback') || combined.includes('testimonial')) {
    return { feature: 'reviews', page: 'Reviews' };
  }
  if (combined.includes('work log') || combined.includes('work-log') || combined.includes('stopwatch') || combined.includes('time tracker') || combined.includes('dropbox') || combined.includes('frame.io') || combined.includes('drive')) {
    return { feature: 'worklog', page: 'Work Log' };
  }
  if (combined.includes('client') || combined.includes('sub-client') || combined.includes('whatsapp') || combined.includes('sms') || combined.includes('retainer')) {
    return { feature: 'clients', page: 'Clients' };
  }
  if (combined.includes('billing') || combined.includes('subscription') || combined.includes('trial') || combined.includes('refund') || combined.includes('promo') || combined.includes('upgradesheet') || combined.includes('razorpay')) {
    return { feature: 'billing', page: 'Plan & Billing' };
  }
  if (combined.includes('blocknote') || combined.includes('dashboard') || combined.includes('kpi') || combined.includes('dock') || combined.includes('shortcut')) {
    return { feature: 'dashboard', page: 'Dashboard' };
  }
  if (combined.includes('profile') || combined.includes('password') || combined.includes('2fa') || combined.includes('freeze') || combined.includes('delete account') || combined.includes('theme') || combined.includes('dark mode')) {
    return { feature: 'profile', page: 'Profile & Settings' };
  }
  if (combined.includes('apple id') || combined.includes('otp') || combined.includes('sign in') || combined.includes('login')) {
    return { feature: 'auth', page: 'Sign In & Sign Up' };
  }
  if (combined.includes('macos') || combined.includes('ios') || combined.includes('offline') || combined.includes('electron') || combined.includes('android') || combined.includes('chrome extension')) {
    return { feature: 'platforms', page: 'Global Navigation & Header' };
  }
  return { feature: 'general', page: 'Dashboard' };
}

/**
 * Extracts a concise human-readable reason from the verified_by audit note.
 */
function extractGuardrailReason(verifiedBy: string): string {
  const parts = verifiedBy.split(';');
  const tail = parts.length > 1 ? parts.slice(1).join(';').trim() : verifiedBy.trim();
  return tail.replace(/^inspected\s+\S+\s*/i, '').replace(/\.$/, '');
}

/**
 * Slugifies a page name for ui_dictionary chunk IDs.
 */
function slugifyPage(page: string): string {
  return page
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function main(): void {
  const kbRaw = JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, 'kb_f01e932b.json'), 'utf-8')) as RawKbItem[];
  const uiRaw = JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, 'ui_labels_b4c17de1.json'), 'utf-8')) as Record<string, RawUiLabelsPage>;
  const nsRaw = JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, 'not_supported_8745c25b.json'), 'utf-8')) as RawUnsupportedItem[];

  const chunks: Layer2Chunk[] = [];

  // 1. How-to guides (137 chunks)
  for (const item of kbRaw) {
    const meta = FEATURE_PRIORITY[item.feature] || { priority: 'support', rank: 3 };
    const cleaned = cleanKbText(item.text);
    const title = extractGuideTitle(cleaned);
    chunks.push({
      id: item.id,
      doc_type: 'how_to_guide',
      feature: item.feature,
      page: item.page,
      priority: meta.priority,
      priority_rank: meta.rank,
      hinglish_keywords: buildChunkKeywords(item.feature, `${item.page} ${cleaned}`),
      ...(title ? { question: title } : {}),
      text: cleaned,
    });
  }

  // 2. Unsupported feature guardrails (123 chunks)
  nsRaw.forEach((item, idx) => {
    const { feature, page } = classifyGuardrail(item);
    const reason = extractGuardrailReason(item.verified_by);
    const num = String(idx + 1).padStart(3, '0');
    const specificKw = buildChunkKeywords('general', `${item.question} ${reason}`, page.toLowerCase());
    chunks.push({
      id: `guardrail-unsupported-${num}`,
      doc_type: 'unsupported_feature_guardrail',
      feature,
      page,
      priority: 'guardrail',
      priority_rank: 1,
      hinglish_keywords: specificKw,
      question: item.question,
      text: `Unsupported in CrestFlow (${page}): ${item.question} Answer: NO — CrestFlow does NOT currently support this (${reason}). Suggest the closest supported CrestFlow workflow or offer to raise a developer support/feature ticket.`,
    });
  });

  // 3. Exact UI Screen Dictionaries (16 pages)
  for (const [page, data] of Object.entries(uiRaw)) {
    const sections: string[] = [];
    if (data.buttons?.length) sections.push(`Buttons: ${data.buttons.map((b) => `"${b}"`).join(', ')}.`);
    if (data.tabs?.length) sections.push(`Tabs: ${data.tabs.map((t) => `"${t}"`).join(', ')}.`);
    if (data.fields?.length) sections.push(`Input Fields: ${data.fields.map((f) => `"${f}"`).join(', ')}.`);
    if (data.statuses?.length) sections.push(`Badges/Statuses: ${data.statuses.map((s) => `"${s}"`).join(', ')}.`);
    if (data.messages?.length) sections.push(`System Toasts/Messages: ${data.messages.map((m) => `"${m}"`).join(' | ')}.`);
    if (data.empty_states?.length) sections.push(`Empty States: ${data.empty_states.map((e) => `"${e}"`).join(' | ')}.`);

    const isAdmin = page === 'Admin Command Center (Internal)';
    chunks.push({
      id: `ui-screen-${slugifyPage(page)}`,
      doc_type: 'ui_dictionary',
      feature: isAdmin ? 'admin' : 'ui_reference',
      page,
      priority: isAdmin ? 'internal_admin' : 'ui_context',
      priority_rank: isAdmin ? 5 : 2,
      hinglish_keywords: `button kaha hai, konsa tab, option nahi mil raha, screen guide, ${page.toLowerCase()}`,
      text: `[Exact UI Screen Dictionary > ${page}] ${sections.join(' ')}`,
    });
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(chunks, null, 2) + '\n', 'utf-8');

  console.log(
    `Compiled ${chunks.length} Layer 2 RAG chunks -> ${path.relative(ROOT, OUT_PATH)} ` +
      `(${kbRaw.length} how_to_guide, ${nsRaw.length} unsupported_feature_guardrail, ${Object.keys(uiRaw).length} ui_dictionary)`
  );
}

main();
