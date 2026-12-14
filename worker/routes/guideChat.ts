/**
 * Cloudflare Worker route handler for POST /api/chat (CrestFlow Guide corner widget).
 * Public/rate-limited endpoint (protected by enforceNotBlocked + per-IP KV rate limit)
 * serving Layer 2 RAG + NVIDIA NIM inference with Workers AI and Gemini fallbacks.
 */

import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai';
import { Env } from '../types';
import { jsonResponse } from './subscription';
import { checkRateLimit } from './notifications';
import {
  DEFAULT_NVIDIA_MODEL,
  FALLBACK_WORKERS_AI_VISION_MODEL,
  GUIDE_MAX_TOKENS,
  GUIDE_TEMPERATURE,
  GUIDE_TOP_P,
  NVIDIA_VISION_FALLBACK_MODEL,
  buildGuideSystemPrompt,
  evaluateCrestFlowDomainGate,
  hasReplyScriptMismatch,
  isAllowedChatOrigin,
  resolveCrestFlowTabLabel,
  retrieveLocalRagChunks,
  sanitizeGuideReply,
  sanitizeImageBase64,
  validateAndTrimGuideMessages,
  wrapStrictGuideUserMessage,
  type GuideChatTurn,
  type KbChunk,
} from '../../src/shared/crestflowGuideRag';
import { ONBOARDING_CHAT_FALLBACK_MODEL, ONBOARDING_CHAT_MODEL } from '../../src/shared/onboardingChatPrompt';

const NVIDIA_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';
const KB_ASSET_PATH = '/assets/aistudio/crestflow_layer2_rag_ready_36f5e502.json';

let cachedChunks: KbChunk[] | null = null;

interface GuideChatBody {
  messages?: unknown;
  activeTab?: unknown;
  imageBase64?: unknown;
}

async function loadKbChunks(requestUrl: string, env: Env): Promise<KbChunk[]> {
  if (cachedChunks) return cachedChunks;
  if (!env.ASSETS?.fetch) return [];
  try {
    const assetUrl = new URL(KB_ASSET_PATH, requestUrl).toString();
    const res = await env.ASSETS.fetch(new Request(assetUrl, { method: 'GET' }));
    if (!res.ok) return [];
    const parsed = (await res.json()) as KbChunk[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      cachedChunks = parsed;
      return cachedChunks;
    }
  } catch {
    // Fall back to empty chunk list so model still responds safely.
  }
  return [];
}

function buildOpenAiMessages(
  systemPrompt: string,
  messages: GuideChatTurn[],
  imageBase64: string | null,
): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [{ role: 'system', content: systemPrompt }];
  messages.forEach((turn, idx) => {
    const isLastUser = idx === messages.length - 1 && turn.role === 'user';
    const userContent = isLastUser
      ? wrapStrictGuideUserMessage(turn.content || 'Please inspect this screenshot from CrestFlow.')
      : turn.content;
    if (isLastUser && imageBase64) {
      out.push({
        role: 'user',
        content: [
          { type: 'text', text: userContent },
          { type: 'image_url', image_url: { url: imageBase64 } },
        ],
      });
    } else {
      out.push({ role: turn.role, content: userContent });
    }
  });
  return out;
}

async function callNvidiaNim(
  apiKey: string,
  model: string,
  openAiMessages: Array<Record<string, unknown>>,
  hasImage: boolean,
  latestUserText: string,
): Promise<{ reply: string; model: string } | null> {
  const send = (targetModel: string, payloadMessages: Array<Record<string, unknown>>) =>
    fetch(NVIDIA_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: targetModel,
        messages: payloadMessages,
        temperature: GUIDE_TEMPERATURE,
        top_p: GUIDE_TOP_P,
        max_tokens: GUIDE_MAX_TOKENS,
        chat_template_kwargs: { enable_thinking: false },
      }),
    });

  let activeModel = model;
  let res = await send(activeModel, openAiMessages);
  if (!res.ok && hasImage && (res.status === 400 || res.status === 422) && activeModel !== NVIDIA_VISION_FALLBACK_MODEL) {
    activeModel = NVIDIA_VISION_FALLBACK_MODEL;
    res = await send(activeModel, openAiMessages);
  }
  if (!res.ok) return null;

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  let reply = sanitizeGuideReply(data.choices?.[0]?.message?.content || '');
  if (reply && hasReplyScriptMismatch(latestUserText, reply)) {
    const retryRes = await send(activeModel, [openAiMessages[0], openAiMessages[openAiMessages.length - 1]]);
    if (retryRes.ok) {
      const retryData = (await retryRes.json()) as { choices?: Array<{ message?: { content?: string | null } }> };
      const retryReply = sanitizeGuideReply(retryData.choices?.[0]?.message?.content || '');
      if (retryReply) reply = retryReply;
    }
  }
  return reply ? { reply, model: activeModel } : null;
}

function extractGeminiText(response: GenerateContentResponse): string {
  const direct = typeof response.text === 'string' ? response.text.trim() : '';
  if (direct) return direct;
  const parts = response.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((p) => (p && typeof p.text === 'string' && !(p as { thought?: boolean }).thought ? p.text : ''))
    .join('')
    .trim();
}

async function callGeminiFallback(
  apiKey: string,
  systemPrompt: string,
  messages: GuideChatTurn[],
  imageBase64: string | null,
): Promise<{ reply: string; model: string } | null> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const contents = messages.map((turn, idx) => {
    const isLastUser = idx === messages.length - 1 && turn.role === 'user';
    const text = isLastUser ? wrapStrictGuideUserMessage(turn.content) : turn.content;
    const parts: Array<Record<string, unknown>> = [{ text }];
    if (isLastUser && imageBase64) {
      const match = imageBase64.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (match) parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
    }
    return { role: turn.role === 'assistant' ? 'model' : 'user', parts };
  });

  for (const model of [ONBOARDING_CHAT_MODEL, ONBOARDING_CHAT_FALLBACK_MODEL]) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: contents as never,
        config:
          model === ONBOARDING_CHAT_MODEL
            ? { systemInstruction: systemPrompt, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }, temperature: GUIDE_TEMPERATURE, maxOutputTokens: GUIDE_MAX_TOKENS }
            : { systemInstruction: systemPrompt, temperature: GUIDE_TEMPERATURE, maxOutputTokens: GUIDE_MAX_TOKENS },
      });
      const reply = sanitizeGuideReply(extractGeminiText(res));
      if (reply) return { reply, model };
    } catch {
      // Try next Gemini model candidate.
    }
  }
  return null;
}

/**
 * Handles POST /api/chat on the primary Cloudflare Worker with 3-Gate Domain Lock.
 */
export async function handleGuideChat(request: Request, env: Env): Promise<Response> {
  if (!isAllowedChatOrigin(request.headers.get('Origin'), env.BASE_URL, request.url)) {
    return jsonResponse({ error: 'Origin not allowed for CrestFlow Guide.' }, 403, request, env);
  }

  const clientIp = (request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'unknown')
    .split(',')[0]
    .trim();
  const rate = await checkRateLimit(`guide_chat_${clientIp}`, 25, 60_000, env);
  if (rate === 'limited') {
    return jsonResponse({ error: 'Too many guide requests. Please wait a minute and try again.' }, 429, request, env);
  }
  if (rate === 'unavailable') {
    return jsonResponse({ error: 'Guide service rate limiter unavailable.' }, 503, request, env);
  }

  let body: GuideChatBody;
  try {
    body = (await request.json()) as GuideChatBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, request, env);
  }

  const imageBase64 = sanitizeImageBase64(body?.imageBase64);
  const validated = validateAndTrimGuideMessages(body?.messages);
  if (!validated.ok) {
    if (validated.reason === 'too_long' && validated.refusal) {
      return jsonResponse({ reply: validated.refusal, provider: 'domain-guard', model: 'gate-b' }, 200, request, env);
    }
    if (!imageBase64) {
      return jsonResponse({ error: 'Please enter a question or attach a screenshot.' }, 400, request, env);
    }
  }

  const normalized: GuideChatTurn[] = validated.ok
    ? validated.messages
    : [{ role: 'user', content: 'Inspect this screenshot.' }];
  const activeTab = resolveCrestFlowTabLabel(typeof body?.activeTab === 'string' ? body.activeTab : '');
  const latestText = [...normalized].reverse().find((m) => m.role === 'user')?.content || activeTab;

  const domainGate = evaluateCrestFlowDomainGate({
    latestUserText: latestText,
    hasImage: Boolean(imageBase64),
    priorTurnCount: Math.max(0, normalized.length - 1),
  });
  if (!domainGate.allowed) {
    return jsonResponse({ reply: domainGate.refusal, provider: 'domain-guard', model: domainGate.reason }, 200, request, env);
  }

  const chunks = await loadKbChunks(request.url, env);
  const { chunks: topChunks, uiDictionary } = retrieveLocalRagChunks(chunks, latestText, activeTab, 5);
  const systemPrompt = buildGuideSystemPrompt(topChunks, uiDictionary, activeTab, latestText);
  const openAiMessages = buildOpenAiMessages(systemPrompt, normalized, imageBase64);

  const nvidiaKey = (env.NVIDIA_API_KEY || '').trim().replace(/^["']+|["']+$/g, '').trim();
  const nvidiaModel = (env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL).trim() || DEFAULT_NVIDIA_MODEL;
  if (nvidiaKey) {
    try {
      const nim = await callNvidiaNim(nvidiaKey, nvidiaModel, openAiMessages, Boolean(imageBase64), latestText);
      if (nim) {
        return jsonResponse({ reply: nim.reply, model: nim.model, provider: 'nvidia' }, 200, request, env);
      }
    } catch {
      // Fall through to Workers AI / Gemini fallbacks.
    }
  }

  if (env.AI) {
    try {
      const aiRes = (await env.AI.run(FALLBACK_WORKERS_AI_VISION_MODEL, {
        messages: openAiMessages,
        max_tokens: GUIDE_MAX_TOKENS,
      })) as { response?: string; choices?: Array<{ message?: { content?: string } }> };
      const reply = sanitizeGuideReply(
        (typeof aiRes?.response === 'string' && aiRes.response) ||
        aiRes?.choices?.[0]?.message?.content ||
        ''
      );
      if (reply) {
        return jsonResponse(
          { reply, model: FALLBACK_WORKERS_AI_VISION_MODEL, provider: 'workers-ai-fallback' },
          200,
          request,
          env,
        );
      }
    } catch {
      // Fall through to Gemini fallback.
    }
  }

  const geminiKey = (env.GEMINI_API_KEY || '').trim().replace(/^["']+|["']+$/g, '').trim();
  if (geminiKey) {
    const gem = await callGeminiFallback(geminiKey, systemPrompt, normalized, imageBase64);
    if (gem) {
      return jsonResponse({ reply: gem.reply, model: gem.model, provider: 'gemini-rag-fallback' }, 200, request, env);
    }
  }

  return jsonResponse(
    { error: 'CrestFlow Guide AI key is not configured on the Worker yet. Set NVIDIA_API_KEY or GEMINI_API_KEY in Cloudflare secrets.' },
    503,
    request,
    env,
  );
}
