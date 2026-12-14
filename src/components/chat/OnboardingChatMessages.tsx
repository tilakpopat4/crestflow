/**
 * Scrollable multi-turn message stream for CrestFlow Guide, styled after xevrion/chat-thread.
 * Supports grouped corner radii, smart scroll-follow, bouncing typing dots, screenshots, and live handoff.
 */

import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowDown, CheckCircle2, RefreshCw } from 'lucide-react';
import type { GuideUiMessage } from '../../hooks/useOnboardingChat';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';
import { CHAT_EASE_OUT, CHAT_TYPING_CSS, chatBubbleRadius } from '@/components/ui/chat-thread';
import { StreamingGuideMessage } from './StreamingGuideMessage';

export interface OnboardingChatMessagesProps {
  messages: GuideUiMessage[];
  starterPrompts: string[];
  showStarterPrompts: boolean;
  isLoading: boolean;
  hasFailedPayload: boolean;
  isOpen?: boolean;
  onSelectPrompt: (prompt: string) => void;
  onRetry: () => void;
}

const NEAR_BOTTOM_PX = 64;

/**
 * Displays messages, screenshot previews, typing dots, unseen-reply jump pill, and Quick Questions.
 */
const OnboardingChatMessagesInner: React.FC<OnboardingChatMessagesProps> = ({
  messages,
  starterPrompts,
  showStarterPrompts,
  isLoading,
  hasFailedPayload,
  isOpen = true,
  onSelectPrompt,
  onRetry,
}) => {
  const reduceMotion = useReducedMotion();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const initialIdsRef = useRef<Set<string> | null>(null);
  const prevLenRef = useRef(messages.length);
  const followRef = useRef(true);
  const [unseen, setUnseen] = useState(false);

  if (initialIdsRef.current === null) {
    initialIdsRef.current = new Set(messages.map((m) => m.id));
  }

  const nearBottom = () => {
    const el = scrollerRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    const el = scrollerRef.current;
    if (el && followRef.current) el.scrollTop = el.scrollHeight;
  }, [isOpen]);

  useEffect(() => {
    const el = scrollerRef.current;
    const grew = messages.length > prevLenRef.current;
    const last = messages[messages.length - 1];
    prevLenRef.current = messages.length;

    if (last?.role === 'user') followRef.current = true;
    else if (grew || isLoading) followRef.current = nearBottom();

    if (followRef.current) {
      el?.scrollTo({ top: el.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
      setUnseen(false);
    } else if (grew && last && last.role !== 'user') {
      setUnseen(true);
    }
  }, [messages, isLoading, reduceMotion]);

  const toEnd = () => {
    const el = scrollerRef.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
    setUnseen(false);
  };

  const enterInitial = (isUser: boolean) =>
    reduceMotion
      ? { opacity: 0 }
      : isUser
        ? { opacity: 0, y: 14, scale: 0.96 }
        : { opacity: 0, scale: 0.98 };

  return (
    <div className="relative min-h-0 flex-1 bg-bg-app cf-dash-allo-inside">
      <style href="chat-thread" precedence="default">{CHAT_TYPING_CSS}</style>
      <div
        ref={scrollerRef}
        role="log"
        aria-live="polite"
        aria-label="Conversation history"
        onScroll={() => { if (nearBottom()) setUnseen(false); }}
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0px, black 12px, black calc(100% - 14px), transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0px, black 12px, black calc(100% - 14px), transparent 100%)',
        }}
        className="h-full overflow-y-auto overscroll-contain px-3.5 py-3 [scrollbar-width:thin]"
      >
        <ul className="relative flex flex-col">
          <AnimatePresence mode="popLayout" initial={false}>
            {messages.map((msg, idx) => {
              if (msg.role === 'system') {
                return (
                  <li key={msg.id} className="flex justify-center py-1.5">
                    <p className="text-[11px] text-text-secondary text-center px-2">{msg.content}</p>
                  </li>
                );
              }

              const isUser = msg.role === 'user';
              const prevSame = idx > 0 && messages[idx - 1]?.role === msg.role;
              const nextSame = idx < messages.length - 1 && messages[idx + 1]?.role === msg.role;
              const sender = isUser ? 'me' : 'them';

              return (
                <motion.li
                  key={msg.id}
                  layout="position"
                  initial={enterInitial(isUser)}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.14, ease: CHAT_EASE_OUT } }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 0.24, ease: CHAT_EASE_OUT }}
                  className={cn(
                    'flex flex-col',
                    isUser ? 'items-end' : 'items-start',
                    prevSame ? 'mt-0.5' : idx === 0 ? 'mt-0' : 'mt-3',
                  )}
                >
                  {!prevSame && msg.role === 'developer' && (
                    <span className="text-[11px] font-medium text-text-secondary mb-1 px-1">
                      CrestFlow Developer
                    </span>
                  )}

                  <div
                    style={{ borderRadius: chatBubbleRadius(sender, prevSame, nextSame) }}
                    className={cn(
                      'max-w-[85%] px-3 py-2 text-[13px] leading-[18.5px] break-words cf-dash-allo-inside',
                      isUser
                        ? 'bg-btn-primary-bg text-btn-primary-fg shadow-[0_2px_10px_-3px_rgba(17,17,17,0.22)]'
                        : msg.isError
                          ? 'bg-bg-surface text-accent-critical border border-input-border-error/70'
                          : 'bg-bg-surface text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_8px_-3px_rgba(17,17,17,0.06)]',
                    )}
                  >
                    {msg.imagePreview && (
                      <img
                        src={msg.imagePreview}
                        alt="Attached screenshot"
                        referrerPolicy="no-referrer"
                        className="mb-2 max-h-36 rounded-xl object-contain border border-border-default bg-bg-app"
                      />
                    )}

                    {isUser ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : msg.isError ? (
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-accent-critical shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="text-xs leading-relaxed text-accent-critical">{msg.content}</p>
                      </div>
                    ) : (
                      <StreamingGuideMessage
                        content={msg.content}
                        animate={!initialIdsRef.current.has(msg.id)}
                        onProgress={() => {
                          if (nearBottom()) {
                            const el = scrollerRef.current;
                            if (el) el.scrollTop = el.scrollHeight;
                          }
                        }}
                      />
                    )}

                    {msg.ticketCreated && (
                      <div className="mt-2 pt-1.5 border-t border-border-default flex items-center gap-1.5 text-[11px] font-medium text-text-primary">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Support ticket emailed to developer</span>
                      </div>
                    )}

                    {msg.isError && hasFailedPayload && (
                      <button
                        type="button"
                        onClick={onRetry}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg px-3 py-1 text-xs font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                </motion.li>
              );
            })}

            {isLoading && (
              <motion.li
                key="typing"
                layout="position"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.14, ease: CHAT_EASE_OUT } }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: CHAT_EASE_OUT }}
                className={cn('flex', messages[messages.length - 1]?.role !== 'user' ? 'mt-0.5' : 'mt-3')}
              >
                <span className="sr-only">CrestFlow Guide is replying</span>
                <span className="flex h-9 items-center gap-1 rounded-[20px] bg-bg-surface px-3.5">
                  <span className="chat-dot size-1.5 rounded-full bg-text-primary" />
                  <span className="chat-dot size-1.5 rounded-full bg-text-primary" />
                  <span className="chat-dot size-1.5 rounded-full bg-text-primary" />
                </span>
              </motion.li>
            )}
          </AnimatePresence>
        </ul>

        {showStarterPrompts && starterPrompts.length > 0 && (
          <div className="space-y-1.5 pt-2.5 pb-1">
            <p className="cf-dash-allo-sub text-[10px] font-semibold uppercase tracking-[0.12em] text-text-secondary px-1">
              Quick Questions
            </p>
            <div className="flex flex-col gap-1.5">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSelectPrompt(prompt)}
                  className="w-full text-left rounded-[20px] bg-bg-surface hover:bg-pill-hover-bg text-text-primary px-3 py-1.5 text-xs font-medium cf-dash-allo-inside shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_8px_-3px_rgba(17,17,17,0.06)] transition-[background-color,transform] duration-150 hover:-translate-y-px cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={toEnd}
        aria-hidden={!unseen}
        tabIndex={unseen ? 0 : -1}
        className={cn(
          'absolute bottom-3 left-1/2 -translate-x-1/2 flex h-7 items-center gap-1.5 rounded-full bg-bg-app px-3 text-[11px] font-medium text-text-primary cf-dash-allo-inside shadow-[0_6px_18px_-4px_rgba(17,17,17,0.18)] transition-[opacity,transform] duration-200 cursor-pointer',
          unseen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 pointer-events-none',
        )}
      >
        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
        <span>New message</span>
      </button>
    </div>
  );
};

export const OnboardingChatMessages = memo(OnboardingChatMessagesInner);
