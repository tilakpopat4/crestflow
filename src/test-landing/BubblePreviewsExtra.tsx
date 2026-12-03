import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Play } from 'lucide-react';
import { useActiveInViewport } from './animationCache';
import { CrestFlowHubMark } from './CrestFlowHubMark';
import iconDriveUrl from './icons/icon-drive.png';
import iconGmailUrl from './icons/icon-gmail.png';
import iconQrUrl from './icons/icon-qr.png';
import iconCardsUrl from './icons/icon-cards.png';

const PORTFOLIO_REELS = [
  { title: 'Diwali Campaign Film', brand: 'Arora & Co. Skincare', duration: '01:24', progress: 0.86 },
  { title: 'Bengaluru Roast Promo', brand: 'DailyDose Roasters', duration: '00:48', progress: 0.64 },
  { title: 'Monsoon Lookbook Cut', brand: 'Knit & Katha · Jaipur', duration: '02:15', progress: 0.92 },
] as const;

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
 * Bubble 3 preview: Personalized Indian creator portfolio portal highlighting
 * active campaign cuts inside borderless Apple-glass surfaces with GPU progress scrub.
 */
export const PersonalizedPortfolioPreview: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isActive = useActiveInViewport(containerRef);
  const reduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (reduced || !isActive) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % PORTFOLIO_REELS.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [reduced, isActive]);

  const currentReel = PORTFOLIO_REELS[activeIdx];

  return (
    <div ref={containerRef} className="relative flex h-full w-full items-center justify-center px-5 pb-5 pt-1 font-sans">
      <div className="lt-glass-tile w-full rounded-[15px] p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-medium text-[#52525B]">
            crestflow.space/@rohandeshmukh
          </span>
          <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[9.5px] font-semibold text-[#FFFFFF]">
            Live Portal
          </span>
        </div>

        {/* Highlighted dark glass showreel scrub bar */}
        <div className="mb-2.5 rounded-[11px] bg-[#141417] px-3 py-2.5 text-[#FFFFFF]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF]/15">
                <Play className="h-2.5 w-2.5 fill-current text-[#FFFFFF]" aria-hidden="true" />
              </span>
              <span className="truncate text-[11.5px] font-semibold">{currentReel.title}</span>
            </div>
            <span className="shrink-0 text-[10.5px] tabular-nums text-[#FFFFFF]/70">
              {currentReel.duration}
            </span>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#FFFFFF]/15">
            <div
              className="h-full origin-left rounded-full bg-[#FFFFFF]"
              style={{
                transform: `scaleX(${currentReel.progress})`,
                transition: reduced ? 'none' : 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          </div>
        </div>

        {/* Clean borderless glass reel queue */}
        <div className="space-y-1.5">
          {PORTFOLIO_REELS.map((reel, idx) => {
            const active = idx === activeIdx;
            return (
              <div
                key={reel.title}
                className="flex items-center justify-between gap-2 rounded-[9px] px-2.5 py-1.5"
                style={{
                  backgroundColor: active ? 'rgba(17, 17, 17, 0.055)' : 'rgba(255, 255, 255, 0.45)',
                  transition: reduced ? 'none' : 'background-color 280ms ease',
                }}
              >
                <span className="truncate text-[11px] font-medium text-[#27272A]">
                  {reel.title}
                </span>
                <span className="shrink-0 text-[10px] text-[#71717A]">{reel.brand}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/**
 * Bubble 4 preview: Tool Integrations connecting CrestFlow hub to 4 labeled real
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
      className="relative flex h-full w-full items-center justify-center px-5 pb-9 pt-2 font-sans [mask-image:linear-gradient(to_top,transparent_2%,#000_26%)]"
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
                className={`lt-glass-tile flex h-[34px] w-full items-center gap-2 rounded-full px-2.5 transition-transform duration-300 ${
                  lit ? 'scale-[1.03]' : ''
                }`}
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
                <span className="truncate text-[11px] font-medium text-[#3F3F46]">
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
