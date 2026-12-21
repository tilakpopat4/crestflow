import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import { PortfolioWorkItem } from '../../types/portfolio';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';
import { warmVideoProviderConnection, withAutoplay } from './portfolioMediaHelpers';
import LinkPreviewCard from '../LinkPreviewCard';

interface PortfolioWorkLightboxProps {
  works: PortfolioWorkItem[];
  activeIndex: number;
  tokens: PresetSurfaceTokens;
  accent: string;
  onAccent: string;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
  onWorkWithMe: () => void;
}

export const PortfolioWorkLightbox: React.FC<PortfolioWorkLightboxProps> = ({
  works,
  activeIndex,
  tokens,
  accent,
  onAccent,
  onChangeIndex,
  onClose,
  onWorkWithMe,
}) => {
  const reduced = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const item = works[activeIndex];
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex < works.length - 1;

  useEffect(() => {
    setIframeLoaded(false);
  }, [activeIndex]);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' && hasPrev) {
        e.preventDefault();
        onChangeIndex(activeIndex - 1);
      } else if (e.key === 'ArrowRight' && hasNext) {
        e.preventDefault();
        onChangeIndex(activeIndex + 1);
      } else if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, hasPrev, hasNext, onChangeIndex, onClose]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg-app"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={dialogRef}
        initial={reduced ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.18 }}
        className={`w-full rounded-xl border overflow-hidden ${item.isPortrait ? 'max-w-md' : 'max-w-4xl'}`}
        style={{ backgroundColor: tokens.surface, borderColor: tokens.border, color: tokens.text }}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: tokens.border }}>
          <div className="min-w-0">
            <h3 id="lightbox-title" className="text-sm sm:text-base font-semibold truncate">
              {item.title}
            </h3>
            <p className="text-xs" style={{ color: tokens.muted }}>
              {[item.category, item.year, item.clientLabel].filter(Boolean).join(' • ')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => onChangeIndex(activeIndex - 1)}
              aria-label="Previous work"
              className="p-2 rounded-lg border disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg cursor-pointer"
              style={{ borderColor: tokens.border, backgroundColor: tokens.raised, color: tokens.text }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => onChangeIndex(activeIndex + 1)}
              aria-label="Next work"
              className="p-2 rounded-lg border disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg cursor-pointer"
              style={{ borderColor: tokens.border, backgroundColor: tokens.raised, color: tokens.text }}
            >
              <ChevronRight size={16} />
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close lightbox"
              className="p-2 rounded-lg border cursor-pointer"
              style={{ borderColor: tokens.border, backgroundColor: tokens.raised, color: tokens.text }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className={`w-full bg-bg-app relative ${item.mediaType === 'link' ? 'p-4 sm:p-5' : item.isPortrait ? 'aspect-[9/16] max-h-[72vh] mx-auto' : 'aspect-video'}`}>
          {item.mediaType === 'link' ? (
            <LinkPreviewCard url={item.mediaUrl} />
          ) : item.mediaType === 'image' ? (
            <img
              src={item.thumbnailUrl || item.mediaUrl}
              alt={item.title}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-full object-contain select-none"
            />
          ) : iframeLoaded && item.embedUrl ? (
            <iframe
              src={withAutoplay(item.embedUrl)}
              title={item.title}
              className="w-full h-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              onPointerEnter={() => warmVideoProviderConnection(item.embedUrl)}
              onTouchStart={() => warmVideoProviderConnection(item.embedUrl)}
              onClick={() => setIframeLoaded(true)}
              className="w-full h-full relative flex items-center justify-center cursor-pointer border-0 bg-bg-app p-0"
              aria-label={`Play ${item.title}`}
            >
              {item.thumbnailUrl && (
                <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
              )}
              <span
                className="absolute w-14 h-14 rounded-full flex items-center justify-center"
                style={{ backgroundColor: accent, color: onAccent }}
              >
                <Play size={24} className="ml-0.5" />
              </span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm max-w-2xl" style={{ color: tokens.muted }}>
            {item.description || 'Interested in something similar for your brand?'}
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onWorkWithMe();
            }}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer border-0 shrink-0"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            Work with me
          </button>
        </div>
      </motion.div>
    </div>
  );
};
