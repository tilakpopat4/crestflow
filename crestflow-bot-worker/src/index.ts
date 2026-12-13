/**
 * Cloudflare Free Plan Worker entry for crestflow-bot-worker.
 * Exposes POST /admin/seed, POST /api/chat, WebSocket /ws/live-chat, and /dev-console.
 */

import {
  EMBEDDING_MODEL,
  buildGuideSystemPrompt,
  resolveCrestFlowTabLabel,
  sanitizeGuideMessages,
  sanitizeImageBase64,
  type KbChunk,
} from '../../src/shared/crestflowGuideRag';
import { renderDevConsoleHtml } from './devConsoleHtml';
import { LiveSupportRoom } from './liveSupportRoom';
import { runNvidiaGuideCompletion } from './nvidiaClient';
import type { BotWorkerEnv, ChatRequestBody } from './types';

export { LiveSupportRoom };

const DEFAULT_ALLOWED_ORIGINS = [
  'https://crestflow.space',
  'https://www.crestflow.space',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
];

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
  const allowed = new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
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
 * Generates 1024-dim embeddings via Cloudflare Workers AI @cf/baai/bge-m3.
 */
async function embedTexts(env: BotWorkerEnv, texts: string[]): Promise<number[][]> {
  const res = (await env.AI.run(EMBEDDING_MODEL, { text: texts })) as {
    data?: number[][];
  };
  if (!Array.isArray(res?.data) || res.data.length !== texts.length) {
    throw new Error('Failed to generate @cf/baai/bge-m3 embeddings.');
  }
  return res.data;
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

  const textsToEmbed = chunks.map(
    (c) => `${c.text} Keywords: ${c.hinglish_keywords || ''}`.trim()
  );
  const vectors = await embedTexts(env, textsToEmbed);

  await env.VECTORIZE.upsert(
    chunks.map((chunk, idx) => ({
      id: String(chunk.id),
      values: vectors[idx],
      metadata: {
        page: String(chunk.page || 'Dashboard'),
        priority_rank: Number(chunk.priority_rank || 3),
      },
    }))
  );

  const stmt = env.DB.prepare(
    `INSERT OR REPLACE INTO kb_chunks
     (id, doc_type, feature, page, priority, priority_rank, hinglish_keywords, text)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const batch = chunks.map((chunk) =>
    stmt.bind(
      String(chunk.id),
      String(chunk.doc_type || 'how_to_guide'),
      String(chunk.feature || 'general'),
      String(chunk.page || 'Dashboard'),
      String(chunk.priority || 'support'),
      Number(chunk.priority_rank || 3),
      String(chunk.hinglish_keywords || ''),
      String(chunk.text || '')
    )
  );
  await env.DB.batch(batch);

  return jsonWithCors({ ok: true, seeded: chunks.length }, 200, request, env);
}

/**
 * Fetches Vectorize topK matches from D1 plus the exact ui_dictionary row for activeTab.
 */
async function retrieveFromVectorizeAndD1(
  env: BotWorkerEnv,
  latestQuery: string,
  activeTab: string
): Promise<{ chunks: KbChunk[]; uiDictionary: KbChunk | null }> {
  const canonicalTab = resolveCrestFlowTabLabel(activeTab);
  const [queryVector] = await embedTexts(env, [latestQuery]);
  const vectorRes = await env.VECTORIZE.query(queryVector, {
    topK: 5,
    returnMetadata: 'all',
  });

  const ids = (vectorRes.matches || []).map((m) => m.id).filter(Boolean);
  let matchedChunks: KbChunk[] = [];

  if (ids.length > 0) {
    const placeholders = ids.map(() => '?').join(', ');
    const queryRes = await env.DB.prepare(
      `SELECT id, doc_type, feature, page, priority, priority_rank, hinglish_keywords, text
       FROM kb_chunks WHERE id IN (${placeholders}) ORDER BY priority_rank ASC`
    )
      .bind(...ids)
      .all<KbChunk>();
    matchedChunks = queryRes.results || [];
  }

  const uiDictionary = await env.DB.prepare(
    `SELECT id, doc_type, feature, page, priority, priority_rank, hinglish_keywords, text
     FROM kb_chunks WHERE doc_type = 'ui_dictionary' AND page = ? LIMIT 1`
  )
    .bind(canonicalTab)
    .first<KbChunk>();

  matchedChunks.sort((a, b) => Number(a.priority_rank) - Number(b.priority_rank));
  return { chunks: matchedChunks, uiDictionary };
}

/**
 * Handles POST /api/chat with Layer 2 Vectorize+D1 RAG, NVIDIA NIM, tools, and Workers AI fallback.
 */
async function handleChat(request: Request, env: BotWorkerEnv): Promise<Response> {
  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return jsonWithCors({ error: 'Invalid JSON request body.' }, 400, request, env);
  }

  const messages = sanitizeGuideMessages(body.messages);
  const imageBase64 = sanitizeImageBase64(body.imageBase64);
  if (messages.length === 0 && !imageBase64) {
    return jsonWithCors({ error: 'Provide a message or screenshot.' }, 400, request, env);
  }

  const normalizedMessages =
    messages.length > 0
      ? messages
      : [{ role: 'user' as const, content: 'Please inspect this screenshot from CrestFlow.' }];

  const activeTab = resolveCrestFlowTabLabel(typeof body.activeTab === 'string' ? body.activeTab : '');
  const userEmail = typeof body.userEmail === 'string' ? body.userEmail.trim().slice(0, 120) : '';
  const sessionId =
    typeof body.sessionId === 'string' && body.sessionId.trim()
      ? body.sessionId.trim().slice(0, 80)
      : `cf-${Date.now()}`;

  const latestUserText =
    [...normalizedMessages].reverse().find((m) => m.role === 'user')?.content || activeTab;

  const { chunks, uiDictionary } = await retrieveFromVectorizeAndD1(env, latestUserText, activeTab);
  const systemPrompt = buildGuideSystemPrompt(chunks, uiDictionary, activeTab);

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
