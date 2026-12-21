import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { PortfolioWorkItem } from '../../types/portfolio';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';
import { useLinkPreview } from '../../hooks/useLinkPreview';

interface PortfolioWebsiteStackProps {
  items: PortfolioWorkItem[];
  tokens: PresetSurfaceTokens;
  onSelectWork: (index: number, triggerEl: HTMLElement) => void;
}

interface SampledBg {
  css: string;
  isLight: boolean;
}

function sampleEdgeColorFromImage(src: string): Promise<SampledBg | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const counts = new Map<string, { r: number; g: number; b: number; n: number }>();
        for (let y = 0; y < size; y += 1) {
          for (let x = 0; x < size; x += 1) {
            const inCenter = x >= 7 && x < size - 7 && y >= 7 && y < size - 7;
            if (inCenter) continue;
            const i = (y * size + x) * 4;
            if (data[i + 3] < 200) continue;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const key = `${Math.round(r / 8)}-${Math.round(g / 8)}-${Math.round(b / 8)}`;
            const entry = counts.get(key) || { r: 0, g: 0, b: 0, n: 0 };
            entry.r += r;
            entry.g += g;
            entry.b += b;
            entry.n += 1;
            counts.set(key, entry);
          }
        }

        let best: { r: number; g: number; b: number; n: number } | null = null;
        for (const entry of counts.values()) {
          if (!best || entry.n > best.n) best = entry;
        }
        if (!best || best.n === 0) return resolve(null);
        const avgR = Math.round(best.r / best.n);
        const avgG = Math.round(best.g / best.n);
        const avgB = Math.round(best.b / best.n);
        const luminance = (0.299 * avgR + 0.587 * avgG + 0.114 * avgB) / 255;
        resolve({ css: `rgb(${avgR}, ${avgG}, ${avgB})`, isLight: luminance > 0.62 });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = `/api/link-preview/image?url=${encodeURIComponent(src)}`;
  });
}

const WebsiteStackCard: React.FC<{
  item: PortfolioWorkItem;
  idx: number;
  tokens: PresetSurfaceTokens;
  onSelect: (el: HTMLElement) => void;
}> = ({ item, idx, tokens, onSelect }) => {
  const reduced = useReducedMotion();
  const [matchedBg, setMatchedBg] = useState<SampledBg | null>(null);
  const { data: preview } = useLinkPreview(item.mediaUrl, true);

  const rawThumb = item.thumbnailUrl || preview?.image || preview?.favicon || '';
  const proxiedThumb = rawThumb ? `/api/link-preview/image?url=${encodeURIComponent(rawThumb)}` : '';

  useEffect(() => {
    let active = true;
    if (rawThumb) {
      void sampleEdgeColorFromImage(rawThumb).then((sampled) => {
        if (!active) return;
        if (sampled) {
          setMatchedBg(sampled);
        } else if (preview?.themeColor) {
          setMatchedBg({ css: preview.themeColor, isLight: false });
        }
      });
    } else if (preview?.themeColor) {
      setMatchedBg({ css: preview.themeColor, isLight: false });
    }
    return () => {
      active = false;
    };
  }, [preview?.themeColor, rawThumb]);

  const cardBg =
    matchedBg?.css ||
    `linear-gradient(180deg, ${tokens.surface} 0%, ${tokens.raised} 100%)`;

  const titleColor = matchedBg?.isLight ? '#111111' : '#FFFFFF';

  return (
    <motion.button
      type="button"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.2, delay: reduced ? 0 : Math.min(idx * 0.04, 0.2) }}
      onClick={(e) => onSelect(e.currentTarget)}
      aria-label={`Inspect ${item.title}`}
      className="group relative w-full h-[210px] sm:h-[250px] shrink-0 snap-start rounded-[22px] overflow-hidden text-left border-0 p-0 cursor-pointer block shadow-[0_10px_28px_-10px_rgba(17,17,17,0.16)] transition-colors duration-300"
      style={{ background: cardBg }}
    >
      {proxiedThumb && (
        <div className="absolute inset-0 flex items-center justify-center p-6 overflow-hidden">
          {!matchedBg && (
            <img
              src={proxiedThumb}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover scale-[1.8] blur-3xl opacity-80 pointer-events-none"
            />
          )}
          <img
            src={proxiedThumb}
            alt={item.title}
            loading={idx < 2 ? 'eager' : 'lazy'}
            decoding="async"
            className="relative z-[1] max-h-36 sm:max-h-[168px] max-w-full w-auto h-auto object-contain transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </div>
      )}

      {!matchedBg && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(17,17,17,0) 45%, rgba(17,17,17,0.52) 100%)',
          }}
        />
      )}

      {item.featured && (
        <span
          className="absolute top-3.5 left-4 z-10 px-3 py-1 rounded-full text-[11px] font-semibold"
          style={{
            backgroundColor: 'rgba(255,255,255,0.92)',
            color: '#111111',
            backdropFilter: 'blur(8px)',
          }}
        >
          Featured
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 z-10 px-6 pb-5 pt-8 flex items-end justify-between gap-4">
        <h3
          className="text-base sm:text-lg font-medium tracking-tight line-clamp-1"
          style={{ color: titleColor }}
        >
          {item.title}
        </h3>
      </div>
    </motion.button>
  );
};

/**
 * Full-width stacked website banner cards capped at 2 visible rows with smooth vertical scrolling.
 */
export const PortfolioWebsiteStack: React.FC<PortfolioWebsiteStackProps> = ({
  items,
  tokens,
  onSelectWork,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [atTop, setAtTop] = useState(true);
  const [atBottom, setAtBottom] = useState(false);
  const hasOverflow = items.length > 2;

  const handleScrollCheck = () => {
    const el = scrollRef.current;
    if (!el) return;
    setAtTop(el.scrollTop <= 8);
    setAtBottom(el.scrollTop + el.clientHeight >= el.scrollHeight - 12);
  };

  const handleStepScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (atBottom) {
      el.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      el.scrollBy({ top: 266, behavior: 'smooth' });
    }
  };

  const scrollMask = hasOverflow
    ? atTop
      ? 'linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%)'
      : atBottom
        ? 'linear-gradient(to bottom, transparent 0%, #000 10%, #000 100%)'
        : 'linear-gradient(to bottom, transparent 0%, #000 10%, #000 84%, transparent 100%)'
    : undefined;

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        onScroll={handleScrollCheck}
        style={
          scrollMask
            ? { maskImage: scrollMask, WebkitMaskImage: scrollMask }
            : undefined
        }
        className={`space-y-4 ${
          hasOverflow
            ? 'cf-no-scrollbar max-h-[456px] sm:max-h-[536px] overflow-y-auto snap-y snap-mandatory pb-5'
            : ''
        }`}
      >
        {items.map((item, idx) => (
          <WebsiteStackCard
            key={item.id}
            item={item}
            idx={idx}
            tokens={tokens}
            onSelect={(el) => onSelectWork(idx, el)}
          />
        ))}
      </div>

      {hasOverflow && (
        <button
          type="button"
          onClick={handleStepScroll}
          aria-label={atBottom ? 'Scroll back to top' : 'Scroll down to see more websites'}
          title={atBottom ? 'Back to top' : 'See more websites'}
          className="hidden lg:flex items-center justify-center w-9 h-9 rounded-full absolute -right-12 top-1/2 -translate-y-1/2 border cursor-pointer transition-transform hover:scale-105"
          style={{
            color: tokens.text,
            backgroundColor: tokens.surface,
            borderColor: tokens.border,
          }}
        >
          {atBottom ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
        </button>
      )}
    </div>
  );
};

export default PortfolioWebsiteStack;
