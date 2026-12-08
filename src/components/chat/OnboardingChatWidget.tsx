/**
 * Floating multi-turn CrestFlow onboarding chatbot widget powered by server-side Gemini.
 * Helps new users understand features, onboarding steps, invoicing, Drive uploads, and portfolio links.
 */

import React, { useEffect, useRef } from 'react';
import { MessageSquare, RotateCcw, Send, X } from 'lucide-react';
import Logo from '../Logo';
import { MAX_CHAT_MESSAGE_CHARS } from '../../shared/onboardingChatPrompt';
import { useOnboardingChat } from '../../hooks/useOnboardingChat';
import { OnboardingChatMessages } from './OnboardingChatMessages';

export interface OnboardingChatWidgetProps {
  currentRoute: string;
  isAuthenticated: boolean;
  isTrialOrNew: boolean;
}

/**
 * Floating CrestFlow product guide chat drawer with multi-turn memory and contextual prompts.
 */
export const OnboardingChatWidget: React.FC<OnboardingChatWidgetProps> = ({
  currentRoute,
  isAuthenticated,
  isTrialOrNew,
}) => {
  const {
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
  } = useOnboardingChat({ currentRoute, isAuthenticated, isTrialOrNew });

  const inputRef = useRef<HTMLTextAreaElement>(null);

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
      void submitPrompt(inputValue);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void submitPrompt(inputValue);
  };

  return (
    <div className="fixed right-4 bottom-20 md:bottom-5 z-40 flex flex-col items-end gap-2.5">
      {isOpen && (
        <section
          role="dialog"
          aria-label="CrestFlow Product Guide"
          className="w-[min(calc(100vw-2rem),24rem)] h-[min(calc(100dvh-7.5rem),34rem)] flex flex-col rounded-xl bg-bg-app border border-border-strong overflow-hidden"
        >
          <header className="flex items-center justify-between gap-2 px-4 py-3 bg-bg-surface border-b border-border-default">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 flex items-center justify-center shrink-0">
                <Logo className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-text-primary leading-tight truncate">
                  CrestFlow Guide
                </h2>
                <p className="text-xs text-text-secondary truncate">
                  Step-by-step help for new users
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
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
            isLoading={isLoading}
            errorMessage={errorMessage}
            onSelectPrompt={(prompt) => void submitPrompt(prompt)}
            onRetry={handleRetry}
          />

          <form
            onSubmit={handleSubmit}
            className="p-3 bg-bg-surface border-t border-border-default flex items-end gap-2"
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={inputValue}
              maxLength={MAX_CHAT_MESSAGE_CHARS}
              onChange={(event) => setInputValue(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="Ask how CrestFlow works..."
              aria-label="Ask a question about CrestFlow"
              className="flex-1 resize-none rounded-lg px-3 py-2 text-sm bg-input-bg text-input-fg border border-input-border focus:border-input-border-focus max-h-24"
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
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
