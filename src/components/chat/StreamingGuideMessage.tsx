/**
 * Smooth ChatGPT/Claude-style progressive word-and-line reveal for CrestFlow Guide replies.
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const STREAM_CHARS_PER_SEC = 180;

/**
 * Renders inline markdown links `[label](/path)` safely without raw HTML injection.
 */
function renderInlineWithLinks(text: string): React.ReactNode {
  const linkPattern = /\[([^\]]+)\]\((\/[^\s)]+|https?:\/\/[^\s)]+)\)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = linkPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const [, label, href] = match;
    const isExternal = href.startsWith('http');
    parts.push(
      <a
        key={`link-${match.index}`}
        href={href}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="underline font-semibold text-text-primary hover:text-text-secondary transition-colors"
      >
        {label}
      </a>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

/**
 * Renders plain text safely into paragraphs and bullet lists without raw HTML injection.
 */
function renderFormattedText(text: string, animateLines = false): React.ReactNode {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\*\*/g, '').trimEnd());
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`list-${keyPrefix}`} className="list-disc pl-4 space-y-1 my-1.5">
        {listItems.map((item, idx) =>
          animateLines ? (
            <motion.li
              key={idx}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="text-sm leading-relaxed"
            >
              {renderInlineWithLinks(item)}
            </motion.li>
          ) : (
            <li key={idx} className="text-sm leading-relaxed">
              {renderInlineWithLinks(item)}
            </li>
          )
        )}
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
      animateLines ? (
        <motion.p
          key={`p-${idx}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="text-sm leading-relaxed my-1"
        >
          {renderInlineWithLinks(trimmed)}
        </motion.p>
      ) : (
        <p key={`p-${idx}`} className="text-sm leading-relaxed my-1">
          {renderInlineWithLinks(trimmed)}
        </p>
      )
    );
  });

  flushList(lines.length);
  return blocks;
}

export interface StreamingGuideMessageProps {
  content: string;
  animate: boolean;
  onProgress?: () => void;
}

/**
 * Progressively reveals newly arrived guide messages word-by-word and line-by-line.
 */
export const StreamingGuideMessage: React.FC<StreamingGuideMessageProps> = ({
  content,
  animate,
  onProgress,
}) => {
  const reduced = useReducedMotion();
  const shouldAnimate = animate && !reduced;
  const completedRef = useRef(!shouldAnimate);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const [visibleCount, setVisibleCount] = useState(() => (shouldAnimate ? 0 : content.length));

  useEffect(() => {
    if (!shouldAnimate || completedRef.current) {
      setVisibleCount(content.length);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsedSec = (now - start) / 1000;
      const rawTarget = Math.min(content.length, Math.floor(elapsedSec * STREAM_CHARS_PER_SEC));
      let nextCount = rawTarget;
      if (rawTarget < content.length) {
        const nextSpace = content.indexOf(' ', rawTarget);
        if (nextSpace !== -1 && nextSpace - rawTarget <= 12) {
          nextCount = nextSpace + 1;
        }
      }
      setVisibleCount(nextCount);
      onProgressRef.current?.();
      if (nextCount < content.length) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        completedRef.current = true;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [content, shouldAnimate]);

  const slice = visibleCount >= content.length ? content : content.slice(0, visibleCount);
  return <div>{renderFormattedText(slice, shouldAnimate)}</div>;
};
