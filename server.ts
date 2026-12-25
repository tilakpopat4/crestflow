/**
 * Full-stack Express server for CrestFlow preview and production hosting.
 * Mounts server-side Gemini onboarding chat API alongside Vite middleware (dev)
 * or static dist assets (production) on port 3000.
 */

import express from 'express';
import type { Request, Response } from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai';
import { handleGuideChatRequest } from './server/guideChatHandler.ts';
import { registerAuthOtpRoutes } from './server/authOtpRoutes.ts';
import { fetchLinkPreviewMetadata } from './src/shared/linkPreviewServer.ts';
import { parseSafePublicUrl } from './src/shared/linkPreview.ts';
import { attachLiveChatWebSocket } from './server/liveChatHub.ts';
import { renderDevConsoleHtml } from './crestflow-bot-worker/src/devConsoleHtml.ts';
import {
  GUIDE_MAX_TOKENS,
  GUIDE_TEMPERATURE,
  evaluateCrestFlowDomainGate,
  isAllowedChatOrigin,
  sanitizeGuideReply,
  validateAndTrimOnboardingPayload,
  wrapStrictGuideUserMessage,
} from './src/shared/crestflowGuideGuard.ts';
import {
  ONBOARDING_CHAT_MODEL,
  ONBOARDING_CHAT_FALLBACK_MODEL,
  buildOnboardingSystemInstruction,
  type OnboardingChatContext,
} from './src/shared/onboardingChatPrompt.ts';
import { extractInstagramHandle, extractInstagramOgImageUrl } from './src/shared/avatarUtils.ts';
import { createIgAvatarPipeline } from './server/ig-avatar-pipeline/index.ts';
import { createMcpConnectorRouter } from './server/mcpConnector.ts';
import {
  buildWorkersAiLoraPayload,
  invokeWorkersAiLoraRest,
  isDeprecatedWorkersAiModelError,
  resolveWorkersAiLoraConfig,
  sanitizeWorkersAiValue,
} from './src/shared/workersAiLora.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const MODEL_CANDIDATES = [ONBOARDING_CHAT_MODEL, ONBOARDING_CHAT_FALLBACK_MODEL] as const;

const ipWindowMap = new Map<string, { count: number; resetAt: number }>();

/**
 * Loads local .env / .env.local values without overriding already-set process environment secrets.
 */
function loadLocalEnvFiles(): void {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.resolve(__dirname, filename);
    if (!fs.existsSync(filePath)) continue;
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']+|["']+$/g, '');
        if (key && !process.env[key]) {
          process.env[key] = val;
        }
      }
    } catch {
      // Ignore unreadable local env files.
    }
  }
}

/**
 * Resolves the listen port from CLI --port, process.env.PORT, or default 3000.
 */
function resolveListenPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const parsed = Number(process.argv[portFlagIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const envPort = Number(process.env.PORT || 3000);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}

/**
 * Simple in-memory fixed-window rate limiter per client IP.
 */
function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const entry = ipWindowMap.get(ipKey);
  if (!entry || now >= entry.resetAt) {
    ipWindowMap.set(ipKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX_REQUESTS;
}


/**
 * Extracts visible text output from a GenerateContentResponse safely.
 */
function extractReplyText(response: GenerateContentResponse): string {
  const direct = typeof response.text === 'string' ? response.text.trim() : '';
  if (direct) return direct;
  const parts = response.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((p) => (p && typeof p.text === 'string' && !(p as { thought?: boolean }).thought ? p.text : ''))
    .join('')
    .trim();
}

/**
 * Maps upstream Gemini SDK errors to safe client-facing HTTP status and message.
 * Avoids 502/503/504 status codes so reverse proxies with error_page HTML fallbacks preserve JSON.
 */
function classifyGeminiError(err: unknown): { status: number; message: string; retryable: boolean } {
  const lower = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return { status: 429, message: 'The guide assistant is busy right now. Please wait a moment and try again.', retryable: true };
  }
  if (lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded') || lower.includes('503')) {
    return { status: 500, message: 'The guide assistant is temporarily experiencing high demand. Please try again in a moment.', retryable: true };
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('api_key_invalid') || lower.includes('api key') || lower.includes('permission_denied')) {
    return { status: 500, message: 'The Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.', retryable: false };
  }
  return { status: 500, message: 'Unable to reach the CrestFlow guide assistant right now. Please try again.', retryable: true };
}

/**
 * Handles multi-turn new-user onboarding Q&A via server-side Gemini API.
 */
async function handleOnboardingChat(req: Request, res: Response): Promise<void> {
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const reqOriginUrl = hostHeader ? `${proto}://${String(hostHeader).split(',')[0].trim()}` : undefined;
  if (!isAllowedChatOrigin(req.headers.origin, process.env.ALLOWED_ORIGINS, reqOriginUrl)) {
    res.status(403).json({ error: 'Origin not allowed for CrestFlow Guide.' });
    return;
  }

  const ipKey = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
  if (isRateLimited(ipKey)) {
    res.status(429).json({ error: 'Too many messages sent. Please wait a minute and try again.' });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as { message?: unknown; history?: unknown; context?: OnboardingChatContext };
  const validated = validateAndTrimOnboardingPayload(body.message, body.history);
  if (!validated.ok) {
    if (validated.reason === 'too_long' && validated.refusal) {
      res.status(200).json({ reply: validated.refusal, provider: 'domain-guard', model: 'gate-b' });
      return;
    }
    res.status(400).json({ error: 'Please enter a question before sending.' });
    return;
  }
  const { message, history } = validated;

  const gate = evaluateCrestFlowDomainGate({ latestUserText: message, hasImage: false, priorTurnCount: history.length });
  if (!gate.allowed) { res.status(200).json({ reply: gate.refusal, provider: 'domain-guard', model: gate.reason }); return; }
  const systemInstruction = buildOnboardingSystemInstruction(body.context);
  const loraConfig = resolveWorkersAiLoraConfig(process.env);
  const cfAccountId = sanitizeWorkersAiValue(process.env.CLOUDFLARE_ACCOUNT_ID);
  const cfApiToken = sanitizeWorkersAiValue(process.env.CLOUDFLARE_API_TOKEN);

  if (loraConfig && cfAccountId && cfApiToken) {
    try {
      const payload = buildWorkersAiLoraPayload(loraConfig, systemInstruction, history, message);
      const loraReply = await invokeWorkersAiLoraRest({ accountId: cfAccountId, apiToken: cfApiToken, config: loraConfig, payload });
      if (loraReply) {
        res.status(200).json({ reply: loraReply, model: `${loraConfig.baseModel}:${loraConfig.loraId}`, provider: 'cloudflare-workers-ai' });
        return;
      }
      console.warn(`[OnboardingChat] Empty reply from Workers AI LoRA (${loraConfig.baseModel}:${loraConfig.loraId}); falling back to Gemini.`);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err || '');
      const prefix = isDeprecatedWorkersAiModelError(err) ? 'Workers AI base model deprecated/410' : 'WorkersAI Error';
      console.warn(`[OnboardingChat ${prefix} model=${loraConfig.baseModel} lora=${loraConfig.loraId}] ${errMsg}`);
    }
  }

  const apiKey = sanitizeWorkersAiValue(process.env.GEMINI_API_KEY);
  if (!apiKey) {
    res.status(500).json({
      error: 'The onboarding guide assistant needs GEMINI_API_KEY configured in Settings > Secrets.',
    });
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  let lastMapped = {
    status: 500,
    message: 'The guide assistant could not generate a reply right now. Please try again.',
    retryable: true,
  };

  for (let i = 0; i < MODEL_CANDIDATES.length; i += 1) {
    const model = MODEL_CANDIDATES[i];
    try {
      const chat = ai.chats.create({
        model,
        history: history.map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }],
        })),
        config:
          model === ONBOARDING_CHAT_MODEL
            ? { systemInstruction, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }, temperature: GUIDE_TEMPERATURE, maxOutputTokens: GUIDE_MAX_TOKENS }
            : { systemInstruction, temperature: GUIDE_TEMPERATURE, maxOutputTokens: GUIDE_MAX_TOKENS },
      });

      const response = await chat.sendMessage({ message: wrapStrictGuideUserMessage(message) });
      const reply = sanitizeGuideReply(extractReplyText(response));
      if (reply) {
        res.status(200).json({ reply, model, provider: 'gemini' });
        return;
      }
    } catch (err) {
      lastMapped = classifyGeminiError(err);
      console.error(`[OnboardingChat Error model=${model}]`, err instanceof Error ? err.message : err);
      if (!lastMapped.retryable) {
        res.status(lastMapped.status).json({ error: lastMapped.message });
        return;
      }
    }

    if (i < MODEL_CANDIDATES.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  res.status(lastMapped.status).json({ error: lastMapped.message });
}

/**
 * Boots the Express server with API routes and Vite (dev) or dist static files (prod).
 */
async function startServer(): Promise<void> {
  loadLocalEnvFiles();
  const port = resolveListenPort();
  const app = express();
  app.get('/api/health', (_req, res) => { res.status(200).json({ ok: true }); });
  app.get('/api/link-preview', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const preview = await fetchLinkPreviewMetadata(rawUrl);
    if (!preview) {
      res.status(400).json({ error: 'Valid public http(s) URL is required.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).json({ preview });
  });
  app.get('/api/link-preview/image', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const parsed = parseSafePublicUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({ error: 'Valid public image URL is required.' });
      return;
    }
    try {
      const upstream = await fetch(parsed.toString(), { headers: { Accept: 'image/*,*/*;q=0.8' } });
      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!upstream.ok || !ct.startsWith('image/')) {
        res.status(404).json({ error: 'Image unavailable.' });
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.status(200).send(buf);
    } catch {
      res.status(502).json({ error: 'Failed to fetch image.' });
    }
  });
  app.post('/api/chat', express.json({ limit: '2mb' }), handleGuideChatRequest);
  app.use(express.json({ limit: '64kb' }));
  app.use(
    createMcpConnectorRouter({
      publicUrl: process.env.MCP_PUBLIC_URL || '',
      firebaseApiKey: process.env.VITE_FIREBASE_API_KEY || '',
      firebaseAuthDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || '',
      firebaseProjectId: process.env.VITE_FIREBASE_PROJECT_ID || '',
      firebaseDatabaseId: process.env.VITE_FIREBASE_DATABASE_ID || '(default)',
    })
  );
  registerAuthOtpRoutes(app);
  app.post('/api/onboarding-chat', handleOnboardingChat);
  app.get('/api/public/instagram-avatar', async (req, res) => {
    const handle = extractInstagramHandle(String(req.query.handle || ''));
    if (!handle) {
      res.status(400).json({ error: 'Invalid Instagram handle.' });
      return;
    }
    try {
      let ogImg: string | undefined;
      for (const ua of ['facebookexternalhit/1.1', 'WhatsApp/2.23.20.0', 'Mozilla/5.0']) {
        const pageRes = await fetch(`https://www.instagram.com/${encodeURIComponent(handle)}/`, {
          headers: { 'User-Agent': ua },
          redirect: 'follow',
        });
        if (!pageRes.ok) continue;
        const html = await pageRes.text();
        ogImg = extractInstagramOgImageUrl(html);
        if (ogImg) break;
      }
      if (!ogImg) {
        res.status(404).end();
        return;
      }
      const imgRes = await fetch(ogImg, {
        headers: { 'User-Agent': 'facebookexternalhit/1.1' },
      });
      if (!imgRes.ok) {
        res.status(404).end();
        return;
      }
      const buf = Buffer.from(await imgRes.arrayBuffer());
      res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.status(200).send(buf);
    } catch {
      res.status(404).end();
    }
  });
  app.get('/api/public/portfolio/:username', async (req, res) => {
    try {
      const upstream = await fetch(`https://crestflow.space/api/public/portfolio/${encodeURIComponent(req.params.username)}`);
      const body = await upstream.text();
      res.status(upstream.status).type(upstream.headers.get('content-type') || 'application/json').send(body);
    } catch {
      res.status(500).json({ error: 'Failed to proxy public portfolio from upstream.' });
    }
  });
  const igPipeline = createIgAvatarPipeline();
  await igPipeline.start();
  app.use(igPipeline.router);
  app.get('/dev-console', (_req, res) => { res.status(200).type('html').send(renderDevConsoleHtml()); });
  app.use('/api', (_req, res) => { res.status(404).json({ error: 'API endpoint not found on local preview server.' }); });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) { next(); return; }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  attachLiveChatWebSocket(httpServer);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[CrestFlow Server] Listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[CrestFlow Server] Failed to start:', err);
  process.exit(1);
});
