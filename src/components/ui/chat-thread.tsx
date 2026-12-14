"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

export type ChatMessage = { id: number; from: "me" | "them"; text: string };

export const CHAT_EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const CHAT_OPEN_RADIUS = 20;
export const CHAT_JOINED_RADIUS = 6;
const NEAR_BOTTOM = 64;
const READ_DELAY = 500;
const TYPING_TIME = 1200;

export const CHAT_TYPING_CSS = `
.chat-dot {
  animation: chat-bounce 1.2s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}
.chat-dot:nth-child(2) { animation-delay: 150ms; }
.chat-dot:nth-child(3) { animation-delay: 300ms; }
@keyframes chat-bounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
  30% { transform: translateY(-4px); opacity: 1; }
}
@keyframes chat-fade {
  0%, 60%, 100% { opacity: 0.4; }
  30% { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .chat-dot { animation-name: chat-fade; }
}
`;

/**
 * Computes grouped iOS-style corner radii so consecutive messages from one sender nest cleanly.
 */
export function chatBubbleRadius(
  from: ChatMessage["from"],
  prevSame: boolean,
  nextSame: boolean,
): string {
  const top = prevSame ? CHAT_JOINED_RADIUS : CHAT_OPEN_RADIUS;
  const bottom = nextSame ? CHAT_JOINED_RADIUS : CHAT_OPEN_RADIUS;
  return from === "me"
    ? `${CHAT_OPEN_RADIUS}px ${top}px ${bottom}px ${CHAT_OPEN_RADIUS}px`
    : `${top}px ${CHAT_OPEN_RADIUS}px ${CHAT_OPEN_RADIUS}px ${bottom}px`;
}

/**
 * Reusable xevrion chat-thread primitive styled with CrestFlow @theme tokens.
 */
export function ChatThread({
  name,
  initialMessages,
  replies,
  className,
}: {
  name: string;
  initialMessages: ChatMessage[];
  replies: string[];
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [messages, setMessages] = useState(initialMessages);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [unseen, setUnseen] = useState(false);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const nextId = useRef(initialMessages.length);
  const nextReply = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const follow = useRef(false);

  const nearBottom = () => {
    const el = scrollerRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
  };

  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    const el = scrollerRef.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
  }, [messages, typing, reduceMotion]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    follow.current = true;
    setMessages((m) => [...m, { id: nextId.current++, from: "me", text }]);
    setDraft("");
    setTyping(false);
    inputRef.current?.focus();

    timers.current.forEach(clearTimeout);
    timers.current.length = 0;
    timers.current.push(
      setTimeout(() => {
        follow.current = nearBottom();
        setTyping(true);
      }, READ_DELAY),
      setTimeout(() => {
        const reply = replies[nextReply.current++ % replies.length];
        follow.current = nearBottom();
        if (!follow.current) setUnseen(true);
        setTyping(false);
        setMessages((m) => [...m, { id: nextId.current++, from: "them", text: reply }]);
      }, READ_DELAY + TYPING_TIME),
    );
  };

  const toEnd = () => {
    const el = scrollerRef.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
  };

  const enter = (from: ChatMessage["from"]) =>
    reduceMotion
      ? { opacity: 0 }
      : from === "me"
        ? { opacity: 0, y: 16, scale: 0.95 }
        : { opacity: 0, scale: 0.98, filter: "blur(4px)" };

  return (
    <div className={cn("flex h-[440px] w-[min(400px,100%)] flex-col overflow-hidden rounded-[28px] bg-bg-app shadow-sm border border-border-default/60", className)}>
      <style href="chat-thread" precedence="default">{CHAT_TYPING_CSS}</style>
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border-default/60 px-4">
        <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-text-primary/10 text-sm font-medium text-text-primary">
          {name[0]}
        </span>
        <div className="flex flex-col">
          <span className="text-[15px] leading-5 font-medium text-text-primary">{name}</span>
          <span className="text-[13px] leading-4 text-text-secondary">Online</span>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <motion.div
          ref={scrollerRef}
          layoutScroll
          onScroll={() => { if (nearBottom()) setUnseen(false); }}
          className="h-full overflow-y-auto overscroll-contain px-3 py-4 [scrollbar-width:thin]"
        >
          <ul aria-label={`Conversation with ${name}`} className="relative flex flex-col">
            <AnimatePresence mode="popLayout" initial={false}>
              {messages.map((m, i) => {
                const prevSame = messages[i - 1]?.from === m.from;
                const nextSame = messages[i + 1]?.from === m.from;
                return (
                  <motion.li
                    key={m.id}
                    layout="position"
                    initial={enter(m.from)}
                    animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, transition: { duration: 0.15, ease: CHAT_EASE_OUT } }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: CHAT_EASE_OUT }}
                    style={{ borderRadius: chatBubbleRadius(m.from, prevSame, nextSame) }}
                    className={cn(
                      "w-fit max-w-[78%] px-3.5 py-2 text-[15px] leading-[21px] break-words",
                      prevSame ? "mt-0.5" : i === 0 ? "mt-0" : "mt-3",
                      m.from === "me" ? "self-end bg-text-primary text-bg-app" : "self-start bg-bg-surface text-text-primary",
                    )}
                  >
                    {m.text}
                  </motion.li>
                );
              })}
              {typing && (
                <motion.li
                  key="typing"
                  layout="position"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15, ease: CHAT_EASE_OUT } }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: CHAT_EASE_OUT }}
                  className={cn("flex", messages.length > 0 && (messages[messages.length - 1].from === "them" ? "mt-0.5" : "mt-3"))}
                >
                  <span className="sr-only">{name} is typing</span>
                  <span className="flex h-9 items-center gap-1 rounded-[20px] bg-bg-surface px-3.5">
                    <span className="chat-dot size-1.5 rounded-full bg-text-primary" />
                    <span className="chat-dot size-1.5 rounded-full bg-text-primary" />
                    <span className="chat-dot size-1.5 rounded-full bg-text-primary" />
                  </span>
                </motion.li>
              )}
            </AnimatePresence>
          </ul>
        </motion.div>

        <button
          type="button"
          onClick={toEnd}
          inert={!unseen}
          className={cn(
            "absolute bottom-3 left-1/2 flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full bg-bg-app pr-3 pl-2.5 text-[13px] font-medium text-text-primary shadow-md border border-border-default transition-[opacity,transform] ease-[cubic-bezier(0.23,1,0.32,1)]",
            unseen ? "translate-y-0 opacity-100 duration-200" : "translate-y-1 opacity-0 duration-150 pointer-events-none",
          )}
        >
          New message
        </button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex shrink-0 items-end gap-2 border-t border-border-default/60 p-2">
        <textarea
          ref={inputRef}
          rows={1}
          value={draft}
          aria-label={`Message ${name}`}
          placeholder="Message"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          className="max-h-[120px] min-h-10 flex-1 resize-none rounded-[20px] bg-bg-surface px-4 py-2.5 text-[15px] leading-5 text-text-primary outline-hidden [field-sizing:content] placeholder:text-text-secondary"
        />
        <button type="submit" aria-label="Send" disabled={!draft.trim()} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-text-primary text-bg-app disabled:opacity-30">
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M8 13V3M3.75 7.25 8 3l4.25 4.25" />
          </svg>
        </button>
      </form>
    </div>
  );
}
