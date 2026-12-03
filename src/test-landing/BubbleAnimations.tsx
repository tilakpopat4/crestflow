import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { CheckCircle2, Clock } from 'lucide-react';
import { useActiveInViewport } from './animationCache';

export { PersonalizedPortfolioPreview, ToolIntegrationsPreview } from './BubblePreviewsExtra';

const INDIAN_CLIENTS = [
  { id: 'c1', initials: 'RD', name: 'Arora & Co. Skincare', lead: 'Rohan Deshmukh · Mumbai', stage: 'Cut v3 · Ready', progress: 0.86 },
  { id: 'c2', initials: 'KS', name: 'Kavya Sharma Official', lead: 'YouTube & Reels · Delhi', stage: 'Rev 1/2 · Approved', progress: 0.72 },
  { id: 'c3', initials: 'VV', name: 'Vana & Veda Botanicals', lead: 'Brand Film · Bengaluru', stage: '4 Reels · Delivered', progress: 0.96 },
  { id: 'c4', initials: 'DD', name: 'DailyDose Roasters', lead: 'Ad Sprint · Chennai', stage: 'Brief Locked', progress: 0.54 },
] as const;

const INVOICE_RECORDS = [
  { id: 'i1', code: 'INV-043', client: 'DailyDose Roasters · Chennai', amount: '₹12,000', status: 'Pending UPI', paid: false },
  { id: 'i2', code: 'INV-042', client: 'Vana & Veda · Bengaluru', amount: '₹24,500', status: 'Paid · UPI', paid: true },
  { id: 'i3', code: 'INV-041', client: 'ZingFit Nutrition · Gurugram', amount: '₹18,800', status: 'Paid · UPI', paid: true },
  { id: 'i4', code: 'INV-040', client: 'Arora & Co. · Mumbai', amount: '₹32,000', status: 'Paid · UPI', paid: true },
] as const;

const STACK_OFFSETS = [
  { y: 0, scale: 1, opacity: 1, z: 30 },
  { y: 14, scale: 0.95, opacity: 0.88, z: 20 },
  { y: 26, scale: 0.9, opacity: 0.68, z: 10 },
  { y: -16, scale: 0.96, opacity: 0, z: 5 },
] as const;

/**
 * Bubble 1 preview: Calm Apple-glass depth stack cycling authentic Indian creator
 * clients forward via pure GPU transform + opacity (zero bleed-through or layout thrash).
 */
export const ClientsManagementPreview: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isActive = useActiveInViewport(containerRef);
  const reduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (reduced || !isActive) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % INDIAN_CLIENTS.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [reduced, isActive]);

  const upNext = INDIAN_CLIENTS[(activeIdx + 1) % INDIAN_CLIENTS.length];

  return (
    <div ref={containerRef} className="relative flex h-full w-full flex-col justify-center gap-3 px-5 pb-5 pt-2 font-sans">
      <div className="relative h-[126px] w-full">
        {INDIAN_CLIENTS.map((client, idx) => {
          const slot = (idx - activeIdx + INDIAN_CLIENTS.length) % INDIAN_CLIENTS.length;
          const pose = STACK_OFFSETS[slot];
          const isFront = slot === 0;
          return (
            <figure
              key={client.id}
              aria-hidden={!isFront}
              className="lt-glass-tile font-sans absolute inset-x-0 top-0 h-[96px] rounded-[15px] bg-[#FFFFFF] p-3.5"
              style={{
                zIndex: pose.z,
                opacity: pose.opacity,
                transform: `translate3d(0, ${pose.y}px, 0) scale(${pose.scale})`,
                transformOrigin: 'center bottom',
                transition: reduced
                  ? 'none'
                  : 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease-out',
                pointerEvents: 'none',
              }}
            >
              <div className={isFront ? 'opacity-100 transition-opacity duration-200' : 'opacity-0'}>
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#111111]/[0.06] text-[11px] font-semibold text-[#111111]">
                      {client.initials}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-[#111111]">
                        {client.name}
                      </div>
                      <div className="truncate text-[10.5px] text-[#71717A]">
                        {client.lead}
                      </div>
                    </div>
                  </div>
                  <span className="lt-glass-pill shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-medium text-[#3F3F46]">
                    {client.stage}
                  </span>
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#111111]/[0.07]">
                  <div
                    className="h-full origin-left rounded-full bg-[#27272A]"
                    style={{
                      transform: `scaleX(${client.progress})`,
                      transition: reduced ? 'none' : 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                </div>
              </div>
            </figure>
          );
        })}
      </div>

      {/* Subtle borderless queue indicator below deck */}
      <div className="lt-glass-pill flex items-center justify-between rounded-[11px] px-3 py-2 text-[10.5px] text-[#52525B]">
        <span className="truncate">
          Up next: <span className="font-semibold text-[#111111]">{upNext.name}</span>
        </span>
        <span className="shrink-0 text-[#71717A]">{upNext.stage}</span>
      </div>
    </div>
  );
};

/**
 * Bubble 2 preview: Focused UPI receipt spotlight paired with calm secondary glass
 * rows cycling purely via opacity/transform (zero Framer layout FLIP overhead).
 */
export const InvoiceManagementPreview: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isActive = useActiveInViewport(containerRef);
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduced || !isActive) return;
    const timer = window.setInterval(() => {
      setTick((prev) => (prev + 1) % INVOICE_RECORDS.length);
    }, 2700);
    return () => window.clearInterval(timer);
  }, [reduced, isActive]);

  const featured = INVOICE_RECORDS[tick];
  const secondaryA = INVOICE_RECORDS[(tick + 1) % INVOICE_RECORDS.length];
  const secondaryB = INVOICE_RECORDS[(tick + 2) % INVOICE_RECORDS.length];

  return (
    <div ref={containerRef} className="relative flex h-full w-full flex-col justify-center gap-2.5 px-5 pb-5 pt-1 font-sans">
      {/* Focused active invoice card */}
      <div
        key={featured.id}
        className="lt-glass-tile rounded-[15px] p-3.5"
        style={{
          animation: reduced ? 'none' : 'lt-card-spotlight 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="lt-glass-pill flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#111111]"
            >
              {featured.paid ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[#111111]" />
              ) : (
                <Clock className="h-3.5 w-3.5 text-[#52525B]" />
              )}
            </span>
            <div className="min-w-0">
              <div className="truncate text-[12px] font-semibold text-[#111111]">
                {featured.code} · {featured.amount}
              </div>
              <div className="truncate text-[10.5px] text-[#71717A]">
                {featured.client}
              </div>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
              featured.paid
                ? 'bg-[#111111] text-[#FFFFFF]'
                : 'lt-hatch-gray text-[#3F3F46]'
            }`}
          >
            {featured.status}
          </span>
        </div>
      </div>

      {/* Calm secondary glass ledger rows */}
      <div className="space-y-1.5 opacity-80 [mask-image:linear-gradient(to_top,transparent_0%,#000_65%)]">
        {[secondaryA, secondaryB].map((item) => (
          <div
            key={item.id}
            className="lt-glass-pill flex items-center justify-between rounded-[11px] px-3 py-2 text-[11px]"
          >
            <span className="truncate font-medium text-[#3F3F46]">{item.client}</span>
            <span className="shrink-0 font-semibold tabular-nums text-[#52525B]">{item.amount}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
