import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Play, Star } from 'lucide-react';
import { useActiveInViewport } from './animationCache';
import { CrestFlowHubMark } from './CrestFlowHubMark';
import iconDriveUrl from './icons/icon-drive.png';
import iconGmailUrl from './icons/icon-gmail.png';
import iconQrUrl from './icons/icon-qr.png';
import iconCardsUrl from './icons/icon-cards.png';

const PORTFOLIO_REELS = [
  { title: 'Brand Launch Cut', duration: '01:24', progress: 0.85 },
  { title: 'Creator Docuseries', duration: '03:10', progress: 0.62 },
  { title: 'Product Reveal', duration: '00:48', progress: 0.94 },
];

const HEATMAP_CELLS = [0, 1, 2, 1, 3, 4, 2, 1, 2, 4, 3, 2, 1, 3];
const HEAT_SHADES = ['bg-[#F4F4F5]', 'bg-[#E4E4E7]', 'bg-[#D4D4D8]', 'bg-[#A1A1AA]', 'bg-[#71717A]'];

const BEAM_PATHS = [
  'M 0 82 C 74 82, 110 17, 200 17',
  'M 0 82 C 80 82, 114 60.3, 200 60.3',
  'M 0 82 C 80 82, 114 103.7, 200 103.7',
  'M 0 82 C 74 82, 110 147, 200 147',
];

const INTEGRATIONS = [
  { iconSrc: iconDriveUrl, label: 'Google Drive' },
  { iconSrc: iconGmailUrl, label: 'Gmail' },
  { iconSrc: iconQrUrl, label: 'UPI QR' },
  { iconSrc: iconCardsUrl, label: 'Razorpay' },
];

/**
 * Bubble 3 preview: Personalized Portfolio featuring Corbel-style gliding segmented
 * toggle (Intake | Samples), Drive sample reels with progress lines, and activity heatmap.
 */
export const PersonalizedPortfolioPreview: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isActive = useActiveInViewport(containerRef);
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduced || !isActive) return;
    const timer = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [reduced, isActive]);

  const activeIdx = tick % PORTFOLIO_REELS.length;
  const activeTab = tick % 2 === 0 ? 'Samples' : 'Intake';

  return (
    <div ref={containerRef} className="relative flex h-full w-full items-center justify-center px-5 pb-4 pt-2">
      <div
        className="w-full rounded-[12px] border border-[#E4E4E7] bg-[#FFFFFF] p-3"
        style={{ boxShadow: 'var(--lt-shadow-sm)' }}
      >
        {/* Top bar: handle + Corbel sliding Segmented pill */}
        <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[#E4E4E7] pb-2">
          <span className="lt-font-sub truncate text-[11px] font-medium text-[#71717A]">
            crestflow.space/@aarav
          </span>

          <div
            aria-hidden="true"
            className="relative grid grid-cols-2 rounded-full bg-[#F4F4F5] p-[2px]"
          >
            <motion.span
              className="absolute inset-y-[2px] left-[2px] w-[calc(50%-2px)] rounded-full bg-[#FFFFFF] shadow-2xs"
              initial={false}
              animate={{ x: activeTab === 'Samples' ? '100%' : '0%' }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
            <span
              className={`lt-font-sub relative z-10 px-2 py-0.5 text-center text-[10px] font-medium transition-colors ${
                activeTab === 'Intake' ? 'text-[#27272A]' : 'text-[#71717A]'
              }`}
            >
              Intake
            </span>
            <span
              className={`lt-font-sub relative z-10 px-2 py-0.5 text-center text-[10px] font-medium transition-colors ${
                activeTab === 'Samples' ? 'text-[#27272A]' : 'text-[#71717A]'
              }`}
            >
              Samples
            </span>
          </div>
        </div>

        {/* Sample Drive cuts */}
        <div className="space-y-1.5">
          {PORTFOLIO_REELS.map((reel, idx) => {
            const active = idx === activeIdx;
            return (
              <div
                key={reel.title}
                className={`rounded-[8px] border px-2.5 py-1.5 transition-colors duration-300 ${
                  active ? 'border-[#D4D4D8] bg-[#F4F4F5]' : 'border-[#E4E4E7] bg-[#FFFFFF]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] transition-colors duration-300 ${
                        active ? 'bg-[#E4E4E7] text-[#3F3F46]' : 'bg-[#F7F7F8] text-[#71717A]'
                      }`}
                    >
                      <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    </span>
                    <span className="lt-font-sub truncate text-[12px] font-medium text-[#27272A]">
                      {reel.title}
                    </span>
                  </div>
                  <span className="lt-font-sub shrink-0 text-[11px] tabular-nums text-[#71717A]">
                    {reel.duration}
                  </span>
                </div>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#E4E4E7]/80">
                  <div
                    className={`h-full origin-left rounded-full transition-colors duration-300 ${
                      active ? 'bg-[#71717A]' : 'bg-[#D4D4D8]'
                    }`}
                    style={{ transform: `scaleX(${reel.progress})` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom monochrome heatmap strip + rating */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E4E4E7] pt-2">
          <div className="grid grid-cols-7 gap-1" aria-hidden="true">
            {HEATMAP_CELLS.map((level, i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-[2px] ${HEAT_SHADES[level]}`}
              />
            ))}
          </div>
          <span className="lt-font-sub inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-[#F7F7F8] px-2 py-0.5 text-[10px] font-medium text-[#52525B]">
            <Star className="h-2.5 w-2.5 fill-[#71717A] text-[#71717A]" aria-hidden="true" />
            4.9 · 12 reviews
          </span>
        </div>
      </div>
    </div>
  );
};

/**
 * Bubble 4 preview: Tool Integrations connecting CrestFlow hub to 5 labeled real
 * product integrations with Corbel-inspired live ping dot arrival indicators.
 */
export const ToolIntegrationsPreview: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isActive = useActiveInViewport(containerRef);
  const reduced = useReducedMotion();
  const [pulseIdx, setPulseIdx] = useState(0);

  useEffect(() => {
    if (reduced || !isActive) return;
    const timer = window.setInterval(() => {
      setPulseIdx((prev) => (prev + 1) % INTEGRATIONS.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [reduced, isActive]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative flex h-full w-full items-center justify-center px-5 pb-9 pt-2 [mask-image:linear-gradient(to_top,transparent_2%,#000_26%)]"
    >
      <div className="relative flex h-[164px] w-full items-center justify-between">
        <svg
          viewBox="0 0 200 164"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-y-0 left-12 right-[130px] h-full w-[calc(100%-178px)]"
          fill="none"
        >
          {BEAM_PATHS.map((d, idx) => (
            <g key={idx}>
              <path d={d} stroke="#E4E4E7" strokeWidth="1.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              <path
                d={d}
                stroke="#71717A"
                strokeWidth="1.65"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="lt-beam-path"
                style={{ animationDelay: `${idx * 0.42}s` }}
              />
            </g>
          ))}
        </svg>

        <CrestFlowHubMark className="h-12 w-12" />

        <div className="relative z-10 flex h-full w-[130px] flex-col justify-between">
          {INTEGRATIONS.map(({ iconSrc, label }, idx) => {
            const lit = idx === pulseIdx;
            return (
              <div
                key={label}
                className={`flex h-[34px] w-full items-center gap-2 rounded-full border px-2.5 transition-colors duration-300 ${
                  lit ? 'border-[#A1A1AA] bg-[#F4F4F5]' : 'border-[#E4E4E7] bg-[#FFFFFF]'
                }`}
                style={{ boxShadow: 'var(--lt-shadow-sm)' }}
              >
                <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                      lit ? 'bg-[#52525B] lt-ping-ring' : 'bg-[#D4D4D8]'
                    }`}
                  />
                </span>
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                  <img
                    src={iconSrc}
                    alt=""
                    className={`h-3.5 w-3.5 object-contain transition-opacity duration-300 ${
                      lit ? 'opacity-90' : 'opacity-65'
                    }`}
                  />
                </span>
                <span className="lt-font-sub text-[10.5px] font-medium whitespace-nowrap text-[#3F3F46]">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
