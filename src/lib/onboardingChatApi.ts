/**
 * Client-side API helper for the CrestFlow new-user onboarding Gemini chatbot.
 * Calls the server-side /api/onboarding-chat proxy without exposing any API keys in the browser.
 */

import type { OnboardingChatContext, OnboardingChatMessage } from '../shared/onboardingChatPrompt';

export interface OnboardingChatRequest {
  message: string;
  history: OnboardingChatMessage[];
  context?: OnboardingChatContext;
  signal?: AbortSignal;
}

export interface OnboardingChatResponse {
  reply: string;
  model?: string;
  provider?: 'cloudflare-workers-ai' | 'gemini';
}

/**
 * Sends a multi-turn message to the server-side onboarding guide endpoint.
 */
export async function sendOnboardingChatMessage(
  payload: OnboardingChatRequest
): Promise<OnboardingChatResponse> {
  const response = await fetch('/api/onboarding-chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      message: payload.message,
      history: payload.history,
      context: payload.context,
    }),
    signal: payload.signal,
  });

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const isJsonResponse = contentType.includes('application/json');

  let data: { reply?: string; model?: string; provider?: 'cloudflare-workers-ai' | 'gemini'; error?: string } = {};
  if (isJsonResponse) {
    try {
      data = (await response.json()) as {
        reply?: string;
        model?: string;
        provider?: 'cloudflare-workers-ai' | 'gemini';
        error?: string;
      };
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    throw new Error(data.error || `Guide request failed (${response.status}). Please try again.`);
  }

  if (!isJsonResponse) {
    throw new Error(
      'The guide API endpoint is not responding with JSON yet. Please refresh the page or check that the server is running.'
    );
  }

  const reply = typeof data.reply === 'string' ? data.reply.trim() : '';
  if (!reply) {
    throw new Error(data.error || 'The guide assistant could not generate a reply right now. Please try again.');
  }

  return { reply, model: data.model, provider: data.provider };
}
