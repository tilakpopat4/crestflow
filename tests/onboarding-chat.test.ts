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
import type { Env } from '../worker/types';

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

  it('hides chat widget on client-facing public links and admin pages, shows on user screens', () => {
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/portfolio/rahul99')), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/invoice/inv_12345')), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/', '?feedback=true')), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/admin')), true);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/404')), true);

    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/')), false);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/pricing')), false);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/dashboard')), false);
    assert.strictEqual(shouldHideOnboardingChat(resolveRoute('/portfolio')), false);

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
      'src/lib/onboardingChatApi.ts',
      'src/hooks/useOnboardingChat.ts',
      'src/components/chat/CrestGuideManimMascot.tsx',
      'src/components/chat/CrestGuideGsapMascot.tsx',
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
});
