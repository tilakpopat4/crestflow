/**
 * Floating corner help widget for CrestFlow Guide.
 * Connects to Layer 2 RAG + NVIDIA NIM (/api/chat) with Layer 3 screen detection,
 * 1024px JPEG screenshot compression, Gmail ticket confirmation, and Live Developer WebSocket handoff.
 */

import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Send, X } from 'lucide-react';
import { MAX_CHAT_CHARS, type CrestFlowTab } from '../../shared/crestflowGuideRag';
import { useOnboardingChat } from '../../hooks/useOnboardingChat';
import { OnboardingChatMessages } from './OnboardingChatMessages';
import { MascotBadge, MascotCompareStrip, type MascotEngine } from './MascotCompareStrip';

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
    isOpen, setIsOpen, messages, inputValue, setInputValue,
    imageBase64, setImageBase64, attachmentError, setAttachmentError,
    isLoading, isLiveDevMode, hasUserMessages, lastFailedPayload,
    starterPrompts, shouldDisplayNudge, dismissNudge,
    submitPrompt, handleAttachFile, handleRetry, handleReset,
  } = useOnboardingChat({ currentRoute, activeTab, userEmail, isAuthenticated, isTrialOrNew });

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mascotEngine, setMascotEngine] = useState<MascotEngine>('manim');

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

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = 112;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [inputValue, isOpen]);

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
    <div className="fixed right-4 bottom-[max(calc(env(safe-area-inset-bottom)+5.5rem),5.5rem)] z-40 flex flex-col items-end gap-2.5 font-sans">
      {isOpen && (
        <section
          role="dialog"
          aria-label="CrestFlow Guide"
          className="w-[min(calc(100vw-2rem),24rem)] h-[min(calc(100dvh-8.5rem),32rem)] flex flex-col rounded-2xl bg-bg-app border border-border-default/60 shadow-[0_20px_50px_-12px_rgba(17,17,17,0.16)] overflow-hidden"
        >
          <header className="flex items-center justify-between gap-2 px-4 py-3 bg-bg-surface border-b border-border-default/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-bg-app border border-border-default flex items-center justify-center shrink-0 overflow-hidden">
                <MascotBadge engine={mascotEngine} className="w-9 h-9" />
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
                    : 'Ask Me Your Queries'}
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

          {/* Side-by-side Manim vs GSAP preview bar for visual comparison on main */}
          <MascotCompareStrip value={mascotEngine} onChange={setMascotEngine} />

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

          <form onSubmit={handleSubmit} className="p-3 bg-bg-surface/70 border-t border-border-default/60">
            <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void handleFileChange(event)} className="hidden" />
            <div className="flex items-end gap-1.5 rounded-xl bg-input-bg border border-border-default/70 focus-within:border-border-default focus-within:shadow-[0_2px_10px_-2px_rgba(17,17,17,0.08)] transition-all p-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach error screenshot"
                aria-label="Attach error screenshot"
                className="shrink-0 h-8 w-8 rounded-lg inline-flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-pill-hover-bg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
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
                placeholder={isLiveDevMode ? 'Message live developer…' : 'Ask about invoices, UPI, GST…'}
                aria-label="Ask a question about CrestFlow"
                className="flex-1 resize-none border-0 bg-transparent px-1.5 py-1.5 text-sm leading-5 text-input-fg placeholder:text-input-placeholder focus:outline-none overflow-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              />
              <button
                type="submit"
                disabled={isLoading || (!inputValue.trim() && !imageBase64)}
                aria-label="Send message"
                className="shrink-0 h-8 w-8 rounded-lg inline-flex items-center justify-center bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      )}

      {shouldDisplayNudge && (
        <div className="flex items-center gap-2 rounded-xl bg-bg-app border border-border-default/60 shadow-[0_12px_32px_-8px_rgba(17,17,17,0.14)] px-3 py-2 max-w-[17rem]">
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
        className={`inline-flex items-center gap-2 rounded-full text-sm font-semibold bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer ${
          isOpen ? 'px-4 py-2.5' : 'pl-1.5 pr-3.5 py-1.5'
        }`}
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Close Guide</span>
          </>
        ) : (
          <>
            <span className="w-8 h-8 rounded-full bg-bg-app flex items-center justify-center overflow-hidden shrink-0">
              <MascotBadge engine={mascotEngine} className="w-8 h-8" />
            </span>
            <span>CrestFlow Guide</span>
            <span className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-bg-surface text-text-primary">
              {mascotEngine === 'manim' ? 'Manim' : 'GSAP'}
            </span>
          </>
        )}
      </button>
    </div>
  );
};

export default OnboardingChatWidget;
