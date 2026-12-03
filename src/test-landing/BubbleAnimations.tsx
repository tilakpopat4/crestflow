import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { CheckCircle2, Clock } from 'lucide-react';
import { useActiveInViewport } from './animationCache';

export { PersonalizedPortfolioPreview, ToolIntegrationsPreview } from './BubblePreviewsExtra';

const CLIENT_CARDS = [
  { id: 'c1', initials: 'AS', name: 'Aarav Studio', sub: 'APX · Retainer', progress: 0.82 },
  { id: 'c2', initials: 'NR', name: 'Nova Reels', sub: 'KAL · Cut v3', progress: 0.64 },
  { id: 'c3', initials: 'KF', name: 'Klara Films', sub: 'KLF · Brief OK', progress: 0.92 },
  { id: 'c4', initials: 'VC', name: 'Veloce Co', sub: 'VEL · Delivered', progress: 1.0 },
  { id: 'c5', initials: 'DM', name: 'Dusk Media', sub: 'DSK · Active', progress: 0.48 },
];

const CLIENT_STATUS_CHIPS = [
  { label: 'Rev 1/2 · Approved', hatched: false },
  { label: 'Pending Review', hatched: true },
  { label: 'Due 18 Dec', hatched: false },
  { label: 'Intake Link Ready', hatched: false },
  { label: 'Sub-clients · 4 Active', hatched: true },
];

const INVOICE_EVENTS = [
  { id: 'i1', code: 'INV-042', client: 'Studio Craft · -INR 500', amount: '24,500', status: 'Paid', paid: true },
  { id: 'i2', code: 'INV-043', client: 'Kala Roasters · UPI QR', amount: '12,000', status: 'Pending', paid: false },
  { id: 'i3', code: 'INV-041', client: 'Apex Fitness · 4 reels', amount: '18,800', status: 'Paid', paid: true },
  { id: 'i4', code: 'INV-040', client: 'Veloce Co · PDF Sent', amount: '32,000', status: 'Paid', paid: true },
];

/**
 * Bubble 1 preview: Dual counter-scrolling client cards (Fernly progress + sub-client tags)
 * above diagonal-hatched / solid deliverable status chips.
 */
export const ClientsManagementPreview: React.FC = () => {
  const cards = [...CLIENT_CARDS, ...CLIENT_CARDS];
  const chips = [...CLIENT_STATUS_CHIPS, ...CLIENT_STATUS_CHIPS];

  return (
    <div className="relative flex h-full w-full flex-col justify-center gap-3.5 overflow-hidden pb-6 pt-2 [mask-image:linear-gradient(to_right,transparent_0%,#000_10%,#000_90%,transparent_100%)]">
      {/* Row 1: client cards gliding left */}
      <div className="lt-marquee-track gap-3 pr-3">
        {cards.map((client, idx) => (
          <figure
            key={`${client.id}-${idx}`}
            aria-hidden={idx >= CLIENT_CARDS.length || undefined}
            className="w-40 shrink-0 rounded-[12px] border border-[#E4E4E7] bg-[#FFFFFF] p-3"
            style={{ boxShadow: 'var(--lt-shadow-sm)' }}
          >
            <div className="flex items-center gap-2">
              <span className="lt-font-sub flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E4E7] bg-[#F4F4F5] text-[10.5px] font-semibold text-[#52525B]">
                {client.initials}
              </span>
              <span className="lt-font-sub truncate text-[12px] font-medium text-[#27272A]">
                {client.name}
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
              <div
                className="h-full origin-left rounded-full bg-[#A1A1AA]"
                style={{ transform: `scaleX(${client.progress})` }}
              />
            </div>
            <span className="lt-font-sub mt-2 block truncate text-[10.5px] text-[#71717A]">
              {client.sub}
            </span>
          </figure>
        ))}
      </div>

      {/* Row 2: status pills gliding gently right */}
      <div className="lt-marquee-reverse gap-2.5 pr-2.5" aria-hidden="true">
        {chips.map((chip, idx) => (
          <span
            key={`${chip.label}-${idx}`}
            className={`lt-font-sub shrink-0 rounded-full px-3 py-1 text-[10.5px] font-medium whitespace-nowrap ${
              chip.hatched
                ? 'lt-hatch-gray text-[#52525B]'
                : 'border border-[#E4E4E7] bg-[#FFFFFF] text-[#52525B]'
            }`}
          >
            {chip.label}
          </span>
        ))}
      </div>
    </div>
  );
};

/**
 * Bubble 2 preview: Invoice Management combining Fernly/Corbel hatched revenue bars
 * with a travelling focus lens & floating stem badge above the live INR invoice queue.
 */
export const InvoiceManagementPreview: React.FC = () => {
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

  const ordered = [
    INVOICE_EVENTS[tick % INVOICE_EVENTS.length],
    INVOICE_EVENTS[(tick + 1) % INVOICE_EVENTS.length],
    INVOICE_EVENTS[(tick + 2) % INVOICE_EVENTS.length],
    INVOICE_EVENTS[(tick + 3) % INVOICE_EVENTS.length],
  ];

  return (
    <div ref={containerRef} className="relative flex h-full w-full flex-col justify-center px-5 pb-4 pt-1">
      {/* Cascading live INR invoice rows */}
      <div
        aria-live="off"
        className="relative flex flex-1 flex-col justify-center gap-2 overflow-hidden [mask-image:linear-gradient(to_top,transparent_2%,#000_62%)]"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {ordered.map((inv) => (
            <motion.div
              key={inv.id}
              layout
              initial={reduced ? false : { opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0, y: 10, scale: 0.97 }}
              transition={{
                duration: 0.42,
                ease: [0.22, 1, 0.36, 1],
                layout: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
              }}
              className="flex items-center justify-between rounded-[11px] border border-[#E4E4E7] bg-[#FFFFFF] px-3 py-2"
              style={{ boxShadow: 'var(--lt-shadow-sm)', willChange: 'transform, opacity' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#E4E4E7] bg-[#F7F7F8]"
                >
                  {inv.paid ? (
                    <CheckCircle2 className="h-3 w-3 text-[#52525B]" />
                  ) : (
                    <Clock className="h-3 w-3 text-[#71717A]" />
                  )}
                </span>
                <div className="min-w-0">
                  <span className="lt-font-sub block truncate text-[11px] font-semibold text-[#27272A]">
                    {inv.code}
                  </span>
                  <span className="lt-font-sub block truncate text-[9.5px] text-[#71717A]">
                    {inv.client}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="lt-font-sub text-[11px] font-medium tabular-nums text-[#3F3F46]">
                  INR {inv.amount}
                </span>
                <span
                  className={`lt-font-sub rounded-[7px] px-1.5 py-0.5 text-[9.5px] font-medium ${
                    inv.paid
                      ? 'border border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
                      : 'lt-hatch-gray text-[#52525B]'
                  }`}
                >
                  {inv.status}
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
