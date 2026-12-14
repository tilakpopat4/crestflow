/**
 * Unit & integration verification tests for the CrestFlow new-user onboarding Gemini chatbot.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAX_CHAT_HISTORY_TURNS,
  MAX_CHAT_MESSAGE_CHARS,
  ONBOARDING_CHAT_FALLBACK_MODEL,
  ONBOARDING_CHAT_MODEL,
  buildOnboardingSystemInstruction,
  getStarterPrompts,
  sanitizeOnboardingHistory,
  sanitizeUserMessage,
} from '../src/shared/onboardingChatPrompt';
import { resolveRoute } from '../src/lib/router';
import {
  resolveGuideContextRoute,
  shouldHideOnboardingChat,
} from '../src/components/chat/OnboardingChatHost';
import { handleOnboardingChat } from '../worker/routes/onboardingChat';
import workerEntry from '../worker/index';
import type { Env } from '../worker/types';

import os from 'node:os';
import {
  DEFAULT_WORKERS_AI_LORA_BASE_MODEL,
  buildCloudflareAiRestUrl,
  buildWorkersAiLoraPayload,
  buildWorkersAiMessages,
  extractWorkersAiReply,
  invokeWorkersAiLoraRest,
  isDeprecatedWorkersAiModelError,
  resolveWorkersAiLoraConfig,
} from '../src/shared/workersAiLora';
import {
  createSanitizedUploadStagingDir,
  sanitizePeftAdapterConfig,
  validateLoraAdapterDir,
} from '../scripts/upload-workers-ai-lora';

describe('CrestFlow Onboarding Gemini Chatbot', () => {
  it('targets gemini-4-hydrogen with gemini-3.1-flash-lite fallback and includes core CrestFlow onboarding guidance', () => {
    assert.strictEqual(ONBOARDING_CHAT_MODEL, 'gemini-4-hydrogen');
    assert.strictEqual(ONBOARDING_CHAT_FALLBACK_MODEL, 'gemini-3.1-flash-lite');
    const prompt = buildOnboardingSystemInstruction({
      route: 'invoices',
      isAuthenticated: true,
      isTrialOrNew: true,
    });
    assert.ok(prompt.includes('CrestFlow Product Guide'));
    assert.ok(prompt.includes('UPI'));
    assert.ok(prompt.includes('crestflow.space/portfolio/<username>'));
    assert.ok(prompt.includes('Current screen: Invoices & UPI/GST billing.'));
    assert.ok(prompt.includes('new user or active free trial'));
  });

  it('sanitizes conversation history safely and caps turn count and message length', () => {
    const oversized = 'a'.repeat(MAX_CHAT_MESSAGE_CHARS + 200);
    const raw = [
      { role: 'model', text: 'Should be skipped because history must start with user' },
      { role: 'user', text: `  ${oversized}  ` },
      { role: 'invalid', text: 'Ignored' },
      { role: 'model', text: 'Helpful reply' },
      { role: 'user', text: '   ' },
    ];

    const sanitized = sanitizeOnboardingHistory(raw);
    assert.strictEqual(sanitized.length, 2);
    assert.strictEqual(sanitized[0].role, 'user');
    assert.strictEqual(sanitized[0].text.length, MAX_CHAT_MESSAGE_CHARS);
    assert.strictEqual(sanitized[1].role, 'model');
    assert.strictEqual(sanitized[1].text, 'Helpful reply');

    const longHistory = Array.from({ length: MAX_CHAT_HISTORY_TURNS + 6 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'model',
      text: `Turn ${i}`,
    }));
    assert.strictEqual(sanitizeOnboardingHistory(longHistory).length, MAX_CHAT_HISTORY_TURNS);
    assert.strictEqual(sanitizeUserMessage('  hello  '), 'hello');
    assert.strictEqual(sanitizeUserMessage(null), '');
  });

  it('returns route-aware starter prompts for visitors and signed-in screens', () => {
    const visitorPrompts = getStarterPrompts('landing', false);
    assert.strictEqual(visitorPrompts.length, 4);
    assert.ok(visitorPrompts.some((q) => q.toLowerCase().includes('free trial')));

    const portfolioPrompts = getStarterPrompts('portfolio', true);
    assert.ok(portfolioPrompts.some((q) => q.includes('/portfolio/<username>')));

    const invoicePrompts = getStarterPrompts('invoices', true);
    assert.ok(invoicePrompts.some((q) => q.toLowerCase().includes('upi')));
  });

  it('shows chat widget only inside the signed-in workspace tool and hides on landing, login, pricing, legal, admin, and public links', () => {
    // Hidden on all unauthenticated / landing / auth pages
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/'), false), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/landing'), false), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/login'), false), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/signup'), false), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/pricing'), false), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/dashboard'), false), true);

    // Hidden even when signed in on non-tool pages (auth, promo, pricing, legal, admin, public links, 404)
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/login'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/landing'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/pricing'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/privacy'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/terms'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/contact'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/portfolio/rahul99'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/invoice/inv_12345'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/', '?feedback=true'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/admin'), true), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/404'), true), true);

    // Visible only inside signed-in workspace tool routes
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/dashboard'), true), false);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/clients'), true), false);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/work'), true), false);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/invoices'), true), false);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/portfolio'), true), false);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/profile'), true), false);

    assert.strictEqual(resolveGuideContextRoute(resolveRoute('/'), false), 'landing');
    assert.strictEqual(resolveGuideContextRoute(resolveRoute('/signup'), false), 'auth');
    assert.strictEqual(resolveGuideContextRoute(resolveRoute('/invoices'), true), 'invoices');
  });

  it('worker route validates input and reports missing server GEMINI_API_KEY without faking replies', async () => {
    const mockEnv = { BASE_URL: 'https://crestflow.space' } as unknown as Env;

    const emptyReq = new Request('https://crestflow.space/api/onboarding-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    const emptyRes = await handleOnboardingChat(emptyReq, mockEnv);
    assert.strictEqual(emptyRes.status, 400);

    const noKeyReq = new Request('https://crestflow.space/api/onboarding-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'How do invoices work?' }),
    });
    const noKeyRes = await handleOnboardingChat(noKeyReq, mockEnv);
    assert.strictEqual(noKeyRes.status, 503);
    const noKeyData = (await noKeyRes.json()) as { error?: string; reply?: string };
    assert.ok(noKeyData.error && noKeyData.error.includes('GEMINI_API_KEY'));
    assert.strictEqual(noKeyData.reply, undefined);
  });

  it('routes Cloudflare Worker requests through Gemma 2B LoRA first and falls back on 410/errors', async () => {
    let capturedModel = '';
    let capturedInput: Record<string, unknown> = {};
    const loraEnv = {
      BASE_URL: 'https://crestflow.space',
      CLOUDFLARE_AI_LORA_ID: 'crestflow-gemma-guide',
      AI: {
        run: async (model: string, input: Record<string, unknown>) => {
          capturedModel = model;
          capturedInput = input;
          return { response: 'Open Invoices and select a client to generate a UPI QR invoice.<end_of_turn>' };
        },
      },
    } as unknown as Env;

    const req = new Request('https://crestflow.space/api/onboarding-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'How do I create an invoice?',
        history: [
          { role: 'user', text: 'Hi' },
          { role: 'model', text: 'Hello! Ask me anything about CrestFlow.' },
        ],
        context: { route: 'invoices', isAuthenticated: true, isTrialOrNew: true },
      }),
    });

    const res = await handleOnboardingChat(req, loraEnv);
    assert.strictEqual(res.status, 200);
    const data = (await res.json()) as { reply?: string; model?: string; provider?: string };
    assert.strictEqual(capturedModel, DEFAULT_WORKERS_AI_LORA_BASE_MODEL);
    assert.strictEqual(capturedInput.lora, 'crestflow-gemma-guide');
    assert.ok(Array.isArray(capturedInput.messages));
    const gemmaMsgs = capturedInput.messages as Array<{ role: string; content: string }>;
    assert.strictEqual(gemmaMsgs.some((m) => m.role === 'system'), false);
    assert.strictEqual(gemmaMsgs[0].role, 'user');
    assert.ok(gemmaMsgs[0].content.includes('CrestFlow Product Guide'));
    assert.ok(gemmaMsgs[0].content.endsWith('Hi'));
    assert.strictEqual(gemmaMsgs[1].role, 'assistant');
    assert.strictEqual(gemmaMsgs[2].role, 'user');
    assert.strictEqual(gemmaMsgs[2].content, 'How do I create an invoice?');
    assert.strictEqual(data.provider, 'cloudflare-workers-ai');
    assert.strictEqual(data.model, '@cf/google/gemma-2b-it-lora:crestflow-gemma-guide');
    assert.strictEqual(data.reply, 'Open Invoices and select a client to generate a UPI QR invoice.');

    const mistralMsgs = buildWorkersAiMessages('Sys', [], 'Hello', '@cf/mistral/mistral-7b-instruct-v0.1');
    assert.strictEqual(mistralMsgs[0].role, 'system');

    const failingEnv = {
      BASE_URL: 'https://crestflow.space',
      CLOUDFLARE_AI_LORA_ID: 'crestflow-gemma-guide',
      AI: {
        run: async () => {
          throw new Error('HTTP 410 Gone (code 5028): model deprecated');
        },
      },
    } as unknown as Env;
    const fallbackRes = await handleOnboardingChat(
      new Request('https://crestflow.space/api/onboarding-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'How do I add a client?' }),
      }),
      failingEnv
    );
    assert.strictEqual(fallbackRes.status, 503);
    const fallbackBody = (await fallbackRes.json()) as { error?: string };
    assert.ok(fallbackBody.error && fallbackBody.error.includes('GEMINI_API_KEY'));
  });

  it('validates Workers AI LoRA config, raw Gemma prompt formatting, REST URLs, and adapter directory checks', async () => {
    assert.strictEqual(resolveWorkersAiLoraConfig({ CLOUDFLARE_AI_LORA_ID: '' }), null);
    assert.strictEqual(
      resolveWorkersAiLoraConfig({ CLOUDFLARE_AI_LORA_ID: 'guide', CLOUDFLARE_AI_LORA_BASE_MODEL: '../evil' }),
      null
    );

    const rawConfig = resolveWorkersAiLoraConfig({
      CLOUDFLARE_AI_LORA_ID: 'crestflow-lora',
      CLOUDFLARE_AI_LORA_RAW: 'true',
      CLOUDFLARE_AI_LORA_MAX_TOKENS: '256',
    });
    assert.ok(rawConfig);
    const rawPayload = buildWorkersAiLoraPayload(rawConfig, 'System rules', [], 'How do UPI QRs work?');
    assert.strictEqual(rawPayload.raw, true);
    assert.ok(rawPayload.prompt?.includes('<start_of_turn>user\nSystem rules\n\nHow do UPI QRs work?<end_of_turn>'));

    assert.strictEqual(buildCloudflareAiRestUrl('not-a-hex-id', DEFAULT_WORKERS_AI_LORA_BASE_MODEL), null);
    const validAccountId = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    assert.strictEqual(
      buildCloudflareAiRestUrl(validAccountId, DEFAULT_WORKERS_AI_LORA_BASE_MODEL),
      `https://api.cloudflare.com/client/v4/accounts/${validAccountId}/ai/run/@cf/google/gemma-2b-it-lora`
    );
    assert.strictEqual(isDeprecatedWorkersAiModelError(new Error('410 Gone 5028')), true);
    assert.strictEqual(extractWorkersAiReply({ result: { response: '  Done!<eos> ' } }), 'Done!');

    const restReply = await invokeWorkersAiLoraRest({
      accountId: validAccountId,
      apiToken: 'cf-test-token',
      config: rawConfig,
      payload: rawPayload,
      fetchImpl: (async () =>
        new Response(JSON.stringify({ success: true, result: { response: 'REST LoRA answer' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch,
    });
    assert.strictEqual(restReply, 'REST LoRA answer');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-lora-test-'));
    let stagingDir = '';
    try {
      const unslothPeft022Config = {
        alora_invocation_tokens: null,
        alpha_pattern: {},
        arrow_config: null,
        auto_mapping: { base_model_class: 'GemmaForCausalLM', unsloth_fixed: true },
        base_model_name_or_path: 'google/gemma-2b-it',
        bias: 'none',
        ensure_weight_tying: false,
        lora_alpha: 16,
        lora_dropout: 0,
        peft_type: 'LORA',
        peft_version: '0.22.0',
        qalora_group_size: 16,
        r: 8,
        rank_pattern: {},
        target_modules: ['q_proj', 'v_proj'],
        task_type: 'CAUSAL_LM',
        velora_config: null,
        model_type: 'gemma',
      };
      fs.writeFileSync(path.join(tmpDir, 'adapter_config.json'), JSON.stringify(unslothPeft022Config));
      fs.writeFileSync(path.join(tmpDir, 'adapter_model.safetensors'), Buffer.from('weights'));
      const okCheck = validateLoraAdapterDir(tmpDir);
      assert.strictEqual(okCheck.valid, true);
      assert.strictEqual(okCheck.modelType, 'gemma');

      const { sanitized, removedKeys } = sanitizePeftAdapterConfig(unslothPeft022Config);
      assert.strictEqual(sanitized.auto_mapping, null);
      assert.strictEqual(sanitized.model_type, 'gemma');
      assert.strictEqual(sanitized.r, 8);
      assert.strictEqual('ensure_weight_tying' in sanitized, false);
      assert.strictEqual('velora_config' in sanitized, false);
      assert.ok(removedKeys.includes('ensure_weight_tying'));
      assert.ok(removedKeys.includes('auto_mapping (normalized to null)'));

      stagingDir = createSanitizedUploadStagingDir(tmpDir, sanitized);
      const stagedCfg = JSON.parse(fs.readFileSync(path.join(stagingDir, 'adapter_config.json'), 'utf-8'));
      const origCfg = JSON.parse(fs.readFileSync(path.join(tmpDir, 'adapter_config.json'), 'utf-8'));
      assert.strictEqual(stagedCfg.auto_mapping, null);
      assert.strictEqual(origCfg.peft_version, '0.22.0');
      assert.ok(fs.existsSync(path.join(stagingDir, 'adapter_model.safetensors')));

      fs.writeFileSync(path.join(tmpDir, 'adapter_config.json'), JSON.stringify({ r: 8 }));
      const badCheck = validateLoraAdapterDir(tmpDir);
      assert.strictEqual(badCheck.valid, false);
      assert.ok(badCheck.errors.some((e) => e.includes('model_type')));
    } finally {
      if (stagingDir) fs.rmSync(stagingDir, { recursive: true, force: true });
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces server-side SDK isolation, User-Agent header, safe rendering, and 300-line ceiling', () => {
    const serverFiles = ['server.ts', 'worker/routes/onboardingChat.ts'];
    for (const rel of serverFiles) {
      const content = fs.readFileSync(path.resolve(rel), 'utf-8');
      assert.ok(content.includes("from '@google/genai'"), `${rel} must use @google/genai`);
      assert.ok(content.includes("'User-Agent': 'aistudio-build'"), `${rel} must set User-Agent header`);
      assert.ok(content.includes('ai.chats.create'), `${rel} must use multi-turn ai.chats.create`);
      assert.ok(content.includes('ThinkingLevel.LOW'), `${rel} must use ThinkingLevel.LOW for fast guide responses`);
      assert.ok(!content.includes("app.get('*'"), `${rel} must not use Express 5 incompatible app.get('*')`);
      if (rel === 'server.ts') {
        assert.ok(!/status\((?:502|503|504)\)|status:\s*(?:502|503|504)/.test(content), 'server.ts must avoid 502/503/504 so proxy error_page never swaps JSON for HTML');
      }
      assert.ok(content.split('\n').length <= 300, `${rel} must stay <= 300 lines`);
    }

    const clientFiles = [
      'src/shared/onboardingChatPrompt.ts',
      'src/shared/workersAiLora.ts',
      'src/lib/onboardingChatApi.ts',
      'src/hooks/useOnboardingChat.ts',
      'src/components/chat/CrestGuideManimMascot.tsx',
      'src/components/chat/CrestGuideGsapMascot.tsx',
      'src/components/chat/MascotCompareStrip.tsx',
      'src/components/chat/OnboardingChatMessages.tsx',
      'src/components/chat/OnboardingChatWidget.tsx',
      'src/components/chat/OnboardingChatHost.tsx',
      'src/App.tsx',
    ];
    for (const rel of clientFiles) {
      const content = fs.readFileSync(path.resolve(rel), 'utf-8');
      assert.ok(!content.includes('@google/genai'), `${rel} must not import @google/genai on client`);
      assert.ok(!content.includes('dangerouslySetInnerHTML'), `${rel} must not use dangerouslySetInnerHTML`);
      assert.ok(content.split('\n').length <= 300, `${rel} must stay <= 300 lines`);
    }
  });

  it('client API rejects 200 HTML fallback responses clearly instead of reporting an empty reply', async () => {
    const { sendOnboardingChatMessage } = await import('../src/lib/onboardingChatApi');
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response('<!doctype html><html><body>SPA</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })) as typeof fetch;

    try {
      await assert.rejects(
        () => sendOnboardingChatMessage({ message: 'How does CrestFlow work?', history: [] }),
        /not responding with JSON/
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('handles POST /api/chat on main Cloudflare Worker instead of returning 404 Endpoint not found', async () => {
    const mockEnv = {
      BASE_URL: 'https://crestflow.space',
      NVIDIA_API_KEY: 'test-key-not-real',
      NVIDIA_MODEL: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      ASSETS: {
        fetch: async () =>
          new Response(
            JSON.stringify([
              {
                id: 'chunk-1',
                doc_type: 'how_to_guide',
                feature: 'invoices',
                page: 'Invoices',
                priority: 'high',
                priority_rank: 1,
                hinglish_keywords: 'upi qr',
                text: 'Go to Invoices and click Issue Invoice to generate a UPI QR code.',
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          ),
      },
    } as unknown as Env;

    const originalFetch = globalThis.fetch;
    let capturedUrl = '';
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      capturedUrl = String(input);
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Go to Invoices and click Issue Invoice.' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      const res = await workerEntry.fetch(
        new Request('https://crestflow.space/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', content: 'How do I generate a UPI QR?' }],
            activeTab: 'Invoices',
            sessionId: 'sess-main-1',
          }),
        }),
        mockEnv
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(capturedUrl, 'https://integrate.api.nvidia.com/v1/chat/completions');
      const data = (await res.json()) as { reply?: string; provider?: string; model?: string };
      assert.strictEqual(data.provider, 'nvidia');
      assert.strictEqual(data.model, 'nvidia/nemotron-3.5-lightning-30b-a3b');
      assert.ok(data.reply?.includes('Issue Invoice'));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
