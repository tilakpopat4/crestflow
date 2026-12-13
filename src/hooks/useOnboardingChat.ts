/**
 * Stateful hook managing CrestFlow Guide conversation turns, Layer 3 screen detection,
 * client-side screenshot attachment, Gmail ticket badges, and Live Developer WebSocket handoff.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getStarterPrompts } from '../shared/onboardingChatPrompt';
import {
  MAX_CHAT_CHARS,
  MAX_CHAT_TURNS,
  resolveCrestFlowTabLabel,
  type GuideChatTurn,
} from '../shared/crestflowGuideRag';
import { compressImageToBase64, sendGuideChatMessage } from '../lib/onboardingChatApi';
import {
  GUIDE_NUDGE_DISMISSED_KEY,
  GUIDE_STORAGE_KEY,
  GUIDE_WELCOME_MESSAGE,
  loadGuideMessages,
  useGuideLiveSocket,
  type GuideUiMessage,
} from './useGuideLiveSocket';

export type { GuideUiMessage };

export interface UseOnboardingChatOptions {
  currentRoute: string;
  activeTab?: string;
  userEmail?: string;
  isAuthenticated: boolean;
  isTrialOrNew: boolean;
}

/**
 * Encapsulates multi-turn RAG chat, multimodal screenshot compression, and live developer WebSocket mode.
 */
export function useOnboardingChat({
  currentRoute,
  activeTab,
  userEmail = '',
  isAuthenticated,
  isTrialOrNew,
}: UseOnboardingChatOptions) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<GuideUiMessage[]>(loadGuideMessages);
  const [inputValue, setInputValue] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [lastFailedPayload, setLastFailedPayload] = useState<{
    text: string;
    img: string | null;
  } | null>(null);
  const [showNudge, setShowNudge] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(GUIDE_NUDGE_DISMISSED_KEY) !== 'true';
    } catch {
      return true;
    }
  });

  const sessionIdRef = useRef<string>(
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `cf-${Date.now()}`
  );
  const abortRef = useRef<AbortController | null>(null);

  const appendMessage = useCallback((msg: GuideUiMessage) => {
    setMessages((prev) => [...prev, msg]);
  }, []);

  const { isLiveDevMode, connectLiveSocket, disconnectLiveSocket, sendLiveMessage } =
    useGuideLiveSocket(appendMessage);

  const currentScreen = useMemo(() => {
    if (activeTab) return resolveCrestFlowTabLabel(activeTab);
    if (currentRoute) return resolveCrestFlowTabLabel(currentRoute);
    if (typeof window !== 'undefined') return resolveCrestFlowTabLabel(window.location.pathname);
    return 'Dashboard';
  }, [activeTab, currentRoute]);

  const starterPrompts = useMemo(
    () => getStarterPrompts(currentRoute, isAuthenticated),
    [currentRoute, isAuthenticated]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const persistable = messages
        .filter((m) => !m.isError)
        .slice(-MAX_CHAT_TURNS * 2)
        .map(({ imagePreview: _omit, ...rest }) => rest);
      window.sessionStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify(persistable));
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
      window.sessionStorage.setItem(GUIDE_NUDGE_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const submitPrompt = useCallback(
    async (overrideText?: string, overrideImg?: string | null) => {
      const textToSend = (overrideText ?? inputValue).trim().slice(0, MAX_CHAT_CHARS);
      const imgToSend = overrideImg !== undefined ? overrideImg : imageBase64;
      if ((!textToSend && !imgToSend) || isLoading) return;

      const userMsg: GuideUiMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: textToSend || '(Attached screenshot)',
        imagePreview: imgToSend || undefined,
      };

      const cleanedHistory = messages.filter((m) => !m.isError);
      setMessages([...cleanedHistory, userMsg]);
      if (overrideText === undefined) {
        setInputValue('');
        setImageBase64(null);
      }
      setAttachmentError(null);
      setLastFailedPayload(null);
      dismissNudge();

      const sentViaWs = sendLiveMessage({
        sessionId: sessionIdRef.current,
        userEmail,
        activeTab: currentScreen,
        content: textToSend,
        imageBase64: imgToSend,
      });
      if (sentViaWs) return;

      setIsLoading(true);
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const historyForApi: GuideChatTurn[] = [
          ...cleanedHistory.filter((m) => m.id !== 'welcome-msg' && m.role !== 'system'),
          userMsg,
        ]
          .slice(-MAX_CHAT_TURNS)
          .map((m) => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: m.content,
          }));

        const data = await sendGuideChatMessage({
          messages: historyForApi,
          activeTab: currentScreen,
          imageBase64: imgToSend,
          userEmail,
          sessionId: sessionIdRef.current,
          signal: controller.signal,
        });

        appendMessage({
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          ticketCreated: Boolean(data.ticketCreated),
        });

        if (data.handoff && data.wsUrl) {
          connectLiveSocket(data.wsUrl);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setLastFailedPayload({ text: textToSend, img: imgToSend });
        appendMessage({
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'Could not reach CrestFlow Guide right now. Click Retry to resend.',
          isError: true,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [
      appendMessage,
      connectLiveSocket,
      currentScreen,
      dismissNudge,
      imageBase64,
      inputValue,
      isLoading,
      messages,
      sendLiveMessage,
      userEmail,
    ]
  );

  const handleAttachFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setAttachmentError(null);
    try {
      const compressed = await compressImageToBase64(file);
      setImageBase64(compressed);
    } catch {
      setAttachmentError('Could not attach image. Please select a valid PNG, JPG, or WebP screenshot.');
    }
  }, []);

  const handleRetry = useCallback(() => {
    if (!lastFailedPayload || isLoading) return;
    void submitPrompt(lastFailedPayload.text, lastFailedPayload.img);
  }, [isLoading, lastFailedPayload, submitPrompt]);

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    disconnectLiveSocket();
    setIsLoading(false);
    setLastFailedPayload(null);
    setImageBase64(null);
    setAttachmentError(null);
    setInputValue('');
    setMessages([GUIDE_WELCOME_MESSAGE]);
    try {
      window.sessionStorage.removeItem(GUIDE_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }, [disconnectLiveSocket]);

  const hasUserMessages = messages.some((m) => m.role === 'user');
  const shouldDisplayNudge = !isOpen && showNudge && (!isAuthenticated || isTrialOrNew) && !hasUserMessages;

  return {
    isOpen,
    setIsOpen,
    messages,
    inputValue,
    setInputValue,
    imageBase64,
    setImageBase64,
    attachmentError,
    setAttachmentError,
    isLoading,
    isLiveDevMode,
    currentScreen,
    hasUserMessages,
    lastFailedPayload,
    starterPrompts,
    shouldDisplayNudge,
    dismissNudge,
    submitPrompt,
    handleAttachFile,
    handleRetry,
    handleReset,
  };
}
