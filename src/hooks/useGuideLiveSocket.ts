/**
 * Live Developer WebSocket helper and sessionStorage persistence for CrestFlow Guide.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_CHAT_TURNS } from '../shared/crestflowGuideRag';
import { resolveLiveChatWsUrl } from '../lib/onboardingChatApi';

export const GUIDE_STORAGE_KEY = 'crestflow_guide_messages_v2';
export const GUIDE_NUDGE_DISMISSED_KEY = 'crestflow_onboarding_guide_nudge_dismissed_v1';

export interface GuideUiMessage {
  id: string;
  role: 'user' | 'assistant' | 'developer' | 'system';
  content: string;
  imagePreview?: string;
  ticketCreated?: boolean;
  isError?: boolean;
}

export const GUIDE_WELCOME_MESSAGE: GuideUiMessage = {
  id: 'welcome-msg',
  role: 'assistant',
  content:
    'Hi! I am CrestFlow Guide. Ask me anything in English, Hindi, or Hinglish—or attach a screenshot if you hit an error. Need human help? Ask for a live developer or support ticket.',
};

/**
 * Loads saved non-error conversation history from sessionStorage.
 */
export function loadGuideMessages(): GuideUiMessage[] {
  if (typeof window === 'undefined') return [GUIDE_WELCOME_MESSAGE];
  try {
    const raw = window.sessionStorage.getItem(GUIDE_STORAGE_KEY);
    if (!raw) return [GUIDE_WELCOME_MESSAGE];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [GUIDE_WELCOME_MESSAGE];
    return parsed.slice(-MAX_CHAT_TURNS * 2);
  } catch {
    return [GUIDE_WELCOME_MESSAGE];
  }
}

/**
 * Manages the Live Developer WebSocket connection and dev_left recovery.
 */
export function useGuideLiveSocket(
  appendMessage: (msg: GuideUiMessage) => void
) {
  const [isLiveDevMode, setIsLiveDevMode] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const disconnectLiveSocket = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    setIsLiveDevMode(false);
  }, []);

  const connectLiveSocket = useCallback(
    (rawWsUrl: string) => {
      wsRef.current?.close();
      const ws = new WebSocket(resolveLiveChatWsUrl(rawWsUrl));
      wsRef.current = ws;

      ws.onopen = () => {
        setIsLiveDevMode(true);
        appendMessage({
          id: `sys-${Date.now()}`,
          role: 'system',
          content: 'Connected to a live CrestFlow developer. Your messages now go directly to them.',
        });
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as { type?: string; content?: string };
          if (data.type === 'dev_left') {
            setIsLiveDevMode(false);
            ws.close();
            appendMessage({
              id: `sys-${Date.now()}`,
              role: 'system',
              content: 'Developer ended live chat. Switched back to CrestFlow Guide AI.',
            });
            return;
          }
          if (data.content) {
            appendMessage({ id: `dev-${Date.now()}`, role: 'developer', content: data.content });
          }
        } catch {
          appendMessage({ id: `dev-${Date.now()}`, role: 'developer', content: String(event.data) });
        }
      };

      ws.onclose = () => {
        setIsLiveDevMode(false);
      };
    },
    [appendMessage]
  );

  const sendLiveMessage = useCallback(
    (payload: {
      sessionId: string;
      userEmail: string;
      activeTab: string;
      content: string;
      imageBase64: string | null;
    }): boolean => {
      if (!isLiveDevMode || wsRef.current?.readyState !== WebSocket.OPEN) return false;
      wsRef.current.send(JSON.stringify({ role: 'client', ...payload }));
      return true;
    },
    [isLiveDevMode]
  );

  return {
    isLiveDevMode,
    connectLiveSocket,
    disconnectLiveSocket,
    sendLiveMessage,
  };
}
