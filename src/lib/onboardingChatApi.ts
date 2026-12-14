/**
 * Client-side API and image compression helpers for the CrestFlow Guide corner widget.
 * Supports both VITE_CHATBOT_WORKER_URL (Cloudflare Free Worker) and same-origin /api/chat.
 */

import type { OnboardingChatContext, OnboardingChatMessage } from '../shared/onboardingChatPrompt';
import type { GuideChatTurn } from '../shared/crestflowGuideRag';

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

export interface GuideChatRequest {
  messages: GuideChatTurn[];
  activeTab: string;
  imageBase64?: string | null;
  userEmail?: string;
  sessionId: string;
  signal?: AbortSignal;
}

export interface GuideChatResponse {
  reply: string;
  model?: string;
  provider?: string;
  ticketCreated?: boolean;
  handoff?: boolean;
  wsUrl?: string;
}

/**
 * Resolves the configured Cloudflare Worker base URL without any trailing slash.
 */
export function resolveChatbotWorkerUrl(): string {
  const raw = (import.meta.env.VITE_CHATBOT_WORKER_URL || '').trim();
  return raw.replace(/\/$/, '');
}

/**
 * Converts a relative or absolute WebSocket URL into a valid ws:// or wss:// endpoint.
 */
export function resolveLiveChatWsUrl(rawWsUrl: string): string {
  if (rawWsUrl.startsWith('ws://') || rawWsUrl.startsWith('wss://')) {
    return rawWsUrl;
  }
  const workerBase = resolveChatbotWorkerUrl();
  if (workerBase) {
    return `${workerBase.replace(/^http/, 'ws')}${rawWsUrl}`;
  }
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}${rawWsUrl}`;
  }
  return rawWsUrl;
}

/**
 * Shrinks screenshots to <= 1024px JPEG (~120KB) so Cloudflare Free Worker and NVIDIA NIM stay fast.
 */
export async function compressImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(event.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Sends a Layer 2 RAG + NVIDIA multimodal chat request to `${WORKER_URL}/api/chat`.
 */
export async function sendGuideChatMessage(payload: GuideChatRequest): Promise<GuideChatResponse> {
  const endpoint = `${resolveChatbotWorkerUrl()}/api/chat`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      messages: payload.messages,
      activeTab: payload.activeTab,
      imageBase64: payload.imageBase64 || null,
      userEmail: payload.userEmail || '',
      sessionId: payload.sessionId,
    }),
    signal: payload.signal,
  });

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const isJsonResponse = contentType.includes('application/json');

  let data: Partial<GuideChatResponse> & { error?: string } = {};
  if (isJsonResponse) {
    try {
      data = (await response.json()) as Partial<GuideChatResponse> & { error?: string };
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
  if (!reply && !data.handoff) {
    throw new Error(data.error || 'The guide assistant could not generate a reply right now. Please try again.');
  }

  return {
    reply: reply || 'Connecting you to a live CrestFlow developer...',
    model: data.model,
    provider: data.provider,
    ticketCreated: Boolean(data.ticketCreated),
    handoff: Boolean(data.handoff),
    wsUrl: typeof data.wsUrl === 'string' ? data.wsUrl : undefined,
  };
}

/**
 * Legacy helper preserved for backward compatibility with /api/onboarding-chat tests.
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
      data = (await response.json()) as typeof data;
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
