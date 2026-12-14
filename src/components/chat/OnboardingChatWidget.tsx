/**
 * Dynamic Island floating help widget for CrestFlow Guide positioned in the bottom-right corner.
 * Expands smoothly from the compact icon pill into the xevrion/chat-thread UI without blocking content.
 */

import React, { useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowUp, ImagePlus, MessageSquare, RotateCcw, X } from 'lucide-react';
import { MAX_CHAT_CHARS, type CrestFlowTab } from '../../shared/crestflowGuideRag';
import { useOnboardingChat } from '../../hooks/useOnboardingChat';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { OnboardingChatMessages } from './OnboardingChatMessages';

export type { CrestFlowTab };

export interface OnboardingChatWidgetProps {
  currentRoute?: string;
  activeTab?: CrestFlowTab | string;
  userEmail?: string;
  isAuthenticated?: boolean;
  isTrialOrNew?: boolean;
}

const ISLAND_OPEN_SPRING = { type: 'spring', stiffness: 460, damping: 34, mass: 0.7 } as const;
const ISLAND_CLOSE_TWEEN = { duration: 0.18, ease: [0.32, 0.72, 0, 1] } as const;
const PILL_SPRING = { type: 'spring', stiffness: 520, damping: 36, mass: 0.65 } as const;
const INSTANT = { duration: 0 } as const;

/**
 * Sticky bottom-right Dynamic Island corner guide with smooth GPU morph and screenshot support.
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

  const reduceMotion = useReducedMotion();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 90);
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
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [inputValue, isOpen]);

  const handleComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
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

  const openTransition = reduceMotion ? INSTANT : ISLAND_OPEN_SPRING;
  const pillTransition = reduceMotion ? INSTANT : PILL_SPRING;

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed right-4 bottom-20 md:bottom-[max(env(safe-area-inset-bottom),1rem)] z-40 flex flex-col items-end gap-2 cf-dash-allo-inside pointer-events-none">
        {shouldDisplayNudge && !isOpen && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-bg-app border border-border-default/60 shadow-[0_12px_32px_-8px_rgba(17,17,17,0.14)] px-3 py-2 max-w-[17rem]">
            <button
              type="button"
              onClick={() => { dismissNudge(); setIsOpen(true); }}
              className="text-left text-xs font-medium text-text-primary hover:text-text-secondary cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              New to CrestFlow? Ask the guide how to set up clients, invoices, or your portfolio.
            </button>
            <button
              type="button"
              onClick={dismissNudge}
              aria-label="Dismiss guide tip"
              className="p-1 rounded-lg text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <AnimatePresence mode="popLayout" initial={false}>
          {isOpen ? (
            <motion.section
              key="island-open"
              role="dialog"
              aria-label="CrestFlow Guide"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.38, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0, transition: openTransition }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.38, y: 12, transition: ISLAND_CLOSE_TWEEN }}
              style={{ transformOrigin: 'bottom right' }}
              className="pointer-events-auto w-[min(calc(100vw-2rem),23.5rem)] h-[min(calc(100dvh-2rem),31rem)] flex flex-col rounded-[28px] bg-bg-app border border-border-default/60 shadow-[0_24px_60px_-14px_rgba(17,17,17,0.22)] overflow-hidden will-change-transform"
            >
              {/* Opened Dynamic Island header: clean title + close control, zero launcher icon */}
              <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-4 border-b border-border-default/60 bg-bg-app">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="text-[15px] font-semibold text-text-primary leading-5 truncate">
                      CrestFlow Guide
                    </h2>
                    {isLiveDevMode && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-primary shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-accent-critical" aria-hidden="true" />
                        <span>Live</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary leading-4 truncate">
                    {isLiveDevMode ? 'Direct developer chat' : 'Ask Me Your Queries'}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {hasUserMessages && (
                    <button
                      type="button"
                      onClick={handleReset}
                      title="Start a new conversation"
                      aria-label="Start a new conversation"
                      className="p-2 rounded-full text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close CrestFlow Guide"
                    className="p-2 rounded-full text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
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
                <div role="alert" className="flex items-center justify-between gap-2 px-3.5 py-1.5 bg-bg-surface border-t border-input-border-error text-xs text-accent-critical">
                  <span className="truncate">{attachmentError}</span>
                  <button type="button" onClick={() => setAttachmentError(null)} aria-label="Dismiss attachment error" className="p-1 shrink-0 cursor-pointer">
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {imageBase64 && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-bg-surface border-t border-border-default">
                  <div className="flex items-center gap-2 min-w-0">
                    <img src={imageBase64} alt="Attached screenshot preview" referrerPolicy="no-referrer" className="w-9 h-9 rounded-lg object-cover border border-border-default shrink-0" />
                    <span className="text-xs text-text-secondary truncate">Screenshot attached</span>
                  </div>
                  <button type="button" onClick={() => setImageBase64(null)} className="text-xs font-semibold text-accent-critical hover:text-text-primary px-2 py-1 rounded-lg shrink-0 cursor-pointer">
                    Remove
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex shrink-0 items-end gap-1.5 border-t border-border-default/60 p-2 bg-bg-app">
                <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void handleFileChange(event)} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach error screenshot"
                  aria-label="Attach error screenshot"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface hover:text-text-primary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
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
                  className="max-h-[112px] min-h-10 flex-1 resize-none rounded-[20px] bg-bg-surface px-4 py-2.5 text-[14px] leading-5 text-input-fg placeholder:text-input-placeholder outline-none overflow-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                />
                <button
                  type="submit"
                  disabled={isLoading || (!inputValue.trim() && !imageBase64)}
                  aria-label="Send message"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover active:scale-[0.96] disabled:opacity-30 disabled:active:scale-100 transition-[transform,opacity] duration-150 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </motion.section>
          ) : (
            <motion.button
              key="island-closed"
              type="button"
              onClick={() => { dismissNudge(); setIsOpen(true); }}
              aria-expanded={false}
              aria-label="Open CrestFlow Guide"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.84 }}
              animate={{ opacity: 1, scale: 1, transition: pillTransition }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.84, transition: { duration: 0.1 } }}
              whileHover={reduceMotion ? undefined : { scale: 1.03 }}
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
              style={{ transformOrigin: 'bottom right' }}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold whitespace-nowrap bg-btn-primary-bg text-btn-primary-fg shadow-[0_10px_28px_-6px_rgba(17,17,17,0.32)] hover:bg-btn-primary-hover cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring will-change-transform"
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>CrestFlow Guide</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
};

export default OnboardingChatWidget;
