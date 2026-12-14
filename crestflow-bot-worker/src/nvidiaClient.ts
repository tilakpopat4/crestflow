/**
 * NVIDIA NIM chat completion client with vision support, Gmail OAuth support ticket tool,
 * Live Developer presence check, and Workers AI fallback strictly on NVIDIA 429/5xx.
 */

import {
  DEFAULT_NVIDIA_MODEL,
  FALLBACK_WORKERS_AI_VISION_MODEL,
  GUIDE_MAX_TOKENS,
  GUIDE_TEMPERATURE,
  GUIDE_TOP_P,
  NVIDIA_GUIDE_TOOLS,
  NVIDIA_VISION_FALLBACK_MODEL,
  hasReplyScriptMismatch,
  sanitizeGuideReply,
  wrapStrictGuideUserMessage,
  type GuideChatTurn,
} from '../../src/shared/crestflowGuideRag';
import type { BotWorkerEnv } from './types';

const NVIDIA_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';

interface OpenAiToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

interface OpenAiChatResponse {
  choices?: Array<{
    message?: {
      role?: string;
      content?: string | null;
      tool_calls?: OpenAiToolCall[];
    };
  }>;
}

export interface GuideCompletionResult {
  reply: string;
  model: string;
  provider: 'nvidia' | 'workers-ai-fallback';
  ticketCreated?: boolean;
  handoff?: boolean;
  wsUrl?: string;
}

import { sendGmailSupportTicket } from './gmailTicket';

export { sendGmailSupportTicket };

/**
 * Checks whether at least one developer WebSocket is connected to LiveSupportRoom.
 */
export async function checkLiveDeveloperStatus(env: BotWorkerEnv): Promise<boolean> {
  try {
    const id = env.LIVE_CHAT.idFromName('global-support');
    const stub = env.LIVE_CHAT.get(id);
    const res = await stub.fetch('https://live-chat.internal/status');
    if (!res.ok) return false;
    const data = (await res.json()) as { developerOnline?: boolean };
    return Boolean(data.developerOnline);
  } catch {
    return false;
  }
}

/**
 * Formats chat turns into OpenAI-compatible messages with strict last-turn wrapping and optional vision image_url.
 */
function buildOpenAiMessages(
  systemPrompt: string,
  messages: GuideChatTurn[],
  imageBase64: string | null
): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [{ role: 'system', content: systemPrompt }];
  messages.forEach((turn, idx) => {
    const isLastUser = idx === messages.length - 1 && turn.role === 'user';
    const userContent = isLastUser
      ? wrapStrictGuideUserMessage(turn.content || 'Please help inspect this screenshot from CrestFlow.')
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

/**
 * Calls Cloudflare Workers AI Llama 3.2 11B Vision ONLY as fallback when NVIDIA returns 429/5xx.
 */
async function runWorkersAiFallback(
  env: BotWorkerEnv,
  systemPrompt: string,
  messages: GuideChatTurn[],
  imageBase64: string | null
): Promise<GuideCompletionResult> {
  const lastUser = wrapStrictGuideUserMessage(messages[messages.length - 1]?.content || 'Help with CrestFlow');
  const input: Record<string, unknown> = {
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages.slice(0, -1).map((m) => ({ role: m.role, content: m.content })),
      imageBase64
        ? {
            role: 'user',
            content: [
              { type: 'text', text: lastUser },
              { type: 'image_url', image_url: { url: imageBase64 } },
            ],
          }
        : { role: 'user', content: lastUser },
    ],
    max_tokens: GUIDE_MAX_TOKENS,
  };

  const result = (await env.AI.run(FALLBACK_WORKERS_AI_VISION_MODEL, input)) as {
    response?: string;
    choices?: Array<{ message?: { content?: string } }>;
  };
  const reply =
    sanitizeGuideReply(
      (typeof result?.response === 'string' && result.response) ||
      result?.choices?.[0]?.message?.content ||
      ''
    ) || 'I could not generate a response right now. Please try again.';

  return {
    reply,
    model: FALLBACK_WORKERS_AI_VISION_MODEL,
    provider: 'workers-ai-fallback',
  };
}

/**
 * Runs NVIDIA NIM chat completion with tool execution and automatic 429/5xx Workers AI fallback.
 */
export async function runNvidiaGuideCompletion(params: {
  env: BotWorkerEnv;
  systemPrompt: string;
  messages: GuideChatTurn[];
  imageBase64: string | null;
  activeTab: string;
  userEmail: string;
  sessionId: string;
}): Promise<GuideCompletionResult> {
  const { env, systemPrompt, messages, imageBase64, activeTab, userEmail, sessionId } = params;
  const apiKey = (env.NVIDIA_API_KEY || '').trim();
  let model = (env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL).trim() || DEFAULT_NVIDIA_MODEL;

  if (!apiKey) {
    throw new Error('NVIDIA_API_KEY is not configured on the Worker.');
  }

  const openAiMessages = buildOpenAiMessages(systemPrompt, messages, imageBase64);

  const callNim = (targetModel: string, payloadMessages: Array<Record<string, unknown>>, withTools: boolean) =>
    fetch(NVIDIA_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: targetModel,
        messages: payloadMessages,
        ...(withTools ? { tools: NVIDIA_GUIDE_TOOLS, tool_choice: 'auto' } : {}),
        temperature: GUIDE_TEMPERATURE,
        top_p: GUIDE_TOP_P,
        max_tokens: GUIDE_MAX_TOKENS,
        chat_template_kwargs: { enable_thinking: false },
      }),
    });

  let firstRes = await callNim(model, openAiMessages, true);
  if (
    !firstRes.ok &&
    imageBase64 &&
    (firstRes.status === 400 || firstRes.status === 422) &&
    model !== NVIDIA_VISION_FALLBACK_MODEL
  ) {
    model = NVIDIA_VISION_FALLBACK_MODEL;
    firstRes = await callNim(model, openAiMessages, false);
  }

  if (firstRes.status === 429 || firstRes.status >= 500) {
    return runWorkersAiFallback(env, systemPrompt, messages, imageBase64);
  }

  if (!firstRes.ok) {
    const errText = await firstRes.text();
    throw new Error(`NVIDIA API error (${firstRes.status}): ${errText.slice(0, 200)}`);
  }

  const firstJson = (await firstRes.json()) as OpenAiChatResponse;
  const assistantMsg = firstJson.choices?.[0]?.message;
  const toolCalls = assistantMsg?.tool_calls || [];

  if (toolCalls.length === 0) {
    let reply = sanitizeGuideReply(assistantMsg?.content || '');
    const latestUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    if (reply && hasReplyScriptMismatch(latestUser, reply)) {
      const retryRes = await callNim(model, [openAiMessages[0], openAiMessages[openAiMessages.length - 1]], false);
      if (retryRes.ok) {
        const retryJson = (await retryRes.json()) as OpenAiChatResponse;
        const retryReply = sanitizeGuideReply(retryJson.choices?.[0]?.message?.content || '');
        if (retryReply) reply = retryReply;
      }
    }
    return {
      reply: reply || 'Could you rephrase your question about CrestFlow?',
      model,
      provider: 'nvidia',
    };
  }

  let ticketCreated = false;
  let handoff = false;
  let wsUrl: string | undefined;

  const toolMessages: Array<Record<string, unknown>> = [
    ...openAiMessages,
    {
      role: 'assistant',
      content: assistantMsg?.content || null,
      tool_calls: toolCalls,
    },
  ];

  for (const call of toolCalls) {
    let parsedArgs: Record<string, string> = {};
    try {
      parsedArgs = JSON.parse(call.function.arguments || '{}') as Record<string, string>;
    } catch {
      parsedArgs = {};
    }

    if (call.function.name === 'create_gmail_support_ticket') {
      const ticketRes = await sendGmailSupportTicket(env, {
        client_email: parsedArgs.client_email || userEmail,
        active_tab: parsedArgs.active_tab || activeTab,
        issue_summary: parsedArgs.issue_summary || messages[messages.length - 1]?.content || 'Support request',
      });
      if (ticketRes.ok) ticketCreated = true;
      toolMessages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(ticketRes),
      });
    } else if (call.function.name === 'check_live_dev_chat') {
      const online = await checkLiveDeveloperStatus(env);
      if (online) {
        handoff = true;
        wsUrl = `/ws/live-chat?role=client&sessionId=${encodeURIComponent(sessionId)}`;
      }
      toolMessages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify({ developerOnline: online, wsUrl: wsUrl || null }),
      });
    }
  }

  const followRes = await callNim(model, toolMessages, false);

  if (followRes.ok) {
    const followJson = (await followRes.json()) as OpenAiChatResponse;
    const followReply = sanitizeGuideReply(followJson.choices?.[0]?.message?.content || '');
    if (followReply) {
      return { reply: followReply, model, provider: 'nvidia', ticketCreated, handoff, wsUrl };
    }
  }

  const fallbackReply = handoff
    ? 'A CrestFlow developer is online right now. Connecting you to live chat...'
    : ticketCreated
      ? 'I have emailed your support ticket to the CrestFlow developer team.'
      : 'No live developer is online right now. Share your email if you want me to send a support ticket.';

  return { reply: fallbackReply, model, provider: 'nvidia', ticketCreated, handoff, wsUrl };
}
