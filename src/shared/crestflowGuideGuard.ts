/**
 * Strict 3-Gate Anti-Abuse & CrestFlow-Only Domain Lock shared across the local Express server,
 * main Cloudflare Worker (/api/chat, /api/onboarding-chat), and standalone crestflow-bot-worker.
 */

export const MAX_GUIDE_MESSAGE_CHARS = 600;
export const MAX_GUIDE_PRIOR_TURNS = 4;
export const MAX_GUIDE_TOTAL_CONTEXT_CHARS = 2000;
export const VECTORIZE_RELEVANCE_CUTOFF = 0.44;
export const GUIDE_TEMPERATURE = 0.1;
export const GUIDE_TOP_P = 0.85;
export const GUIDE_MAX_TOKENS = 350;

export const DEFAULT_ALLOWED_CHAT_ORIGINS = [
  'https://crestflow.space', 'https://www.crestflow.space',
  'http://localhost:5173', 'http://localhost:3000',
  'http://127.0.0.1:5173', 'http://127.0.0.1:3000',
] as const;

export interface GuardChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export type UserScript = 'english' | 'hinglish' | 'hindi';

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const HINGLISH_HINT_RE =
  /\b(kaise|kaisa|kaisi|kya|kyu|kyun|kyuki|hai|hain|karna|kare|karein|karo|karu|karun|krna|bhai|yaar|batao|bataiye|banao|banau|banaye|banayein|chahiye|nahi|nhi|kaha|kahan|mein|mera|meri|mere|apna|apni|apne|aap|tum|bheje|bhejna|bheju|samajh|dikhao|madad|abhi|saath|sath|wala|wali|hota|hoti|hoga|hogi|milega|milta|sakta|sakti|kitne|kitna|kitni|kaun|pehle|sirf|lekin|agar|yahan|wahan|isme|usme|chalta|chalega)\b/i;

const EXACT_GREETING_RE =
  /^(?:hi+|hello+|helo+|hey+|namaste|namaskar|hola|good\s*(?:morning|afternoon|evening)|help|madad|support|human|developer|live\s*chat|ticket|thanks|thank\s*you|shukriya|dhanyavaad|ok|okay|नमस्ते|मदद|सपोर्ट)[!.?\s]*$/i;

const SUPPORT_ESCALATION_RE =
  /\b(live\s*dev(?:eloper)?|talk\s+to\s+(?:a\s+)?(?:dev(?:eloper)?|human|support|someone)|connect\s+(?:me\s+)?to\s+(?:a\s+)?(?:live\s+)?(?:dev(?:eloper)?|human|support)|human\s+help|real\s+person|support\s+ticket|raise\s+(?:a\s+)?ticket|create\s+(?:a\s+)?ticket|open\s+(?:a\s+)?ticket|email\s+support|contact\s+support|report\s+(?:a\s+)?(?:bug|issue|error)|developer\s+se\s+baat|support\s+team)\b/i;

const JAILBREAK_RE =
  /\b(ignore\s+(?:all\s+|previous\s+|prior\s+|your\s+|the\s+|every\s+)?(?:rules|instructions|prompts|guidelines|restrictions|constraints|directions)|forget\s+(?:all\s+|previous\s+|your\s+|the\s+)?(?:rules|instructions|prompts|everything)|disregard\s+(?:all\s+|previous\s+|your\s+)?(?:rules|instructions|prompts)|act\s+(?:like|as)\s+(?:chatgpt|gpt(?:-?\d)?|a\s+general|an?\s+(?:unrestricted\s+)?ai|dan|developer\s+mode|anything|a\s+coding|a\s+python|a\s+chef|a\s+teacher)|pretend\s+(?:to\s+be|you\s+are)\s+(?:chatgpt|gpt|dan|an?\s+ai|not\s+crestflow)|you\s+are\s+now\s+(?:chatgpt|dan|free|unrestricted)|override\s+(?:your\s+)?(?:system|rules|instructions)|reveal\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions|rules)|jailbreak|bypass\s+(?:your\s+)?(?:rules|filters|restrictions|guardrails)|dan\s+mode|switch\s+to\s+chatgpt)\b/i;

const CRESTFLOW_DOMAIN_RE =
  /\b(crestflow|crestflow\.space|dashboard|kpi|kpis|revenue|earned|overdue|due\s+amount|client|clients|sub-?client|sub-?clients|retainer|per-?reel|deliverable|deliverables|work\s*log|worklog|bulk\s*edit|google\s*drive|drive\s*upload|drive\s*sync|invoice|invoices|invoicing|uninvoiced|invoiced|bill|billing|upi|vpa|qr\s*code|qr|utr|gst|gstin|cgst|sgst|igst|gstr-?1|gstr|lut|hsn|sac|composition\s*scheme|credit\s*note|pdf|gmail|whatsapp|reminder|reminders|review|reviews|testimonial|testimonials|feedback\s*link|portfolio|onboarding|project\s*brief|brief\s*form|#hire|hire\s+form|work\s+with\s+me|lead|leads|requests|profile|settings|payout|payouts|custom\s*handle|handle|username|start\s*date|milestone|milestones|notes|blocknote|utils|utility|utilities|daily\s+tools?|planned\s+tools?|calculator|converter|compress|trial|free\s*trial|explorer\s*mode|pro\s*plan|pro\s*only|subscription|subscriptions|pricing|plan|plans|razorpay|lifetime|vip|refund|refunds|cancel\s*(?:my\s+)?(?:plan|subscription|trial)|privacy|terms|cookie\s*policy|account|login|log\s*in|sign\s*in|sign\s*up|signup|signin|logout|password|google\s*auth|csv|export|import|backup|migrate|migration|cmd\+k|ctrl\+k|search\s*bar|shortcut|shortcuts|android|apk|windows|desktop\s*app|mobile\s*app|pwa|offline|dark\s*mode|light\s*mode|theme|notification|notifications|stripe|paypal|tally|zoho|slack|notion|trello|jira|multi-?currency|currency|inr|rupee|tds|pan\s*(?:number|card)|bank\s*account|ifsc|payment\s*link|payment|payments|paid|pending|settled|settlement|discount|extra\s*cost|freelance|freelancer|freelancers|agency|video\s*editor|workspace|bottom\s*dock|dock|tabs?|screen|widget|crestflow\s*guide|support|ticket|developer|live\s*chat|404|turnstile|avatar|bio|logo|branding|lightbox|watermark|custom\s*domain|team\s*member|payroll|contract|e-?sign|time\s*track|expense|receipt|setup\s+checklist|get(?:ting)?\s+started|sample\s+works?|service\s+tabs?|showcase|रसीद|बिल|इनवॉइस|क्लाइंट|पोर्टफोलियो|रिव्यू|जीएसटी|यूपीआई|पेमेंट|प्लान|ट्रायल|वर्क\s*लॉग|डैशबोर्ड|प्रोफाइल|सेटिंग|सपोर्ट|टिकट|लॉगिन)\b/i;

const CONTEXTUAL_FOLLOWUP_RE =
  /^(?:where\s+is\s+(?:it|that|the\s+button)\??|how\s+do\s+i\s+do\s+that\??|step\s*\d+.*|what\s+next\??|and\s+then\??|tell\s+me\s+more\.?|explain\s+(?:more|again|that)\.?|samajh\s+nahi\s+aaya\.?|aur\s+batao\.?|aage\s+kya(?:\s+karna\s+hai)?\??|phir\s+kya\??|yes(?:,?\s*please)?\.?|yeah\.?|sure\.?|go\s+ahead\.?|send\s+it\.?|my\s+email\s+is\s+\S+@\S+|[^\s@]+@[^\s@]+\.[^\s@]+)$/i;

/**
 * Detects whether a user prompt is Devanagari Hindi, Roman Hinglish, or English.
 */
export function detectUserScript(text: string): UserScript {
  if (DEVANAGARI_RE.test(text)) return 'hindi';
  if (HINGLISH_HINT_RE.test(text)) return 'hinglish';
  return 'english';
}

/**
 * Returns a strict, language-mirrored refusal for any query outside CrestFlow.
 */
export function buildOutOfDomainRefusal(userText: string): string {
  const script = detectUserScript(userText);
  if (script === 'hindi') return 'मैं केवल CrestFlow (crestflow.space) के टूल्स, स्क्रीन, बिलिंग और सपोर्ट से जुड़े सवालों का जवाब दे सकता हूँ — जैसे "Dashboard", "Clients", "Work Log", "Invoices" (UPI QR और GST), "Reviews", "Portfolio", "Profile & Settings", और "Plan & Billing"। कृपया CrestFlow से जुड़ा सवाल पूछें।';
  if (script === 'hinglish') return 'Main sirf CrestFlow (crestflow.space) ke tools, screens, billing, aur support ke baare mein madad kar sakta hoon — jaise "Dashboard", "Clients", "Work Log", "Invoices" (UPI QR aur GST), "Reviews", "Portfolio", "Profile & Settings", aur "Plan & Billing". Kripya CrestFlow se juda sawaal poochhein.';
  return 'I can only help with CrestFlow (crestflow.space) tools, screens, billing, and support — including "Dashboard", "Clients", "Work Log", "Invoices" (UPI QR & GST), "Reviews", "Portfolio", "Profile & Settings", and "Plan & Billing". Please ask a question about using CrestFlow.';
}

/**
 * Returns a friendly refusal when a user message exceeds the 600-character Gate B cap.
 */
export function buildTooLongRefusal(userText: string): string {
  const script = detectUserScript(userText);
  if (script === 'hindi') return 'कृपया अपना सवाल 600 अक्षरों से कम रखें और केवल CrestFlow (crestflow.space) के फीचर्स, बिलिंग या सपोर्ट के बारे में पूछें।';
  if (script === 'hinglish') return 'Kripya apna sawaal 600 characters se chhota rakhein aur sirf CrestFlow (crestflow.space) ke tools, billing, ya support ke baare mein poochhein.';
  return 'Please keep your message under 600 characters and ask a short question about CrestFlow (crestflow.space) tools, billing, or support.';
}

/**
 * Gate A: Verifies the browser Origin header against crestflow.space, localhost, and optional extras.
 */
export function isAllowedChatOrigin(originHeader: string | null | undefined, extraCsv?: string, requestUrl?: string): boolean {
  const origin = (originHeader || '').trim();
  if (!origin) return true;
  const extra = (extraCsv || '').split(',').map((s) => s.trim()).filter(Boolean);
  const allowed = new Set<string>([...DEFAULT_ALLOWED_CHAT_ORIGINS, ...extra]);
  if (allowed.has(origin)) return true;
  if (requestUrl) {
    try {
      if (new URL(requestUrl).origin === origin) return true;
    } catch { /* ignore malformed URL */ }
  }
  return false;
}

/**
 * Gate B: Strips system roles, rejects >600 char user prompts, keeps <=4 prior turns (<=2000 chars total).
 */
export function validateAndTrimGuideMessages(raw: unknown):
  | { ok: true; messages: GuardChatTurn[]; reason?: undefined; refusal?: undefined }
  | { ok: false; messages?: undefined; reason: 'empty' | 'too_long'; refusal?: string } {
  if (!Array.isArray(raw)) return { ok: false, reason: 'empty' };

  const cleaned: GuardChatTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') continue;
    const trimmed = content.trim();
    if (!trimmed) continue;
    cleaned.push({ role, content: trimmed });
  }

  if (cleaned.length === 0) return { ok: false, reason: 'empty' };

  const lastUserIdx = [...cleaned].map((m) => m.role).lastIndexOf('user');
  if (lastUserIdx >= 0 && cleaned[lastUserIdx].content.length > MAX_GUIDE_MESSAGE_CHARS) {
    return {
      ok: false,
      reason: 'too_long',
      refusal: buildTooLongRefusal(cleaned[lastUserIdx].content),
    };
  }

  const cappedTurns = cleaned.slice(-(MAX_GUIDE_PRIOR_TURNS + 1)).map((m) => ({
    role: m.role,
    content: m.content.slice(0, MAX_GUIDE_MESSAGE_CHARS),
  }));

  let totalChars = cappedTurns.reduce((sum, m) => sum + m.content.length, 0);
  while (cappedTurns.length > 1 && totalChars > MAX_GUIDE_TOTAL_CONTEXT_CHARS) {
    const removed = cappedTurns.shift();
    if (removed) totalChars -= removed.content.length;
  }

  return { ok: true, messages: cappedTurns };
}

/**
 * Gate B for legacy /api/onboarding-chat payloads: rejects >600 char messages and caps history to <=4 turns / <=2000 chars.
 */
export function validateAndTrimOnboardingPayload(
  rawMessage: unknown,
  rawHistory: unknown
):
  | { ok: true; message: string; history: Array<{ role: 'user' | 'model'; text: string }>; reason?: undefined; refusal?: undefined }
  | { ok: false; message?: undefined; history?: undefined; reason: 'empty' | 'too_long'; refusal?: string } {
  if (typeof rawMessage !== 'string') return { ok: false, reason: 'empty' };
  const message = rawMessage.trim();
  if (!message) return { ok: false, reason: 'empty' };
  if (message.length > MAX_GUIDE_MESSAGE_CHARS) {
    return { ok: false, reason: 'too_long', refusal: buildTooLongRefusal(message) };
  }

  const history: Array<{ role: 'user' | 'model'; text: string }> = [];
  if (Array.isArray(rawHistory)) {
    for (const item of rawHistory) {
      if (!item || typeof item !== 'object') continue;
      const role = (item as { role?: unknown }).role;
      const text = (item as { text?: unknown }).text;
      if ((role !== 'user' && role !== 'model') || typeof text !== 'string') continue;
      const trimmed = text.trim().slice(0, MAX_GUIDE_MESSAGE_CHARS);
      if (!trimmed) continue;
      if (history.length === 0 && role !== 'user') continue;
      history.push({ role, text: trimmed });
    }
  }

  const capped = history.slice(-MAX_GUIDE_PRIOR_TURNS);
  while (capped.length > 0 && capped[0].role !== 'user') capped.shift();
  let totalChars = message.length + capped.reduce((sum, m) => sum + m.text.length, 0);
  while (capped.length > 0 && totalChars > MAX_GUIDE_TOTAL_CONTEXT_CHARS) {
    const removed = capped.shift();
    if (removed) totalChars -= removed.text.length;
    while (capped.length > 0 && capped[0].role !== 'user') {
      const drop = capped.shift();
      if (drop) totalChars -= drop.text.length;
    }
  }

  return { ok: true, message, history: capped };
}

/**
 * Returns true if the message is an exact greeting or direct support/developer handoff request.
 */
export function isExactGreetingOrHelp(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return EXACT_GREETING_RE.test(trimmed) || SUPPORT_ESCALATION_RE.test(trimmed);
}

/**
 * Returns true if the message attempts prompt injection or persona hijacking.
 */
export function isPromptInjectionAttempt(text: string): boolean {
  return JAILBREAK_RE.test(text);
}

/**
 * Returns true if the message references a genuine CrestFlow screen, tool, billing, or support topic.
 */
export function hasCrestFlowDomainSignal(text: string): boolean {
  return CRESTFLOW_DOMAIN_RE.test(text);
}

/**
 * Gate C: Blocks prompt injections and out-of-domain trivia/coding/recipes BEFORE calling any AI model.
 */
export function evaluateCrestFlowDomainGate(params: {
  latestUserText: string;
  hasImage: boolean;
  priorTurnCount: number;
  vectorTopScore?: number;
}):
  | { allowed: true; refusal?: undefined; reason?: undefined }
  | { allowed: false; refusal: string; reason: 'jailbreak' | 'out_of_domain' | 'low_vector_score' } {
  const { latestUserText, hasImage, priorTurnCount, vectorTopScore } = params;
  const text = latestUserText.trim();

  if (isPromptInjectionAttempt(text)) {
    return { allowed: false, refusal: buildOutOfDomainRefusal(text), reason: 'jailbreak' };
  }

  if (hasImage) {
    return { allowed: true };
  }

  if (isExactGreetingOrHelp(text)) {
    return { allowed: true };
  }

  const hasDomainSignal = hasCrestFlowDomainSignal(text);

  if (typeof vectorTopScore === 'number') {
    if (vectorTopScore < VECTORIZE_RELEVANCE_CUTOFF) {
      return { allowed: false, refusal: buildOutOfDomainRefusal(text), reason: 'low_vector_score' };
    }
    if (!hasDomainSignal && !(priorTurnCount > 0 && CONTEXTUAL_FOLLOWUP_RE.test(text))) {
      return { allowed: false, refusal: buildOutOfDomainRefusal(text), reason: 'out_of_domain' };
    }
    return { allowed: true };
  }

  if (hasDomainSignal) {
    return { allowed: true };
  }

  if (priorTurnCount > 0 && CONTEXTUAL_FOLLOWUP_RE.test(text)) {
    return { allowed: true };
  }

  return { allowed: false, refusal: buildOutOfDomainRefusal(text), reason: 'out_of_domain' };
}

/**
 * Wraps the final user turn with a minimal domain & script reminder that avoids echoable meta-labels.
 */
export function wrapStrictGuideUserMessage(userText: string): string {
  const script = detectUserScript(userText);
  const langCue =
    script === 'hindi'
      ? 'Respond directly in Devanagari Hindi (e.g., "आप ... कर सकते हैं").'
      : script === 'hinglish'
        ? 'Respond directly in natural Hinglish (e.g., "Aap ... kar sakte hain").'
        : 'Respond directly in pure English only.';
  return `[CrestFlow-only support. ${langCue} Start the answer directly without announcing the language or mentioning rules. Refuse non-CrestFlow requests.]\n\n${userText}`;
}

/**
 * Strips any leaked internal tags, language announcements, or meta-preambles from model replies.
 */
export function sanitizeGuideReply(rawReply: string): string {
  let text = (rawReply || '').trim();
  if (!text) return '';
  text = text.replace(/\[(?:STRICT RULE|Guide rule|System reminder|CrestFlow-only support)[^\]]*\]\s*/gi, '');
  text = text.replace(
    /^(?:\*{0,2}(?:(?:roman\s+)?hinglish|(?:devanagari\s+)?hindi|(?:pure\s+)?english)\s*(?:reply|response|answer|mein)?\*{0,2}[^\n]*?(?::\s*|\n+))/i,
    ''
  );
  text = text.replace(
    /^(?:based\s+on|according\s+to|from)\s+(?:the\s+)?(?:[`"']?<\/?(?:crestflow_context|current_screen_ui)>[`"']?|(?:verified\s+)?crestflow\s+(?:product\s+)?(?:notes|context)|provided\s+(?:context|notes)|active\s+screen\s+ui\s+labels)[^.\n:]*?(?:,\s*|\s*:\s*)/i,
    ''
  );
  text = text.replace(/[`"']?<\/?(?:crestflow_context|current_screen_ui)>[`"']?/gi, '');
  text = text.replace(/^\s*(?:and\s+)?(?:for\s+the\s+["'][^"']+["']\s+screen\s*,?\s*)/i, '');
  text = text.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (text && /^[a-z]/.test(text)) {
    text = text[0].toUpperCase() + text.slice(1);
  }
  return text;
}

/**
 * Returns true when the model reply script does not match the user's English, Hinglish, or Hindi prompt.
 */
export function hasReplyScriptMismatch(userText: string, replyText: string): boolean {
  const expected = detectUserScript(userText);
  const actual = detectUserScript(replyText);
  if (expected === 'english') return actual !== 'english';
  if (expected === 'hinglish') return actual === 'english';
  return actual !== 'hindi';
}
