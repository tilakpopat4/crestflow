/**
 * Scrollable multi-turn message stream for CrestFlow Guide.
 * Renders user screenshots, AI replies, Gmail ticket confirmations, live developer replies,
 * inline Retry actions, and contextual Quick Questions using CrestFlow semantic tokens.
 */

import React, { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import type { GuideUiMessage } from '../../hooks/useOnboardingChat';

export interface OnboardingChatMessagesProps {
  messages: GuideUiMessage[];
  starterPrompts: string[];
  showStarterPrompts: boolean;
  isLoading: boolean;
  hasFailedPayload: boolean;
  onSelectPrompt: (prompt: string) => void;
  onRetry: () => void;
}

/**
 * Renders plain text safely into paragraphs and bullet lists without raw HTML injection.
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
 * Displays messages, screenshot previews, ticket confirmation, live developer handoff notices, and starter prompts.
 */
export const OnboardingChatMessages: React.FC<OnboardingChatMessagesProps> = ({
  messages,
  starterPrompts,
  showStarterPrompts,
  isLoading,
  hasFailedPayload,
  onSelectPrompt,
  onRetry,
}) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  return (
    <div
      role="log"
      aria-live="polite"
      aria-label="Conversation history"
      className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-bg-app"
    >
      {messages.map((msg) => {
        if (msg.role === 'system') {
          return (
            <div key={msg.id} className="flex justify-center py-1">
              <p className="text-xs text-text-secondary text-center px-2">{msg.content}</p>
            </div>
          );
        }

        const isUser = msg.role === 'user';
        const isDeveloper = msg.role === 'developer';
        const speakerLabel = isUser
          ? 'You'
          : isDeveloper
            ? 'CrestFlow Developer'
            : 'CrestFlow Guide';

        return (
          <div
            key={msg.id}
            className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
          >
            <span className="text-[11px] font-medium text-text-secondary mb-1 px-1">
              {speakerLabel}
            </span>

            <div
              className={`max-w-[88%] rounded-xl px-3.5 py-2.5 ${
                isUser
                  ? 'bg-btn-primary-bg text-btn-primary-fg'
                  : msg.isError
                    ? 'bg-bg-surface text-accent-critical border border-input-border-error'
                    : isDeveloper
                      ? 'bg-bg-surface text-text-primary border border-border-strong'
                      : 'bg-bg-surface text-text-primary border border-border-default'
              }`}
            >
              {msg.imagePreview && (
                <img
                  src={msg.imagePreview}
                  alt="Attached screenshot"
                  referrerPolicy="no-referrer"
                  className="mb-2 max-h-40 rounded-lg object-contain border border-border-default bg-bg-app"
                />
              )}

              {isUser ? (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              ) : msg.isError ? (
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-accent-critical shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs leading-relaxed text-accent-critical">{msg.content}</p>
                </div>
              ) : (
                <div>{renderFormattedText(msg.content)}</div>
              )}

              {msg.ticketCreated && (
                <div className="mt-2 pt-2 border-t border-border-default flex items-center gap-1.5 text-xs font-medium text-text-primary">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Support ticket emailed to developer</span>
                </div>
              )}

              {msg.isError && hasFailedPayload && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>
        );
      })}

      {showStarterPrompts && starterPrompts.length > 0 && (
        <div className="space-y-2 pt-1">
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
      )}

      {isLoading && (
        <div className="flex flex-col items-start">
          <span className="text-[11px] font-medium text-text-secondary mb-1 px-1">CrestFlow Guide</span>
          <div className="rounded-xl bg-bg-surface border border-border-default px-3.5 py-2.5 text-xs text-text-secondary">
            Checking CrestFlow tools...
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
};
