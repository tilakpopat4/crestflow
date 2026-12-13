/**
 * Shared Layer 2 RAG retrieval, screen detection, system prompt builder, and OpenAI tool
 * definitions for the CrestFlow Guide corner chatbot (Cloudflare Worker + local preview server).
 */

export type CrestFlowTab =
  | 'Dashboard'
  | 'Clients'
  | 'Work Log'
  | 'Invoices'
  | 'Reviews'
  | 'Portfolio'
  | 'Profile & Settings'
  | 'Plan & Billing'
  | 'Utils Page'
  | 'Direct Portfolio Onboarding & Public Page'
  | 'Legal & Support Pages'
  | '404 & Error Screens'
  | 'Admin Command Center (Internal)';

export interface KbChunk {
  id: string;
  doc_type: 'how_to_guide' | 'unsupported_feature_guardrail' | 'ui_dictionary' | string;
  feature: string;
  page: string;
  priority: string;
  priority_rank: number;
  hinglish_keywords: string;
  question?: string;
  text: string;
}

export interface GuideChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export const DEFAULT_NVIDIA_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';
export const NVIDIA_VISION_FALLBACK_MODEL = 'meta/llama-3.2-11b-vision-instruct';
export const FALLBACK_WORKERS_AI_VISION_MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';
export const EMBEDDING_MODEL = '@cf/baai/bge-m3';
export const MAX_IMAGE_BASE64_CHARS = 750_000;
export const MAX_CHAT_TURNS = 8;
export const MAX_CHAT_CHARS = 1500;

/**
 * Maps internal app route keys or URL pathnames to canonical CrestFlow UI page labels
 * matching the `page` field in crestflow_layer2_rag_ready.json.
 */
export function resolveCrestFlowTabLabel(routeOrPath?: string): CrestFlowTab {
  const raw = (routeOrPath || '').trim().toLowerCase();
  if (raw.includes('admin')) return 'Admin Command Center (Internal)';
  if (raw.includes('utils')) return 'Utils Page';
  if (raw.includes('direct portfolio') || /^\/portfolio\/[^/]+/.test(raw)) {
    return 'Direct Portfolio Onboarding & Public Page';
  }
  if (raw.includes('404') || raw.includes('not-found') || raw.includes('not_found')) {
    return '404 & Error Screens';
  }
  if (raw.includes('privacy') || raw.includes('terms') || raw.includes('refund') || raw.includes('cookie') || raw.includes('contact')) {
    return 'Legal & Support Pages';
  }
  if (raw.includes('invoice')) return 'Invoices';
  if (raw.includes('client') && !raw.includes('onboarding')) return 'Clients';
  if (raw.includes('work')) return 'Work Log';
  if (raw.includes('portfolio') || raw.includes('onboarding')) return 'Portfolio';
  if (raw.includes('review')) return 'Reviews';
  if (raw.includes('profile') || raw.includes('setting')) return 'Profile & Settings';
  if (raw.includes('billing') || raw.includes('plan') || raw.includes('pricing')) return 'Plan & Billing';
  return 'Dashboard';
}

/**
 * Validates that an attached screenshot is a bounded JPEG, PNG, or WebP base64 data URI.
 */
export function sanitizeImageBase64(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_BASE64_CHARS) return null;
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Sanitizes multi-turn chat history sent from the corner widget.
 */
export function sanitizeGuideMessages(raw: unknown): GuideChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: GuideChatTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') continue;
    const text = content.trim().slice(0, MAX_CHAT_CHARS);
    if (!text) continue;
    cleaned.push({ role, content: text });
  }
  return cleaned.slice(-MAX_CHAT_TURNS);
}

/**
 * Tokenizes English, Roman Hinglish, and Devanagari Unicode terms for local RAG scoring.
 */
function tokenizeQuery(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];
  const stopWords = new Set([
    'the', 'is', 'am', 'are', 'to', 'in', 'of', 'for', 'on', 'a', 'an', 'and', 'or', 'do', 'does',
    'how', 'what', 'can', 'i', 'my', 'me', 'with', 'from', 'it', 'this', 'that', 'kaise', 'kya',
    'hai', 'ho', 'kar', 'kare', 'karna', 'mein', 'me', 'se', 'ko', 'ka', 'ki', 'ke',
  ]);
  return normalized
    .split(' ')
    .filter((tok) => tok.length >= 2 && !stopWords.has(tok));
}

/**
 * Retrieves top-K Layer 2 knowledge chunks plus the active screen's ui_dictionary row,
 * ordered by priority_rank ASC for prompt grounding.
 */
export function retrieveLocalRagChunks(
  allChunks: readonly KbChunk[],
  query: string,
  activeTab: string,
  topK = 5
): { chunks: KbChunk[]; uiDictionary: KbChunk | null } {
  const canonicalTab = resolveCrestFlowTabLabel(activeTab);
  const uiDictionary =
    allChunks.find((c) => c.doc_type === 'ui_dictionary' && c.page === canonicalTab) || null;

  const queryLower = query.toLowerCase();
  const tokens = tokenizeQuery(query);
  const wantsAdmin =
    canonicalTab === 'Admin Command Center (Internal)' ||
    /\b(admin|super admin|whitelist|kill-switch|command center|sync auth|bulk mail)\b/i.test(queryLower);
  const scored: Array<{ chunk: KbChunk; score: number }> = [];

  for (const chunk of allChunks) {
    if (chunk.doc_type === 'ui_dictionary') continue;
    if (chunk.feature === 'admin' && chunk.doc_type !== 'unsupported_feature_guardrail' && !wantsAdmin) {
      continue;
    }
    const haystack = `${chunk.text} ${chunk.hinglish_keywords} ${chunk.question || ''} ${chunk.page} ${chunk.feature}`.toLowerCase();
    let score = 0;

    const kwLower = chunk.hinglish_keywords.toLowerCase();
    const qLower = (chunk.question || '').toLowerCase();
    const featLower = chunk.feature.toLowerCase();
    let matchedTokens = 0;

    for (const token of tokens) {
      let hit = false;
      if (kwLower.includes(token)) {
        score += 5.0;
        hit = true;
      }
      if (qLower.includes(token)) {
        score += 4.5;
        hit = true;
      }
      if (featLower.includes(token)) {
        score += 3.0;
        hit = true;
      }
      if (haystack.includes(token)) {
        score += 1.5;
        hit = true;
      }
      if (hit) matchedTokens += 1;
    }

    if (queryLower.length >= 4 && haystack.includes(queryLower)) {
      score += 8;
    }
    if (chunk.page === canonicalTab && score > 0) {
      score += 2.5;
    }
    if (chunk.doc_type === 'how_to_guide' && score > 0) {
      score += 2.0;
    }
    if (chunk.doc_type === 'unsupported_feature_guardrail' && matchedTokens < 2) {
      score *= 0.6;
    }

    if (score > 0) {
      scored.push({ chunk, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.chunk.priority_rank - b.chunk.priority_rank;
  });

  let selected = scored.slice(0, topK).map((entry) => entry.chunk);
  if (selected.length === 0) {
    selected = allChunks
      .filter((c) => c.doc_type === 'how_to_guide' && c.page === canonicalTab)
      .slice(0, topK);
  }

  selected.sort((a, b) => a.priority_rank - b.priority_rank);
  return { chunks: selected, uiDictionary };
}

/**
 * Builds the grounded system prompt enforcing script mirroring, flagship tool priority,
 * and strict adherence to Unsupported Feature Guardrail chunks.
 */
export function buildGuideSystemPrompt(
  retrievedChunks: readonly KbChunk[],
  uiDictionary: KbChunk | null,
  activeTab: string
): string {
  const canonicalTab = resolveCrestFlowTabLabel(activeTab);
  const ordered = [...retrievedChunks].sort((a, b) => a.priority_rank - b.priority_rank);

  const contextBlocks = ordered.map(
    (c, idx) => `(${idx + 1}) [${c.page}]\n${c.text}`
  );
  if (uiDictionary) {
    contextBlocks.push(`(UI Dictionary for current screen: ${canonicalTab})\n${uiDictionary.text}`);
  }

  return [
    'You are CrestFlow Guide, the built-in corner help assistant for CrestFlow (https://crestflow.space).',
    `The freelancer is currently viewing screen: "${canonicalTab}".`,
    '',
    'MANDATORY RULES:',
    '1. Mirror the user\'s exact script and language strictly: English -> English; Roman Hinglish (e.g., "invoice kaise banaye?") -> reply completely in natural Roman Hinglish (do NOT switch to English); Devanagari Hindi -> Devanagari Hindi. Keep only exact CrestFlow UI button, tab, and field labels in English double quotes (e.g., "Invoices", "Download PDF", "UPI ID").',
    '2. Prioritize CrestFlow\'s verified tools: #1 Invoices (Zero-fee UPI QR, GST PDF, GSTR-1 CSV), #2 Clients CRM & Sub-Clients, #3 Work Log & Drive Sync, #4 Pro Portfolio & Direct Client Onboarding ("#hire" brief -> "Requests"), #5 Dashboard (KPIs, BlockNote "Notes & Utils", "/utils" roadmap, "Client Reviews" cup card, "Cmd+K"/"/" search pill).',
    '3. Strictly obey every "Unsupported in CrestFlow" fact below. NEVER invent or promise unsupported features, and NEVER claim you can directly create invoices, clients, or edits in the database—guide the user step-by-step instead.',
    '4. NEVER copy, echo, or quote internal labels or templates like "Unsupported in CrestFlow", "Question:", "Answer:", or "[Exact UI Screen Dictionary]". Write natural, conversational answers directly to the user.',
    '5. If a user asks for a human developer or live chat, call check_live_dev_chat first. If they report a bug, need human follow-up, or ask to raise a support ticket (or if no developer is live), call create_gmail_support_ticket (ask for their email only if missing).',
    '6. Keep answers short, numbered when giving steps, plain text without emojis or raw HTML, and grounded only in the retrieved knowledge below.',
    '',
    'RETRIEVED CRESTFLOW KNOWLEDGE:',
    contextBlocks.join('\n\n') || 'No specific chunks matched; stick to verified CrestFlow workflows only.',
  ].join('\n');
}

/**
 * OpenAI-compatible tool definitions exposed to NVIDIA NIM chat completions.
 */
export const NVIDIA_GUIDE_TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'create_gmail_support_ticket',
      description:
        'Create and email a support ticket to the CrestFlow developer when a user reports an error, requests human help, or asks for an unsupported feature.',
      parameters: {
        type: 'object',
        properties: {
          client_email: {
            type: 'string',
            description: 'The freelancer email address for Reply-To.',
          },
          active_tab: {
            type: 'string',
            description: 'Current CrestFlow screen where the user needs help.',
          },
          issue_summary: {
            type: 'string',
            description: 'Clear summary of the issue, error screenshot details, or request.',
          },
        },
        required: ['client_email', 'active_tab', 'issue_summary'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'check_live_dev_chat',
      description:
        'Check if a live CrestFlow developer is currently online for instant WebSocket chat handoff.',
      parameters: {
        type: 'object',
        properties: {
          reason: {
            type: 'string',
            description: 'Brief reason the user wants to talk to a live developer.',
          },
        },
        required: ['reason'],
      },
    },
  },
];
