import React, { useEffect, useId, useRef } from 'react';
import gsap from 'gsap';

interface BookmarkRibbonProps {
  className?: string;
  /** Re-syncs the bookmark settle + sheen with the parent 90-degree page flip when ready. */
  active?: boolean;
}

/**
 * Tactile studio-white bookmark ribbon with GSAP page-flip follow-through,
 * gentle silk pendulum sway, and interactive hover sheen.
 */
export const BookmarkRibbon: React.FC<BookmarkRibbonProps> = ({
  className = '',
  active = true,
}) => {
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<SVGRectElement | null>(null);
  const uid = useId().replace(/:/g, '');
  const clipId = `cf-bm-clip-${uid}`;
  const bodyGradId = `cf-bm-body-${uid}`;
  const topShadeId = `cf-bm-top-${uid}`;
  const sheenGradId = `cf-bm-sheen-${uid}`;

  useEffect(() => {
    const ribbonEl = ribbonRef.current;
    const sheenEl = sheenRef.current;
    if (!ribbonEl || !active) return;

    let idleTween: gsap.core.Tween | null = null;
    let onEnter: (() => void) | null = null;
    let onLeave: (() => void) | null = null;
    const cardEl = ribbonEl.closest('[data-slot="profile-hover-card"]');

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Keep the ribbon visible on the card from frame 0 so it swings open with the 90deg page flip,
        // trailing slightly with silk inertia before snapping into place with an elastic settle.
        gsap.set(ribbonEl, {
          transformOrigin: '50% 0%',
          yPercent: 0,
          rotation: -6,
          scaleY: 0.94,
        });

        if (sheenEl) {
          gsap.set(sheenEl, { xPercent: -150, opacity: 0 });
        }

        const startIdleSway = () => {
          idleTween?.kill();
          idleTween = gsap.to(ribbonEl, {
            rotation: 1.15,
            y: 1.5,
            duration: 3.2,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: -1,
          });
        };

        const tl = gsap.timeline({
          onComplete: startIdleSway,
        });

        tl.to(ribbonEl, {
          rotation: 0,
          scaleY: 1,
          duration: 1.05,
          delay: 0.12,
          ease: 'elastic.out(1, 0.52)',
        });

        if (sheenEl) {
          tl.fromTo(
            sheenEl,
            { xPercent: -150, opacity: 0 },
            { xPercent: 165, opacity: 0.88, duration: 0.72, ease: 'power2.inOut' },
            0.38,
          );
        }

        onEnter = () => {
          idleTween?.pause();
          gsap.to(ribbonEl, {
            scaleY: 1.07,
            y: 2,
            rotation: -1.5,
            duration: 0.32,
            ease: 'power2.out',
            overwrite: 'auto',
          });
          if (sheenEl) {
            gsap.fromTo(
              sheenEl,
              { xPercent: -150, opacity: 0 },
              { xPercent: 165, opacity: 0.9, duration: 0.58, ease: 'power2.out', overwrite: 'auto' },
            );
          }
        };

        onLeave = () => {
          gsap.to(ribbonEl, {
            scaleY: 1,
            y: 0,
            rotation: 0,
            duration: 0.62,
            ease: 'elastic.out(1, 0.55)',
            overwrite: 'auto',
            onComplete: () => {
              idleTween?.play();
            },
          });
        };

        const target = cardEl || ribbonEl;
        target.addEventListener('pointerenter', onEnter);
        target.addEventListener('pointerleave', onLeave);
      });
    }, ribbonRef);

    return () => {
      const target = cardEl || ribbonEl;
      if (onEnter) target.removeEventListener('pointerenter', onEnter);
      if (onLeave) target.removeEventListener('pointerleave', onLeave);
      idleTween?.kill();
      ctx.revert();
    };
  }, [active]);

  return (
    <div
      ref={ribbonRef}
      aria-hidden="true"
      style={{
        willChange: 'transform',
        filter: 'drop-shadow(0 6px 12px rgba(0, 0, 0, 0.34))',
      }}
      className={`pointer-events-none select-none w-9 h-[52px] sm:w-10 sm:h-[58px] ${className}`}
    >
      <svg
        viewBox="0 0 40 58"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full block"
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M0 0 H40 V58 L20 43 L0 58 Z" />
          </clipPath>
          <linearGradient id={bodyGradId} x1="20" y1="0" x2="20" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="68%" stopColor="#F5F5F7" />
            <stop offset="100%" stopColor="#E6E6EB" />
          </linearGradient>
          <linearGradient id={topShadeId} x1="20" y1="0" x2="20" y2="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0B0B0E" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0B0B0E" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={sheenGradId} x1="0" y1="0" x2="1" y2="0.35">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* Base silk ribbon body */}
          <path d="M0 0 H40 V58 L20 43 L0 58 Z" fill={`url(#${bodyGradId})`} />

          {/* Subtle tuck shadow where ribbon emerges from top card rim */}
          <rect x="0" y="0" width="40" height="10" fill={`url(#${topShadeId})`} />

          {/* Crisp inner edge highlight */}
          <path
            d="M0.6 0 V56.8 L20 42.2 L39.4 56.8 V0"
            stroke="#FFFFFF"
            strokeOpacity="0.85"
            strokeWidth="1.2"
            fill="none"
          />

          {/* GSAP-animated specular sheen band */}
          <rect
            ref={sheenRef}
            x="-12"
            y="-4"
            width="28"
            height="68"
            transform="skewX(-18)"
            fill={`url(#${sheenGradId})`}
          />
        </g>
      </svg>
    </div>
  );
};
