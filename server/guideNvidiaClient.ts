/**
 * NVIDIA NIM chat completion client for the local Express server with vision,
 * Gmail support ticket tool, and live developer handoff tool support.
 */

import {
  NVIDIA_GUIDE_TOOLS,
  NVIDIA_VISION_FALLBACK_MODEL,
  type GuideChatTurn,
} from '../src/shared/crestflowGuideRag.ts';
import { isLocalDeveloperOnline } from './liveChatHub.ts';
import { sendLocalGmailTicket } from './guideGmailTicket.ts';

const NVIDIA_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';

export interface LocalGuideCompletionResult {
  reply: string;
  model: string;
  provider: string;
  ticketCreated?: boolean;
  handoff?: boolean;
  wsUrl?: string;
}

/**
 * Invokes NVIDIA NIM chat completions with multimodal vision and function calling tools.
 */
export async function callLocalNvidiaApi(params: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: GuideChatTurn[];
  imageBase64: string | null;
  activeTab: string;
  userEmail: string;
  sessionId: string;
}): Promise<LocalGuideCompletionResult> {
  const { apiKey, model, systemPrompt, messages, imageBase64, activeTab, userEmail, sessionId } = params;
  let activeModel = model;

  const openAiMessages: Array<Record<string, unknown>> = [{ role: 'system', content: systemPrompt }];
  messages.forEach((turn, idx) => {
    const isLastUser = idx === messages.length - 1 && turn.role === 'user';
    if (isLastUser && imageBase64) {
      openAiMessages.push({
        role: 'user',
        content: [
          { type: 'text', text: turn.content || 'Please help inspect this screenshot from CrestFlow.' },
          { type: 'image_url', image_url: { url: imageBase64 } },
        ],
      });
    } else {
      openAiMessages.push({ role: turn.role, content: turn.content });
    }
  });

  const postCompletion = async (targetModel: string, payloadMessages: Array<Record<string, unknown>>, withTools: boolean) =>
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
        temperature: 0.2,
        top_p: 0.95,
        max_tokens: 700,
        chat_template_kwargs: { enable_thinking: false },
      }),
    });

  let firstRes = await postCompletion(activeModel, openAiMessages, true);
  if (!firstRes.ok && imageBase64 && (firstRes.status === 400 || firstRes.status === 422) && activeModel !== NVIDIA_VISION_FALLBACK_MODEL) {
    activeModel = NVIDIA_VISION_FALLBACK_MODEL;
    firstRes = await postCompletion(activeModel, openAiMessages, false);
  }

  if (!firstRes.ok) {
    const errText = await firstRes.text();
    throw new Error(`NVIDIA API ${firstRes.status}: ${errText.slice(0, 220)}`);
  }

  const firstData = (await firstRes.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
      };
    }>;
  };
  const msg = firstData.choices?.[0]?.message;
  const toolCalls = msg?.tool_calls || [];

  if (toolCalls.length === 0) {
    return {
      reply: (msg?.content || '').trim() || 'Could you share a bit more detail about what you need in CrestFlow?',
      model: activeModel,
      provider: 'nvidia',
    };
  }

  let ticketCreated = false;
  let handoff = false;
  let wsUrl: string | undefined;

  const nextMessages: Array<Record<string, unknown>> = [
    ...openAiMessages,
    { role: 'assistant', content: msg?.content || null, tool_calls: toolCalls },
  ];

  for (const call of toolCalls) {
    let args: Record<string, string> = {};
    try {
      args = JSON.parse(call.function.arguments || '{}') as Record<string, string>;
    } catch {
      args = {};
    }

    if (call.function.name === 'create_gmail_support_ticket') {
      const result = await sendLocalGmailTicket({
        client_email: args.client_email || userEmail,
        active_tab: args.active_tab || activeTab,
        issue_summary: args.issue_summary || messages[messages.length - 1]?.content || 'Support request',
      });
      if (result.ok) ticketCreated = true;
      nextMessages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
    } else if (call.function.name === 'check_live_dev_chat') {
      const online = isLocalDeveloperOnline();
      if (online) {
        handoff = true;
        wsUrl = `/ws/live-chat?role=client&sessionId=${encodeURIComponent(sessionId)}`;
      }
      nextMessages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify({ developerOnline: online, wsUrl: wsUrl || null }),
      });
    }
  }

  const followRes = await postCompletion(activeModel, nextMessages, false);

  if (followRes.ok) {
    const followData = (await followRes.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const reply = (followData.choices?.[0]?.message?.content || '').trim();
    if (reply) {
      return { reply, model: activeModel, provider: 'nvidia', ticketCreated, handoff, wsUrl };
    }
  }

  return {
    reply: handoff
      ? 'A CrestFlow developer is online now. Connecting you to live chat...'
      : ticketCreated
        ? 'Support ticket emailed to the CrestFlow developer.'
        : 'No developer is online right now. Please share your email to submit a support ticket.',
    model: activeModel,
    provider: 'nvidia',
    ticketCreated,
    handoff,
    wsUrl,
  };
}
