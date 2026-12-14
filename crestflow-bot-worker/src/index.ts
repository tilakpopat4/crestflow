/**
 * Cloudflare Free Plan Worker entry for crestflow-bot-worker.
 * Exposes POST /admin/seed, POST /api/chat, WebSocket /ws/live-chat, and /dev-console.
 */

import {
  DEFAULT_ALLOWED_CHAT_ORIGINS,
  buildGuideSystemPrompt,
  evaluateCrestFlowDomainGate,
  isAllowedChatOrigin,
  resolveCrestFlowTabLabel,
  sanitizeImageBase64,
  validateAndTrimGuideMessages,
  type GuideChatTurn,
  type KbChunk,
} from '../../src/shared/crestflowGuideRag';
import { renderDevConsoleHtml } from './devConsoleHtml';
import { retrieveFromVectorizeAndD1, seedKnowledgeBatch } from './kbStore';
import { LiveSupportRoom } from './liveSupportRoom';
import { runNvidiaGuideCompletion } from './nvidiaClient';
import type { BotWorkerEnv, ChatRequestBody } from './types';

export { LiveSupportRoom };

const CHAT_RATE_WINDOW_MS = 60_000;
const CHAT_RATE_MAX = 25;
const ipRateBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = ipRateBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    ipRateBuckets.set(ip, { count: 1, resetAt: now + CHAT_RATE_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > CHAT_RATE_MAX;
}

/**
 * Constant-time string comparison to verify ADMIN_SEED_SECRET safely.
 */
function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Resolves an allowed CORS origin for browser calls from crestflow.space or localhost.
 */
function resolveCorsOrigin(request: Request, env: BotWorkerEnv): string {
  const origin = request.headers.get('Origin') || '';
  const extra = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = new Set<string>([...DEFAULT_ALLOWED_CHAT_ORIGINS, ...extra]);
  if (allowed.has(origin)) return origin;
  return 'https://crestflow.space';
}

function jsonWithCors(
  payload: unknown,
  status: number,
  request: Request,
  env: BotWorkerEnv
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': resolveCorsOrigin(request, env),
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-seed-secret',
      Vary: 'Origin',
    },
  });
}

/**
 * Handles POST /admin/seed in batches of <= 25 chunks to stay under Cloudflare's 10ms Free CPU cap.
 */
async function handleAdminSeed(request: Request, env: BotWorkerEnv): Promise<Response> {
  const provided = (request.headers.get('x-seed-secret') || '').trim();
  const expected = (env.ADMIN_SEED_SECRET || '').trim();
  if (!expected || !safeEqual(provided, expected)) {
    return jsonWithCors({ error: 'Unauthorized seed request.' }, 401, request, env);
  }

  let body: { chunks?: KbChunk[] };
  try {
    body = (await request.json()) as { chunks?: KbChunk[] };
  } catch {
    return jsonWithCors({ error: 'Invalid JSON payload.' }, 400, request, env);
  }

  const chunks = Array.isArray(body?.chunks) ? body.chunks : [];
  if (chunks.length === 0 || chunks.length > 25) {
    return jsonWithCors({ error: 'Provide between 1 and 25 chunks per batch.' }, 400, request, env);
  }

  const seeded = await seedKnowledgeBatch(env, chunks);
  return jsonWithCors({ ok: true, seeded }, 200, request, env);
}

/**
 * Handles POST /api/chat with 3-Gate Anti-Abuse Lock, Vectorize+D1 RAG, NVIDIA NIM, and fallback.
 */
async function handleChat(request: Request, env: BotWorkerEnv): Promise<Response> {
  if (!isAllowedChatOrigin(request.headers.get('Origin'), env.ALLOWED_ORIGINS, request.url)) {
    return jsonWithCors({ error: 'Origin not allowed for CrestFlow Guide.' }, 403, request, env);
  }

  const clientIp = (request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'unknown')
    .split(',')[0]
    .trim();
  if (isRateLimited(clientIp)) {
    return jsonWithCors({ error: 'Too many guide requests. Please wait a minute and try again.' }, 429, request, env);
  }

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return jsonWithCors({ error: 'Invalid JSON request body.' }, 400, request, env);
  }

  const imageBase64 = sanitizeImageBase64(body.imageBase64);
  const validated = validateAndTrimGuideMessages(body.messages);
  if (!validated.ok) {
    if (validated.reason === 'too_long' && validated.refusal) {
      return jsonWithCors({ reply: validated.refusal, provider: 'domain-guard', model: 'gate-b' }, 200, request, env);
    }
    if (!imageBase64) {
      return jsonWithCors({ error: 'Provide a message or screenshot.' }, 400, request, env);
    }
  }

  const normalizedMessages: GuideChatTurn[] = validated.ok
    ? validated.messages
    : [{ role: 'user', content: 'Please inspect this screenshot from CrestFlow.' }];

  const activeTab = resolveCrestFlowTabLabel(typeof body.activeTab === 'string' ? body.activeTab : '');
  const userEmail = typeof body.userEmail === 'string' ? body.userEmail.trim().slice(0, 120) : '';
  const sessionId =
    typeof body.sessionId === 'string' && body.sessionId.trim()
      ? body.sessionId.trim().slice(0, 80)
      : `cf-${Date.now()}`;

  const latestUserText =
    [...normalizedMessages].reverse().find((m) => m.role === 'user')?.content || activeTab;
  const priorTurnCount = Math.max(0, normalizedMessages.length - 1);

  const preGate = evaluateCrestFlowDomainGate({
    latestUserText,
    hasImage: Boolean(imageBase64),
    priorTurnCount,
  });
  if (!preGate.allowed) {
    return jsonWithCors({ reply: preGate.refusal, provider: 'domain-guard', model: preGate.reason }, 200, request, env);
  }

  const { chunks, uiDictionary, topScore } = await retrieveFromVectorizeAndD1(env, latestUserText, activeTab);
  const domainGate = evaluateCrestFlowDomainGate({
    latestUserText,
    hasImage: Boolean(imageBase64),
    priorTurnCount,
    vectorTopScore: topScore,
  });
  if (!domainGate.allowed) {
    return jsonWithCors({ reply: domainGate.refusal, provider: 'domain-guard', model: domainGate.reason }, 200, request, env);
  }

  const systemPrompt = buildGuideSystemPrompt(chunks, uiDictionary, activeTab, latestUserText);

  try {
    const result = await runNvidiaGuideCompletion({
      env,
      systemPrompt,
      messages: normalizedMessages,
      imageBase64,
      activeTab,
      userEmail,
      sessionId,
    });
    return jsonWithCors(result, 200, request, env);
  } catch (err) {
    console.error('[crestflow-bot-worker /api/chat]', err instanceof Error ? err.message : err);
    return jsonWithCors(
      { error: 'Unable to reach CrestFlow Guide right now. Please try again.' },
      502,
      request,
      env
    );
  }
}

export default {
  async fetch(request: Request, env: BotWorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': resolveCorsOrigin(request, env),
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, x-seed-secret',
          Vary: 'Origin',
        },
      });
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonWithCors({ ok: true, worker: 'crestflow-bot-worker' }, 200, request, env);
    }

    if (url.pathname === '/admin/seed' && request.method === 'POST') {
      return handleAdminSeed(request, env);
    }

    if (url.pathname === '/api/chat' && request.method === 'POST') {
      return handleChat(request, env);
    }

    if (url.pathname === '/dev-console' && request.method === 'GET') {
      return new Response(renderDevConsoleHtml(), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (url.pathname === '/ws/live-chat') {
      const role = url.searchParams.get('role');
      if (role === 'developer') {
        const token = (url.searchParams.get('token') || '').trim();
        const expected = (env.ADMIN_SEED_SECRET || '').trim();
        if (!expected || !safeEqual(token, expected)) {
          return new Response('Unauthorized developer socket', { status: 401 });
        }
      }
      const id = env.LIVE_CHAT.idFromName('global-support');
      const stub = env.LIVE_CHAT.get(id);
      return stub.fetch(request);
    }

    return jsonWithCors({ error: 'Not found' }, 404, request, env);
  },
};
