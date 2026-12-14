/**
 * Sticky bottom-right Dynamic Island guide powered by xevrion/chat-thread UI & GPU layer caching.
 * State 1 (idle): compact CrestFlow icon pill; State 2 (hover): smoothly expands to "CrestFlow Guide";
 * State 3 (open): expands smoothly from a pre-warmed cached island without header icon or lag.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { ArrowUp, ImagePlus, RotateCcw, X } from 'lucide-react';
import { MAX_CHAT_CHARS, type CrestFlowTab } from '../../shared/crestflowGuideRag';
import { useOnboardingChat } from '../../hooks/useOnboardingChat';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';
import Logo from '../Logo';
import { OnboardingChatMessages } from './OnboardingChatMessages';

export type { CrestFlowTab };

export interface OnboardingChatWidgetProps {
  currentRoute?: string;
  activeTab?: CrestFlowTab | string;
  userEmail?: string;
  isAuthenticated?: boolean;
  isTrialOrNew?: boolean;
}

const ISLAND_OPEN_SPRING = { type: 'spring', stiffness: 420, damping: 34, mass: 0.72 } as const;
const ISLAND_CLOSE_TWEEN = { duration: 0.18, ease: [0.22, 1, 0.36, 1] } as const;
const PILL_SPRING = { type: 'spring', stiffness: 480, damping: 34, mass: 0.65 } as const;
const INSTANT = { duration: 0 } as const;

/**
 * Dynamic Island corner assistant: zero-mount-lag cached panel + hover-expanding brand pill.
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
  const panelRef = useRef<HTMLElement>(null);
  const [panelVisible, setPanelVisible] = useState(isOpen);

  useEffect(() => {
    if (isOpen) setPanelVisible(true);
    const panel = panelRef.current;
    if (panel && 'inert' in panel) {
      (panel as HTMLElement & { inert: boolean }).inert = !isOpen;
    }
  }, [isOpen]);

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
    const maxHeight = 96;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [inputValue, isOpen]);

  const handleComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submitPrompt();
    }
  };

  const handleSubmit = (event: React.FormEvent) => { event.preventDefault(); void submitPrompt(); };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    await handleAttachFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleSelectPrompt = useCallback((prompt: string) => { void submitPrompt(prompt, null); }, [submitPrompt]);

  const openPanel = () => { dismissNudge(); setPanelVisible(true); setIsOpen(true); };

  const panelTransition = reduceMotion ? INSTANT : isOpen ? ISLAND_OPEN_SPRING : ISLAND_CLOSE_TWEEN;
  const pillTransition = reduceMotion ? INSTANT : PILL_SPRING;

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed right-4 bottom-20 md:bottom-[max(env(safe-area-inset-bottom),1rem)] z-40 flex flex-col items-end gap-2.5 cf-dash-allo-inside pointer-events-none">
        {shouldDisplayNudge && !isOpen && (
          <div
            style={{ backgroundColor: 'var(--bg-app)', ['--cf-tune-radius' as string]: '22px' }}
            className="cf-dash-bubble cf-dash-bubble-float pointer-events-auto flex items-center gap-2 px-3.5 py-2.5 max-w-[16.5rem]"
          >
            <button type="button" onClick={openPanel} className="text-left text-xs font-medium text-text-primary hover:text-text-secondary cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring">
              New to CrestFlow? Ask the guide how to set up clients, invoices, or your portfolio.
            </button>
            <button type="button" onClick={dismissNudge} aria-label="Dismiss guide tip" className="p-1 rounded-full text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring">
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="relative">
          {/* Cached & pre-warmed Dynamic Island panel: stays mounted & anchored right-0 bottom-0 for zero-lag open/close */}
          <motion.section
            ref={panelRef}
            role="dialog"
            aria-label="CrestFlow Guide"
            aria-hidden={!isOpen}
            initial={false}
            animate={isOpen ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: reduceMotion ? 1 : 0.84, y: reduceMotion ? 0 : 10 }}
            transition={panelTransition}
            onAnimationComplete={() => { if (!isOpen) setPanelVisible(false); }}
            style={{
              transformOrigin: 'bottom right',
              willChange: 'transform, opacity',
              contain: 'layout style paint',
              backfaceVisibility: 'hidden',
              backgroundColor: 'var(--bg-app)',
              ['--cf-tune-radius' as string]: '30px',
              visibility: panelVisible || isOpen ? 'visible' : 'hidden',
            }}
            className={cn(
              'cf-dash-bubble cf-dash-bubble-float absolute right-0 bottom-0 z-20 w-[min(calc(100vw-2rem),19.75rem)] h-[min(calc(100dvh-2rem),24.5rem)] flex flex-col overflow-hidden',
              isOpen ? 'pointer-events-auto' : 'pointer-events-none',
            )}
          >
            {/* Open header: seamless sticky Allo typography + actions only, no launcher icon */}
            <header className="flex h-12 shrink-0 items-center justify-between gap-2 px-4 pt-1 bg-bg-app">
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="cf-dash-allo-heading text-[14.5px] text-text-primary leading-5 truncate">
                    CrestFlow Guide
                  </h2>
                  {isLiveDevMode && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-primary shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-critical" aria-hidden="true" />
                      <span>Live</span>
                    </span>
                  )}
                </div>
                <p className="cf-dash-allo-sub text-[11.5px] text-text-secondary leading-3.5 truncate">
                  {isLiveDevMode ? 'Direct developer chat' : 'Ask Me Your Queries'}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {hasUserMessages && (
                  <button
                    type="button" onClick={handleReset}
                    title="Start a new conversation" aria-label="Start a new conversation"
                    className="p-2 rounded-full text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button" onClick={() => setIsOpen(false)} aria-label="Close CrestFlow Guide"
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
              isOpen={isOpen}
              onSelectPrompt={handleSelectPrompt}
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

            <form onSubmit={handleSubmit} className="shrink-0 px-3 pb-3 pt-1 bg-bg-app">
              <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void handleFileChange(event)} className="hidden" />
              <div className="flex items-end gap-1.5 rounded-full bg-bg-surface px-1.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_10px_-3px_rgba(17,17,17,0.08)] focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_0_0_2px_rgba(17,17,17,0.12)] transition-shadow duration-150">
                <button
                  type="button" onClick={() => fileInputRef.current?.click()}
                  title="Attach error screenshot" aria-label="Attach error screenshot"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                </button>
                <textarea
                  ref={inputRef} rows={1} value={inputValue} maxLength={MAX_CHAT_CHARS}
                  onChange={(event) => setInputValue(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder={isLiveDevMode ? 'Message live developer…' : 'Ask CrestFlow anything…'}
                  aria-label="Ask a question about CrestFlow"
                  style={{ border: 'none', outline: 'none', boxShadow: 'none', backgroundColor: 'transparent' }}
                  className="cf-dash-allo-inside max-h-[96px] min-h-8 flex-1 resize-none border-0 bg-transparent px-1.5 py-1.5 text-[13px] leading-[18px] text-input-fg placeholder:text-input-placeholder outline-none focus:outline-none focus-visible:outline-none overflow-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                />
                <button
                  type="submit" disabled={isLoading || (!inputValue.trim() && !imageBase64)} aria-label="Send message"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover active:scale-[0.95] disabled:opacity-30 disabled:active:scale-100 transition-[transform,opacity] duration-150 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </motion.section>

          {/* Closed state (State 1): compact CrestFlow brand orb; Hover state (State 2): enlarges to "CrestFlow Guide" */}
          <motion.button
            type="button" onClick={openPanel}
            aria-expanded={isOpen} aria-hidden={isOpen} tabIndex={isOpen ? -1 : 0} aria-label="CrestFlow Guide"
            initial={false}
            animate={{ opacity: isOpen ? 0 : 1, scale: isOpen ? (reduceMotion ? 1 : 0.72) : 1 }}
            transition={pillTransition}
            whileHover={reduceMotion || isOpen ? undefined : { scale: 1.03 }}
            whileTap={reduceMotion || isOpen ? undefined : { scale: 0.96 }}
            style={{
              transformOrigin: 'bottom right', willChange: 'transform, opacity', backfaceVisibility: 'hidden',
              ['--logo-color' as string]: 'var(--btn-primary-fg)',
            }}
            className={cn(
              'cf-dash-allo-inside group relative z-30 inline-flex h-12 min-w-12 items-center justify-center rounded-full px-3.5 bg-btn-primary-bg text-btn-primary-fg shadow-[0_12px_30px_-8px_rgba(17,17,17,0.36)] hover:bg-btn-primary-hover focus-visible:outline-2 focus-visible:outline-focus-ring transition-shadow duration-200',
              isOpen ? 'pointer-events-none' : 'pointer-events-auto cursor-pointer',
            )}
          >
            <Logo className="h-[18px] w-auto shrink-0" />
            <span className="grid grid-cols-[0fr] group-hover:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr] transition-[grid-template-columns] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none">
              <span className="overflow-hidden whitespace-nowrap">
                <span className="inline-block pl-2 pr-0.5 text-[13px] font-semibold tracking-tight opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 delay-75 motion-reduce:transition-none">
                  CrestFlow Guide
                </span>
              </span>
            </span>
          </motion.button>
        </div>
      </div>
    </MotionConfig>
  );
};

export default OnboardingChatWidget;
