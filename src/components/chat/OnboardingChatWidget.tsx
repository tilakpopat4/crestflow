/**
 * Floating corner help widget for CrestFlow Guide.
 * Connects to Layer 2 RAG + NVIDIA NIM (/api/chat) with Layer 3 screen detection,
 * 1024px JPEG screenshot compression, Gmail ticket confirmation, and Live Developer WebSocket handoff.
 */

import React, { useEffect, useRef } from 'react';
import { ImagePlus, MessageSquare, RotateCcw, Send, X } from 'lucide-react';
import Logo from '../Logo';
import { MAX_CHAT_CHARS, type CrestFlowTab } from '../../shared/crestflowGuideRag';
import { useOnboardingChat } from '../../hooks/useOnboardingChat';
import { OnboardingChatMessages } from './OnboardingChatMessages';

export type { CrestFlowTab };

export interface OnboardingChatWidgetProps {
  currentRoute?: string;
  activeTab?: CrestFlowTab | string;
  userEmail?: string;
  isAuthenticated?: boolean;
  isTrialOrNew?: boolean;
}

/**
 * Floating CrestFlow Guide corner drawer with multilingual support, vision screenshots, and live handoff.
 */
export const OnboardingChatWidget: React.FC<OnboardingChatWidgetProps> = ({
  currentRoute = 'dashboard',
  activeTab,
  userEmail = '',
  isAuthenticated = true,
  isTrialOrNew = false,
}) => {
  const {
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
  } = useOnboardingChat({
    currentRoute,
    activeTab,
    userEmail,
    isAuthenticated,
    isTrialOrNew,
  });

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, setIsOpen]);

  const handleComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submitPrompt();
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void submitPrompt();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    await handleAttachFile(file);
    event.target.value = '';
  };

  return (
    <div className="fixed right-4 bottom-20 md:bottom-5 z-40 flex flex-col items-end gap-2.5 font-sans">
      {isOpen && (
        <section
          role="dialog"
          aria-label="CrestFlow Guide"
          className="w-[min(calc(100vw-2rem),24rem)] h-[min(calc(100dvh-7.5rem),34rem)] flex flex-col rounded-xl bg-bg-app border border-border-strong overflow-hidden"
        >
          <header className="flex items-center justify-between gap-2 px-4 py-3 bg-bg-surface border-b border-border-default">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 flex items-center justify-center shrink-0">
                <Logo className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-sm font-semibold text-text-primary leading-tight truncate">
                    CrestFlow Guide
                  </h2>
                  {isLiveDevMode && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-primary shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-critical" aria-hidden="true" />
                      <span>Live Developer</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-secondary truncate">
                  {isLiveDevMode
                    ? 'Direct support chat active'
                    : `${currentScreen} · English · हिंदी · Hinglish`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {hasUserMessages && (
                <button
                  type="button"
                  onClick={handleReset}
                  title="Start a new conversation"
                  aria-label="Start a new conversation"
                  className="p-2 rounded-lg text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close CrestFlow Guide"
                className="p-2 rounded-lg text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          <OnboardingChatMessages
            messages={messages}
            starterPrompts={starterPrompts}
            showStarterPrompts={!hasUserMessages && !isLiveDevMode}
            isLoading={isLoading}
            hasFailedPayload={Boolean(lastFailedPayload)}
            onSelectPrompt={(prompt) => void submitPrompt(prompt, null)}
            onRetry={handleRetry}
          />

          {attachmentError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 px-3 py-1.5 bg-bg-surface border-t border-input-border-error text-xs text-accent-critical"
            >
              <span className="truncate">{attachmentError}</span>
              <button
                type="button"
                onClick={() => setAttachmentError(null)}
                aria-label="Dismiss attachment error"
                className="p-1 text-accent-critical hover:text-text-primary focus-visible:outline-2 focus-visible:outline-focus-ring shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {imageBase64 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 bg-bg-surface border-t border-border-default">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={imageBase64}
                  alt="Attached screenshot preview"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover border border-border-default shrink-0"
                />
                <span className="text-xs text-text-secondary truncate">Screenshot attached</span>
              </div>
              <button
                type="button"
                onClick={() => setImageBase64(null)}
                className="text-xs font-semibold text-accent-critical hover:text-text-primary px-2 py-1 rounded-lg focus-visible:outline-2 focus-visible:outline-focus-ring shrink-0"
              >
                Remove
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="p-3 bg-bg-surface border-t border-border-default flex items-end gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => void handleFileChange(event)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach error screenshot"
              aria-label="Attach error screenshot"
              className="shrink-0 h-9 w-9 rounded-lg inline-flex items-center justify-center bg-btn-secondary-bg text-btn-secondary-fg hover:bg-pill-hover-bg focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
            </button>
            <textarea
              ref={inputRef}
              rows={1}
              value={inputValue}
              maxLength={MAX_CHAT_CHARS}
              onChange={(event) => setInputValue(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder={
                isLiveDevMode
                  ? 'Message live developer... (Enter to send)'
                  : 'Ask about Invoices, UPI QR, GST... (Enter to send)'
              }
              aria-label="Ask a question about CrestFlow"
              className="flex-1 resize-none rounded-lg px-3 py-2 text-sm bg-input-bg text-input-fg border border-input-border focus:border-input-border-focus max-h-24"
            />
            <button
              type="submit"
              disabled={isLoading || (!inputValue.trim() && !imageBase64)}
              aria-label="Send message"
              className="shrink-0 h-9 w-9 rounded-lg inline-flex items-center justify-center bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {shouldDisplayNudge && (
        <div className="flex items-center gap-2 rounded-xl bg-bg-app border border-border-strong px-3 py-2 max-w-[17rem]">
          <button
            type="button"
            onClick={() => {
              dismissNudge();
              setIsOpen(true);
            }}
            className="text-left text-xs font-medium text-text-primary hover:text-text-secondary focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            New to CrestFlow? Ask the guide how to set up clients, invoices, or your portfolio.
          </button>
          <button
            type="button"
            onClick={dismissNudge}
            aria-label="Dismiss guide tip"
            className="p-1 rounded-lg text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary shrink-0 focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          dismissNudge();
          setIsOpen((prev) => !prev);
        }}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close CrestFlow Guide' : 'Open CrestFlow Guide'}
        className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover focus-visible:outline-2 focus-visible:outline-focus-ring"
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Close Guide</span>
          </>
        ) : (
          <>
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>CrestFlow Guide</span>
          </>
        )}
      </button>
    </div>
  );
};

export default OnboardingChatWidget;
