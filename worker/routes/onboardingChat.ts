/**
 * Cloudflare Worker route handler for the CrestFlow new-user onboarding chatbot.
 * Runs the configured Cloudflare Workers AI Gemma 2B LoRA adapter first, with
 * automatic fallback to server-side Gemini (@google/genai).
 */

import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai';
import { Env } from '../types';
import { jsonResponse } from './subscription';
import { checkRateLimit } from './notifications';
import {
  ONBOARDING_CHAT_MODEL,
  ONBOARDING_CHAT_FALLBACK_MODEL,
  buildOnboardingSystemInstruction,
  type OnboardingChatContext,
} from '../../src/shared/onboardingChatPrompt';
import {
  buildWorkersAiLoraPayload,
  extractWorkersAiReply,
  isDeprecatedWorkersAiModelError,
  resolveWorkersAiLoraConfig,
} from '../../src/shared/workersAiLora';
import {
  GUIDE_MAX_TOKENS,
  GUIDE_TEMPERATURE,
  evaluateCrestFlowDomainGate,
  isAllowedChatOrigin,
  sanitizeGuideReply,
  validateAndTrimOnboardingPayload,
  wrapStrictGuideUserMessage,
} from '../../src/shared/crestflowGuideGuard';

interface OnboardingChatBody {
  message?: unknown;
  history?: unknown;
  context?: OnboardingChatContext;
}

const MODEL_CANDIDATES = [ONBOARDING_CHAT_MODEL, ONBOARDING_CHAT_FALLBACK_MODEL] as const;

/**
 * Extracts visible text output from a GenerateContentResponse safely.
 */
function extractReplyText(response: GenerateContentResponse): string {
  const direct = typeof response.text === 'string' ? response.text.trim() : '';
  if (direct) return direct;

  const parts = response.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((part) => {
      if (!part || typeof part.text !== 'string') return '';
      if ((part as { thought?: boolean }).thought) return '';
      return part.text;
    })
    .join('')
    .trim();
}

/**
 * Maps Gemini upstream errors to clear HTTP status codes and user-facing copy.
 */
function classifyError(err: unknown): { status: number; message: string; retryable: boolean } {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();

  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      message: 'The guide assistant is busy right now. Please wait a moment and try again.',
      retryable: true,
    };
  }
  if (lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded') || lower.includes('503')) {
    return {
      status: 503,
      message: 'The guide assistant is temporarily experiencing high demand. Please try again in a moment.',
      retryable: true,
    };
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('api_key_invalid') || lower.includes('api key') || lower.includes('permission_denied')) {
    return {
      status: 502,
      message: 'The server Gemini API key was rejected. Please verify server configuration.',
      retryable: false,
    };
  }
  return {
    status: 502,
    message: 'Unable to reach the CrestFlow guide assistant right now. Please try again.',
    retryable: true,
  };
}

/**
 * Handles POST /api/onboarding-chat in Cloudflare Worker deployments.
 */
export async function handleOnboardingChat(request: Request, env: Env): Promise<Response> {
  if (!isAllowedChatOrigin(request.headers.get('Origin'), env.BASE_URL, request.url)) {
    return jsonResponse({ error: 'Origin not allowed for CrestFlow Guide.' }, 403, request, env);
  }

  const clientIp = (request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'unknown')
    .split(',')[0]
    .trim();
  const rate = await checkRateLimit(`onboarding_chat_${clientIp}`, 25, 60_000, env);
  if (rate === 'limited') {
    return jsonResponse({ error: 'Too many guide requests. Please wait a minute and try again.' }, 429, request, env);
  }
  if (rate === 'unavailable') {
    return jsonResponse({ error: 'Guide service rate limiter unavailable.' }, 503, request, env);
  }

  let body: OnboardingChatBody;
  try {
    body = (await request.json()) as OnboardingChatBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request payload.' }, 400, request, env);
  }

  const validated = validateAndTrimOnboardingPayload(body?.message, body?.history);
  if (!validated.ok) {
    if (validated.reason === 'too_long' && validated.refusal) {
      return jsonResponse({ reply: validated.refusal, provider: 'domain-guard', model: 'gate-b' }, 200, request, env);
    }
    return jsonResponse({ error: 'Please enter a question before sending.' }, 400, request, env);
  }
  const { message, history } = validated;

  const gate = evaluateCrestFlowDomainGate({ latestUserText: message, hasImage: false, priorTurnCount: history.length });
  if (!gate.allowed) {
    return jsonResponse({ reply: gate.refusal, provider: 'domain-guard', model: gate.reason }, 200, request, env);
  }
  const systemInstruction = buildOnboardingSystemInstruction(body?.context);

  const loraConfig = resolveWorkersAiLoraConfig(env);
  let loraAttempted = false;
  if (env.AI && loraConfig) {
    loraAttempted = true;
    try {
      const payload = buildWorkersAiLoraPayload(loraConfig, systemInstruction, history, message);
      const aiResult = await env.AI.run(
        loraConfig.baseModel,
        payload as unknown as Record<string, unknown>
      );
      const loraReply = extractWorkersAiReply(aiResult);
      if (loraReply) {
        return jsonResponse(
          {
            reply: loraReply,
            model: `${loraConfig.baseModel}:${loraConfig.loraId}`,
            provider: 'cloudflare-workers-ai',
          },
          200,
          request,
          env
        );
      }
      console.warn(
        `[Worker OnboardingChat] Empty reply from Workers AI LoRA (${loraConfig.baseModel}:${loraConfig.loraId}); falling back to Gemini.`
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err || '');
      if (isDeprecatedWorkersAiModelError(err)) {
        console.warn(
          `[Worker OnboardingChat] Workers AI base model ${loraConfig.baseModel} returned deprecated/410 (${errMsg}); falling back to Gemini.`
        );
      } else {
        console.error(
          `[Worker OnboardingChat WorkersAI Error model=${loraConfig.baseModel} lora=${loraConfig.loraId}]`,
          errMsg
        );
      }
    }
  }

  const apiKey = (env.GEMINI_API_KEY || '').trim().replace(/^["']+|["']+$/g, '').trim();
  if (!apiKey) {
    const missingCopy = loraAttempted
      ? 'Workers AI LoRA could not generate a reply and Gemini fallback is not configured (missing GEMINI_API_KEY).'
      : 'The onboarding guide assistant is not configured yet (missing GEMINI_API_KEY).';
    return jsonResponse({ error: missingCopy }, 503, request, env);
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
    status: 502,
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
        return jsonResponse({ reply, model, provider: 'gemini' }, 200, request, env);
      }
    } catch (err) {
      lastMapped = classifyError(err);
      console.error(`[Worker OnboardingChat Error model=${model}]`, err instanceof Error ? err.message : err);
      if (!lastMapped.retryable) {
        return jsonResponse({ error: lastMapped.message }, lastMapped.status, request, env);
      }
    }

    if (i < MODEL_CANDIDATES.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  return jsonResponse({ error: lastMapped.message }, lastMapped.status, request, env);
}
