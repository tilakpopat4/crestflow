/**
 * Stateful hook managing multi-turn conversation history, sessionStorage persistence,
 * request cancellation, retry handling, and first-visit nudge state for the CrestFlow Guide.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MAX_CHAT_HISTORY_TURNS,
  MAX_CHAT_MESSAGE_CHARS,
  getStarterPrompts,
  sanitizeOnboardingHistory,
  type OnboardingChatMessage,
} from '../shared/onboardingChatPrompt';
import { sendOnboardingChatMessage } from '../lib/onboardingChatApi';

const STORAGE_KEY = 'crestflow_onboarding_guide_chat_v1';
const NUDGE_DISMISSED_KEY = 'crestflow_onboarding_guide_nudge_dismissed_v1';

export interface UseOnboardingChatOptions {
  currentRoute: string;
  isAuthenticated: boolean;
  isTrialOrNew: boolean;
}

/**
 * Loads saved conversation turns from sessionStorage safely.
 */
function loadSavedMessages(): OnboardingChatMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return sanitizeOnboardingHistory(JSON.parse(raw));
  } catch {
    return [];
  }
}

/**
 * Encapsulates multi-turn onboarding chatbot state and server-side Gemini calls.
 */
export function useOnboardingChat({
  currentRoute,
  isAuthenticated,
  isTrialOrNew,
}: UseOnboardingChatOptions) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<OnboardingChatMessage[]>(loadSavedMessages);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [showNudge, setShowNudge] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(NUDGE_DISMISSED_KEY) !== 'true';
    } catch {
      return true;
    }
  });

  const abortRef = useRef<AbortController | null>(null);

  const starterPrompts = useMemo(
    () => getStarterPrompts(currentRoute, isAuthenticated),
    [currentRoute, isAuthenticated]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_CHAT_HISTORY_TURNS)));
    } catch {
      // Ignore storage quota errors in restricted browsing modes.
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const dismissNudge = useCallback(() => {
    setShowNudge(false);
    try {
      window.sessionStorage.setItem(NUDGE_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const submitPrompt = useCallback(
    async (rawPrompt: string, baseHistory?: OnboardingChatMessage[]) => {
      const prompt = rawPrompt.trim().slice(0, MAX_CHAT_MESSAGE_CHARS);
      if (!prompt || isLoading) return;

      const historySnapshot = baseHistory ?? messages;
      const nextMessages: OnboardingChatMessage[] = [
        ...historySnapshot,
        { role: 'user' as const, text: prompt },
      ].slice(-MAX_CHAT_HISTORY_TURNS);

      setMessages(nextMessages);
      setInputValue('');
      setErrorMessage(null);
      setLastFailedPrompt(null);
      setIsLoading(true);
      dismissNudge();

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await sendOnboardingChatMessage({
          message: prompt,
          history: historySnapshot,
          context: {
            route: currentRoute,
            isAuthenticated,
            isTrialOrNew,
          },
          signal: controller.signal,
        });

        setMessages((prev) =>
          [...prev, { role: 'model' as const, text: result.reply }].slice(-MAX_CHAT_HISTORY_TURNS)
        );
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setErrorMessage(err instanceof Error ? err.message : 'Unable to send your question right now.');
        setLastFailedPrompt(prompt);
      } finally {
        setIsLoading(false);
      }
    },
    [currentRoute, dismissNudge, isAuthenticated, isLoading, isTrialOrNew, messages]
  );

  const handleRetry = useCallback(() => {
    if (!lastFailedPrompt || isLoading) return;
    const historyWithoutLastUser =
      messages.length > 0 && messages[messages.length - 1].role === 'user'
        ? messages.slice(0, -1)
        : messages;
    void submitPrompt(lastFailedPrompt, historyWithoutLastUser);
  }, [isLoading, lastFailedPrompt, messages, submitPrompt]);

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    setIsLoading(false);
    setMessages([]);
    setErrorMessage(null);
    setLastFailedPrompt(null);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const shouldDisplayNudge =
    !isOpen && showNudge && (!isAuthenticated || isTrialOrNew) && messages.length === 0;

  return {
    isOpen,
    setIsOpen,
    messages,
    inputValue,
    setInputValue,
    isLoading,
    errorMessage,
    starterPrompts,
    shouldDisplayNudge,
    dismissNudge,
    submitPrompt,
    handleRetry,
    handleReset,
  };
}
