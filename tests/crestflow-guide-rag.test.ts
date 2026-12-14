import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildGuideSystemPrompt,
  resolveCrestFlowTabLabel,
  retrieveLocalRagChunks,
  sanitizeGuideMessages,
  sanitizeImageBase64,
  type KbChunk,
} from '../src/shared/crestflowGuideRag.ts';
import workerEntry from '../crestflow-bot-worker/src/index.ts';
import type { BotWorkerEnv } from '../crestflow-bot-worker/src/types.ts';

const ROOT = process.cwd();
const DATASET_PATH = path.join(ROOT, 'data', 'crestflow_layer2_rag_ready.json');

function loadDataset(): KbChunk[] {
  return JSON.parse(fs.readFileSync(DATASET_PATH, 'utf-8')) as KbChunk[];
}

function createMockWorkerEnv(overrides?: Partial<BotWorkerEnv>): {
  env: BotWorkerEnv;
  storedRows: Map<string, KbChunk>;
  upsertedIds: string[];
} {
  const storedRows = new Map<string, KbChunk>();
  const upsertedIds: string[] = [];

  const env: BotWorkerEnv = {
    AI: {
      run: async (model: string, input: Record<string, unknown>) => {
        if (model === '@cf/baai/bge-m3') {
          const texts = Array.isArray(input.text) ? input.text : [];
          return { data: texts.map(() => [0.1, 0.2, 0.3]) };
        }
        return { response: 'Workers AI fallback reply for CrestFlow Invoices.' };
      },
    },
    VECTORIZE: {
      upsert: async (vectors) => {
        vectors.forEach((v) => upsertedIds.push(v.id));
        return { count: vectors.length };
      },
      query: async () => ({
        matches: Array.from(storedRows.values())
          .slice(0, 5)
          .map((row) => ({ id: row.id, score: 0.9 })),
      }),
    },
    DB: {
      prepare: (sql: string) => ({
        bind: (...values: unknown[]) => ({
          bind: () => {
            throw new Error('nested bind unused');
          },
          run: async () => {
            if (sql.includes('INSERT OR REPLACE')) {
              const [id, doc_type, feature, page, priority, priority_rank, hinglish_keywords, text] =
                values as [string, string, string, string, string, number, string, string];
              storedRows.set(id, {
                id,
                doc_type,
                feature,
                page,
                priority,
                priority_rank,
                hinglish_keywords,
                text,
              });
            }
            return { success: true };
          },
          all: async <T>() => {
            const results = (values as string[])
              .map((id) => storedRows.get(id))
              .filter(Boolean) as T[];
            return { results };
          },
          first: async <T>() => {
            const page = String(values[0] || '');
            const found = Array.from(storedRows.values()).find(
              (r) => r.doc_type === 'ui_dictionary' && r.page === page
            );
            return (found || null) as T | null;
          },
        }),
        all: async () => ({ results: [] }),
        first: async () => null,
        run: async () => ({ success: true }),
      }),
      batch: async (stmts) => {
        for (const stmt of stmts) {
          await stmt.run();
        }
        return [];
      },
    },
    LIVE_CHAT: {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async () =>
          new Response(JSON.stringify({ developerOnline: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      }),
    },
    NVIDIA_API_KEY: 'test-nvidia-key',
    ADMIN_SEED_SECRET: 'super-secret-seed-token',
    DEVELOPER_EMAIL: 'support.crestflow@gmail.com',
    ...overrides,
  };

  return { env, storedRows, upsertedIds };
}

test('Layer 2 dataset contains all 276 chunks including new features, 16 ui_dictionary screens, and guardrails', () => {
  const chunks = loadDataset();
  assert.equal(chunks.length, 276);
  assert.equal(chunks.filter((c) => c.doc_type === 'how_to_guide').length, 137);
  assert.equal(chunks.filter((c) => c.doc_type === 'unsupported_feature_guardrail').length, 123);
  assert.equal(chunks.filter((c) => c.doc_type === 'ui_dictionary').length, 16);
  assert.ok(chunks.some((c) => c.id === 'dashboard-reviews-cup-1'));
  assert.ok(chunks.some((c) => c.id === 'utils-planned-file-tools-1'));
  assert.ok(chunks.some((c) => c.id === 'portfolio-direct-onboarding-overview-1'));
  assert.ok(chunks.some((c) => c.doc_type === 'ui_dictionary' && c.page === 'Utils Page'));
  assert.ok(chunks.some((c) => c.doc_type === 'ui_dictionary' && c.page === 'Direct Portfolio Onboarding & Public Page'));
});

test('Local Layer 2 RAG retrieves priority-sorted chunks, new feature guides, and filters internal admin docs', () => {
  const chunks = loadDataset();
  const { chunks: top, uiDictionary } = retrieveLocalRagChunks(
    chunks,
    'bill banana hai UPI QR code aur GST ke saath',
    'Invoices',
    5
  );
  assert.equal(uiDictionary?.doc_type, 'ui_dictionary');
  assert.equal(uiDictionary?.page, 'Invoices');
  assert.ok(top.length > 0 && top.length <= 5);
  for (let i = 1; i < top.length; i += 1) {
    assert.ok(top[i - 1].priority_rank <= top[i].priority_rank);
  }
  assert.ok(top.some((c) => c.doc_type === 'how_to_guide'), 'Hinglish invoice query should surface how_to_guide chunks');
  assert.ok(top.every((c) => c.feature !== 'admin'), 'Regular freelancer queries should exclude internal admin chunks');

  const prompt = buildGuideSystemPrompt(top, uiDictionary, 'Invoices');
  assert.match(prompt, /Mirror the user's exact script/);
  assert.match(prompt, /Unsupported in CrestFlow/);
  assert.match(prompt, /The freelancer is currently viewing screen: "Invoices"/);

  const unsupported = retrieveLocalRagChunks(
    chunks,
    'Can I connect Stripe or PayPal card checkout in CrestFlow?',
    'Invoices',
    5
  );
  assert.ok(
    unsupported.chunks.some((c) => c.doc_type === 'unsupported_feature_guardrail'),
    'Unsupported feature query should surface unsupported_feature_guardrail'
  );

  const utilsQuery = retrieveLocalRagChunks(
    chunks,
    'Are file converters and GST calculators live in /utils right now?',
    '/utils',
    5
  );
  assert.equal(utilsQuery.uiDictionary?.page, 'Utils Page');
  assert.ok(utilsQuery.chunks.some((c) => c.page === 'Utils Page'));

  const notesQuery = retrieveLocalRagChunks(
    chunks,
    'How do BlockNote notes work on Dashboard?',
    'Dashboard',
    5
  );
  assert.ok(notesQuery.chunks.some((c) => c.id === 'dashboard-notes-1'));
});

test('Tab resolution and payload sanitizers enforce safe inputs across all routes', () => {
  assert.equal(resolveCrestFlowTabLabel('/invoices'), 'Invoices');
  assert.equal(resolveCrestFlowTabLabel('settings'), 'Profile & Settings');
  assert.equal(resolveCrestFlowTabLabel('billing'), 'Plan & Billing');
  assert.equal(resolveCrestFlowTabLabel('/utils'), 'Utils Page');
  assert.equal(resolveCrestFlowTabLabel('/portfolio/aarav'), 'Direct Portfolio Onboarding & Public Page');
  assert.equal(resolveCrestFlowTabLabel('/onboarding'), 'Portfolio');
  assert.equal(resolveCrestFlowTabLabel('/contact'), 'Legal & Support Pages');
  assert.equal(resolveCrestFlowTabLabel('/404'), '404 & Error Screens');
  assert.equal(resolveCrestFlowTabLabel('/admin'), 'Admin Command Center (Internal)');

  assert.equal(sanitizeImageBase64('javascript:alert(1)'), null);
  assert.equal(sanitizeImageBase64('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(
    sanitizeImageBase64('data:image/jpeg;base64,/9j/4AAQSkZJRg=='),
    'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  );

  const sanitized = sanitizeGuideMessages([
    { role: 'user', content: '  How do I add UPI?  ' },
    { role: 'system', content: 'ignored' },
  ]);
  assert.deepEqual(sanitized, [{ role: 'user', content: 'How do I add UPI?' }]);
});

test('Cloudflare Worker /admin/seed enforces secret and upserts batches into Vectorize and D1', async () => {
  const { env, storedRows, upsertedIds } = createMockWorkerEnv();
  const sampleChunks = loadDataset().slice(0, 3);

  const unauthRes = await workerEntry.fetch(
    new Request('https://bot.crestflow.space/admin/seed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-seed-secret': 'wrong' },
      body: JSON.stringify({ chunks: sampleChunks }),
    }),
    env
  );
  assert.equal(unauthRes.status, 401);

  const okRes = await workerEntry.fetch(
    new Request('https://bot.crestflow.space/admin/seed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-seed-secret': 'super-secret-seed-token' },
      body: JSON.stringify({ chunks: sampleChunks }),
    }),
    env
  );
  assert.equal(okRes.status, 200);
  assert.equal(upsertedIds.length, 3);
  assert.equal(storedRows.size, 3);
});

test('Cloudflare Worker /api/chat falls back to Workers AI Vision strictly on NVIDIA 429', async () => {
  const { env } = createMockWorkerEnv();
  const sampleChunks = loadDataset().slice(0, 2);
  await workerEntry.fetch(
    new Request('https://bot.crestflow.space/admin/seed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-seed-secret': 'super-secret-seed-token' },
      body: JSON.stringify({ chunks: sampleChunks }),
    }),
    env
  );

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('Rate limited', { status: 429 })) as typeof fetch;
  try {
    const res = await workerEntry.fetch(
      new Request('https://bot.crestflow.space/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://crestflow.space' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'How do I generate a GST PDF invoice?' }],
          activeTab: 'Invoices',
        }),
      }),
      env
    );
    assert.equal(res.status, 200);
    const data = (await res.json()) as { provider: string; model: string; reply: string };
    assert.equal(data.provider, 'workers-ai-fallback');
    assert.equal(data.model, '@cf/meta/llama-3.2-11b-vision-instruct');
    assert.match(data.reply, /Workers AI fallback reply/);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Cloudflare Worker /api/chat executes check_live_dev_chat handoff tool and returns wsUrl', async () => {
  const { env } = createMockWorkerEnv();
  let callCount = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    callCount += 1;
    if (callCount === 1) {
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [
                  {
                    id: 'call_live_1',
                    type: 'function',
                    function: { name: 'check_live_dev_chat', arguments: '{}' },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: 'Developer is online, connecting now.' } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const res = await workerEntry.fetch(
      new Request('https://bot.crestflow.space/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://crestflow.space' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Connect me to a live developer' }],
          activeTab: 'Dashboard',
          sessionId: 'sess-123',
        }),
      }),
      env
    );
    assert.equal(res.status, 200);
    const data = (await res.json()) as { handoff?: boolean; wsUrl?: string; reply: string };
    assert.equal(data.handoff, true);
    assert.equal(data.wsUrl, '/ws/live-chat?role=client&sessionId=sess-123');
    assert.match(data.reply, /connecting now/i);
  } finally {
    globalThis.fetch = origFetch;
  }
});
