import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown } from 'lucide-react';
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
  isTrailingFade: boolean;
  tokens: PresetSurfaceTokens;
  onSelect: (el: HTMLElement) => void;
}> = ({ item, idx, isTrailingFade, tokens, onSelect }) => {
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
      className="group relative w-full h-[210px] sm:h-[250px] rounded-[22px] overflow-hidden text-left border-0 p-0 cursor-pointer block shadow-[0_10px_28px_-10px_rgba(17,17,17,0.16)] transition-colors duration-300"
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

      {isTrailingFade && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(17,17,17,0.18) 58%, rgba(255,255,255,0.92) 100%)',
          }}
        />
      )}

      {!matchedBg && !isTrailingFade && (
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
 * Full-width stacked website banner cards with adaptive color matching.
 */
export const PortfolioWebsiteStack: React.FC<PortfolioWebsiteStackProps> = ({
  items,
  tokens,
  onSelectWork,
}) => {
  return (
    <div className="relative">
      <div className="space-y-4">
        {items.map((item, idx) => (
          <WebsiteStackCard
            key={item.id}
            item={item}
            idx={idx}
            isTrailingFade={items.length > 1 && idx === items.length - 1}
            tokens={tokens}
            onSelect={(el) => onSelectWork(idx, el)}
          />
        ))}
      </div>

      {items.length > 1 && (
        <div
          className="hidden lg:flex items-center justify-center w-8 h-8 rounded-full absolute -right-12 bottom-1/3"
          style={{ color: tokens.text }}
          aria-hidden="true"
        >
          <ArrowDown size={16} />
        </div>
      )}
    </div>
  );
};

export default PortfolioWebsiteStack;
