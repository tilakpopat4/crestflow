/**
 * Shared Cloudflare Workers AI LoRA configuration, prompt formatting,
 * response extraction, and REST inference helpers for CrestFlow Guide.
 */

import type { OnboardingChatMessage } from './onboardingChatPrompt';

export const DEFAULT_WORKERS_AI_LORA_BASE_MODEL = '@cf/google/gemma-2b-it-lora';
export const DEFAULT_WORKERS_AI_MAX_TOKENS = 512;
const MIN_MAX_TOKENS = 64;
const MAX_MAX_TOKENS = 2048;
const WORKERS_AI_REST_TIMEOUT_MS = 20_000;

const LORA_ID_PATTERN = /^[a-zA-Z0-9._:/-]{1,128}$/;
const BASE_MODEL_PATTERN = /^@(?:cf|hf)\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/;
const ACCOUNT_ID_PATTERN = /^[a-fA-F0-9]{16,64}$/;

export interface WorkersAiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface WorkersAiLoraEnv {
  CLOUDFLARE_AI_LORA_ID?: string;
  CLOUDFLARE_AI_LORA_BASE_MODEL?: string;
  CLOUDFLARE_AI_LORA_RAW?: string;
  CLOUDFLARE_AI_LORA_MAX_TOKENS?: string;
}

export interface WorkersAiLoraConfig {
  loraId: string;
  baseModel: string;
  raw: boolean;
  maxTokens: number;
}

export interface WorkersAiLoraRunPayload {
  messages?: WorkersAiChatMessage[];
  prompt?: string;
  raw?: boolean;
  lora: string;
  max_tokens: number;
}

/**
 * Trims whitespace and accidental surrounding quotes from environment values.
 */
export function sanitizeWorkersAiValue(raw: string | undefined): string {
  return (raw || '').trim().replace(/^["']+|["']+$/g, '').trim();
}

/**
 * Resolves and validates Workers AI LoRA configuration from server/Worker environment variables.
 * Returns null when CLOUDFLARE_AI_LORA_ID is unset or when identifiers fail validation.
 */
export function resolveWorkersAiLoraConfig(env: WorkersAiLoraEnv): WorkersAiLoraConfig | null {
  const loraId = sanitizeWorkersAiValue(env.CLOUDFLARE_AI_LORA_ID);
  if (!loraId || !LORA_ID_PATTERN.test(loraId)) {
    return null;
  }

  const rawBaseModel = sanitizeWorkersAiValue(env.CLOUDFLARE_AI_LORA_BASE_MODEL);
  const baseModel = rawBaseModel || DEFAULT_WORKERS_AI_LORA_BASE_MODEL;
  if (!BASE_MODEL_PATTERN.test(baseModel)) {
    return null;
  }

  const rawFlag = sanitizeWorkersAiValue(env.CLOUDFLARE_AI_LORA_RAW).toLowerCase();
  const raw = rawFlag === 'true' || rawFlag === '1';

  const parsedTokens = Number(sanitizeWorkersAiValue(env.CLOUDFLARE_AI_LORA_MAX_TOKENS));
  const maxTokens = Number.isFinite(parsedTokens)
    ? Math.min(MAX_MAX_TOKENS, Math.max(MIN_MAX_TOKENS, Math.round(parsedTokens)))
    : DEFAULT_WORKERS_AI_MAX_TOKENS;

  return { loraId, baseModel, raw, maxTokens };
}

/**
 * Returns true when the configured Workers AI base model belongs to the Gemma family,
 * whose standard Jinja chat template expects alternating user/assistant turns without a system role.
 */
export function isGemmaBaseModel(baseModel: string): boolean {
  return baseModel.toLowerCase().includes('gemma');
}

/**
 * Converts CrestFlow's system instruction, sanitized multi-turn history, and latest prompt
 * into Cloudflare Workers AI chat messages. For Gemma models, merges the system instruction
 * into the first user turn and guarantees alternating user/assistant turns.
 */
export function buildWorkersAiMessages(
  systemInstruction: string,
  history: OnboardingChatMessage[],
  message: string,
  baseModel: string = DEFAULT_WORKERS_AI_LORA_BASE_MODEL
): WorkersAiChatMessage[] {
  if (isGemmaBaseModel(baseModel)) {
    const messages: WorkersAiChatMessage[] = [];
    const appendTurn = (role: 'user' | 'assistant', text: string) => {
      const prev = messages[messages.length - 1];
      if (prev && prev.role === role) {
        prev.content = `${prev.content}\n\n${text}`;
      } else {
        messages.push({ role, content: text });
      }
    };

    for (const turn of history) {
      appendTurn(turn.role === 'model' ? 'assistant' : 'user', turn.text);
    }
    appendTurn('user', message);

    if (messages.length > 0 && messages[0].role === 'user') {
      messages[0] = {
        role: 'user',
        content: `${systemInstruction}\n\n${messages[0].content}`,
      };
    }
    return messages;
  }

  const messages: WorkersAiChatMessage[] = [
    { role: 'system', content: systemInstruction },
  ];

  for (const turn of history) {
    messages.push({
      role: turn.role === 'model' ? 'assistant' : 'user',
      content: turn.text,
    });
  }

  messages.push({ role: 'user', content: message });
  return messages;
}

/**
 * Formats a raw Gemma instruct multi-turn prompt using <start_of_turn>/<end_of_turn> tags
 * when CLOUDFLARE_AI_LORA_RAW=true is enabled for custom tokenizer templates.
 */
export function formatGemmaRawPrompt(
  systemInstruction: string,
  history: OnboardingChatMessage[],
  message: string
): string {
  const turns: Array<{ role: 'user' | 'model'; text: string }> = [
    ...history.map((turn) => ({ role: turn.role, text: turn.text })),
    { role: 'user', text: message },
  ];

  const blocks = turns.map((turn, idx) => {
    const content = idx === 0 ? `${systemInstruction}\n\n${turn.text}` : turn.text;
    return `<start_of_turn>${turn.role}\n${content}<end_of_turn>`;
  });

  return `${blocks.join('\n')}\n<start_of_turn>model\n`;
}

/**
 * Builds the exact Workers AI LoRA inference payload for env.AI.run or the Cloudflare REST API.
 */
export function buildWorkersAiLoraPayload(
  config: WorkersAiLoraConfig,
  systemInstruction: string,
  history: OnboardingChatMessage[],
  message: string
): WorkersAiLoraRunPayload {
  if (config.raw) {
    return {
      prompt: formatGemmaRawPrompt(systemInstruction, history, message),
      raw: true,
      lora: config.loraId,
      max_tokens: config.maxTokens,
    };
  }

  return {
    messages: buildWorkersAiMessages(systemInstruction, history, message, config.baseModel),
    lora: config.loraId,
    max_tokens: config.maxTokens,
  };
}

/**
 * Extracts and cleans the generated assistant reply from a Workers AI binding or REST response.
 */
export function extractWorkersAiReply(rawResponse: unknown): string {
  if (!rawResponse) return '';

  let text = '';
  if (typeof rawResponse === 'string') {
    text = rawResponse;
  } else if (typeof rawResponse === 'object') {
    const obj = rawResponse as Record<string, unknown>;
    if (typeof obj.response === 'string') {
      text = obj.response;
    } else if (obj.result && typeof obj.result === 'object') {
      const nested = obj.result as Record<string, unknown>;
      if (typeof nested.response === 'string') {
        text = nested.response;
      } else if (Array.isArray(nested.choices)) {
        const content = (nested.choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content;
        if (typeof content === 'string') text = content;
      }
    } else if (Array.isArray(obj.choices)) {
      const content = (obj.choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content;
      if (typeof content === 'string') text = content;
    }
  }

  return text
    .replace(/(?:<end_of_turn>|<eos>)\s*$/g, '')
    .trim();
}

/**
 * Detects Cloudflare Workers AI retired/deprecated model errors (HTTP 410 / code 5028).
 */
export function isDeprecatedWorkersAiModelError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  return lower.includes('410') || lower.includes('5028') || lower.includes('deprecated') || lower.includes('retired');
}

/**
 * Constructs a validated Cloudflare Workers AI REST endpoint URL targeting only api.cloudflare.com.
 */
export function buildCloudflareAiRestUrl(accountId: string, baseModel: string): string | null {
  const cleanAccount = sanitizeWorkersAiValue(accountId);
  const cleanModel = sanitizeWorkersAiValue(baseModel);
  if (!ACCOUNT_ID_PATTERN.test(cleanAccount) || !BASE_MODEL_PATTERN.test(cleanModel)) {
    return null;
  }
  return `https://api.cloudflare.com/client/v4/accounts/${cleanAccount}/ai/run/${cleanModel}`;
}

/**
 * Executes a Workers AI LoRA inference call via Cloudflare's HTTPS REST API (used in local Express preview).
 */
export async function invokeWorkersAiLoraRest(params: {
  accountId: string;
  apiToken: string;
  config: WorkersAiLoraConfig;
  payload: WorkersAiLoraRunPayload;
  fetchImpl?: typeof fetch;
}): Promise<string> {
  const url = buildCloudflareAiRestUrl(params.accountId, params.config.baseModel);
  const token = sanitizeWorkersAiValue(params.apiToken);
  if (!url || !token) {
    throw new Error('Cloudflare Workers AI REST credentials are incomplete or invalid.');
  }

  const doFetch = params.fetchImpl ?? fetch;
  const response = await doFetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params.payload),
    signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(WORKERS_AI_REST_TIMEOUT_MS)
      : undefined,
  });

  const bodyText = await response.text();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const cfErrors =
      parsed && typeof parsed === 'object' && Array.isArray((parsed as { errors?: unknown[] }).errors)
        ? (parsed as { errors: Array<{ code?: number; message?: string }> }).errors
            .map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim())
            .join('; ')
        : bodyText.slice(0, 200);
    throw new Error(`Workers AI REST error (${response.status}): ${cfErrors || response.statusText}`);
  }

  return extractWorkersAiReply(parsed);
}
