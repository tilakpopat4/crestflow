/**
 * Scrollable multi-turn message thread and starter prompts for the CrestFlow onboarding chatbot.
 */

import React, { useEffect, useRef } from 'react';
import { AlertCircle, Compass, RefreshCw } from 'lucide-react';
import type { OnboardingChatMessage } from '../../shared/onboardingChatPrompt';

export interface OnboardingChatMessagesProps {
  messages: OnboardingChatMessage[];
  starterPrompts: string[];
  isLoading: boolean;
  errorMessage: string | null;
  onSelectPrompt: (prompt: string) => void;
  onRetry: () => void;
}

/**
 * Renders plain assistant text safely into paragraphs and simple list items without raw HTML.
 */
function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\*\*/g, '').trimEnd());
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`list-${keyPrefix}`} className="list-disc pl-4 space-y-1 my-1.5">
        {listItems.map((item, idx) => (
          <li key={idx} className="text-sm leading-relaxed">
            {item}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList(idx);
      return;
    }

    const bulletMatch = trimmed.match(/^(?:[-*]|\d+[.)])\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="text-sm leading-relaxed my-1">
        {trimmed}
      </p>
    );
  });

  flushList(lines.length);
  return blocks;
}

/**
 * Displays the welcome prompt list, multi-turn conversation bubbles, loading state, and error banner.
 */
export const OnboardingChatMessages: React.FC<OnboardingChatMessagesProps> = ({
  messages,
  starterPrompts,
  isLoading,
  errorMessage,
  onSelectPrompt,
  onRetry,
}) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading, errorMessage]);

  return (
    <div
      role="log"
      aria-live="polite"
      aria-label="Conversation history"
      className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-bg-app"
    >
      {messages.length === 0 ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-bg-surface border border-border-default p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
              <Compass className="w-3.5 h-3.5 text-text-primary" aria-hidden="true" />
              <span>New to CrestFlow</span>
            </div>
            <p className="text-sm text-text-primary leading-relaxed">
              Ask me how to add clients, log edits with Google Drive, create UPI and GST invoices, or publish your custom portfolio link.
            </p>
          </div>

          <div className="space-y-2">
            <p className="cf-editorial-label px-0.5">Quick Questions</p>
            <div className="flex flex-col gap-1.5">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSelectPrompt(prompt)}
                  className="w-full text-left rounded-lg bg-bg-surface hover:bg-pill-hover-bg text-text-primary px-3 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        messages.map((msg, index) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={`${msg.role}-${index}`}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <span className="text-[11px] font-medium text-text-secondary mb-1 px-1">
                {isUser ? 'You' : 'CrestFlow Guide'}
              </span>
              <div
                className={`max-w-[88%] rounded-xl px-3.5 py-2.5 ${
                  isUser
                    ? 'bg-btn-primary-bg text-btn-primary-fg'
                    : 'bg-bg-surface text-text-primary border border-border-default'
                }`}
              >
                {isUser ? (
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                ) : (
                  <div>{renderFormattedText(msg.text)}</div>
                )}
              </div>
            </div>
          );
        })
      )}

      {isLoading && (
        <div className="flex flex-col items-start">
          <span className="text-[11px] font-medium text-text-secondary mb-1 px-1">CrestFlow Guide</span>
          <div className="rounded-xl bg-bg-surface border border-border-default px-3.5 py-2.5 inline-flex items-center gap-2 text-xs text-text-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-text-secondary animate-pulse" aria-hidden="true" />
            <span>Writing guide response...</span>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-input-border-error bg-bg-surface px-3 py-2.5 flex items-start justify-between gap-2"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-accent-critical shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-accent-critical leading-relaxed">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-btn-secondary-bg hover:bg-btn-secondary-hover text-text-primary px-2.5 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
};
