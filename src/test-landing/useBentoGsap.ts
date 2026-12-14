import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

export type BentoTileKey = 'clients' | 'invoice' | 'portfolio' | 'integrations';

function addClientsHoverSnap(tl: gsap.core.Timeline, q: gsap.utils.SelectorFunc): void {
  tl.to(q('.lt-clients-avatar-top'), { y: -10, rotation: 6, svgOrigin: '155 40', duration: 0.32, ease: 'power3.out' }, 0)
    .to(q('.lt-clients-avatar-left'), { x: -6, y: -9, rotation: -7, svgOrigin: '96 112', duration: 0.32, ease: 'power3.out' }, 0.02)
    .to(q('.lt-clients-list'), { x: 7, y: -9, rotation: 5, svgOrigin: '228 63', duration: 0.32, ease: 'power3.out' }, 0.03)
    .to(q('.lt-clients-gear'), { rotation: 75, svgOrigin: '133 149', duration: 0.35, ease: 'power3.out' }, 0)
    .fromTo(q('.lt-clients-steam'), { y: 2, opacity: 0.35 }, { y: -7, opacity: 0.95, duration: 0.3, ease: 'power2.out' }, 0.02)
    .to(q('.lt-clients-plant'), { rotation: -8, svgOrigin: '247 178', duration: 0.32, ease: 'power3.out' }, 0.02);
}

function addInvoiceHoverSnap(tl: gsap.core.Timeline, q: gsap.utils.SelectorFunc): void {
  tl.to(q('.lt-inv-slip'), { y: -38, duration: 0.3, ease: 'power3.out' }, 0)
    .to(q('.lt-inv-front, .lt-inv-back'), { y: 3, duration: 0.28, ease: 'power2.out' }, 0)
    .to(q('.lt-inv-shadow'), { scaleX: 1.05, scaleY: 1.06, opacity: 1, svgOrigin: '130 217', duration: 0.28, ease: 'power2.out' }, 0)
    .fromTo(q('.lt-inv-draw'), { drawSVG: '0%' }, { drawSVG: '100%', stagger: 0.035, duration: 0.18, ease: 'power2.out' }, 0.08)
    .fromTo(q('.lt-inv-draw-check'), { drawSVG: '0%' }, { drawSVG: '100%', stagger: 0.04, duration: 0.16, ease: 'power2.out' }, 0.18);
}

function addPortfolioHoverSnap(tl: gsap.core.Timeline, q: gsap.utils.SelectorFunc): void {
  tl.to(q('.lt-port-sheet-mid'), { y: -32, duration: 0.3, ease: 'power3.out' }, 0)
    .to(q('.lt-port-sheet-left'), { x: -14, y: -26, rotation: -9, svgOrigin: '98 118', duration: 0.32, ease: 'power3.out' }, 0.02)
    .to(q('.lt-port-sheet-right'), { x: 14, y: -26, rotation: 9, svgOrigin: '162 118', duration: 0.32, ease: 'power3.out' }, 0.03)
    .to(q('.lt-port-front'), { y: 3, duration: 0.28, ease: 'power2.out' }, 0)
    .to(q('.lt-port-shadow'), { scaleX: 1.05, scaleY: 1.06, opacity: 1, svgOrigin: '130 215', duration: 0.28, ease: 'power2.out' }, 0);
}

function addIntegrationsHoverSnap(tl: gsap.core.Timeline, q: gsap.utils.SelectorFunc): void {
  tl.to(q('.lt-int-drive'), { y: -14, rotation: 9, svgOrigin: '86 88', duration: 0.32, ease: 'power3.out' }, 0)
    .to(q('.lt-int-whatsapp'), { y: -11, rotation: 3.5, svgOrigin: '180 163', duration: 0.32, ease: 'power3.out' }, 0.02)
    .to(q('.lt-int-gmail'), { y: -15, rotation: -8.5, svgOrigin: '275 103', duration: 0.32, ease: 'power3.out' }, 0.03)
    .to(q('.lt-int-shadow-drive'), { scaleX: 0.88, scaleY: 0.86, opacity: 0.65, svgOrigin: '86 222', duration: 0.32, ease: 'power3.out' }, 0)
    .to(q('.lt-int-shadow-whatsapp'), { scaleX: 0.88, scaleY: 0.86, opacity: 0.65, svgOrigin: '180 222', duration: 0.32, ease: 'power3.out' }, 0.02)
    .to(q('.lt-int-shadow-gmail'), { scaleX: 0.88, scaleY: 0.86, opacity: 0.65, svgOrigin: '275 222', duration: 0.32, ease: 'power3.out' }, 0.03);
}

const TILE_SNAP_BUILDERS: Record<BentoTileKey, (tl: gsap.core.Timeline, q: gsap.utils.SelectorFunc) => void> = {
  clients: addClientsHoverSnap,
  invoice: addInvoiceHoverSnap,
  portfolio: addPortfolioHoverSnap,
  integrations: addIntegrationsHoverSnap,
};

/**
 * Builds one unified, interruptible, reversible GSAP timeline per Bento card.
 * Completely stationary at rest; hovering fires an ultra-snappy (~0.35s) vector snap that
 * hands off cleanly into the enlarged white Spectral editorial details sheet, and smoothly
 * reverses back to resting pose at accelerated speed on pointer leave.
 */
export function useBentoHoverReveal(
  cardRef: RefObject<HTMLElement | null>,
  tileKey: BentoTileKey,
  isOpen: boolean
): void {
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const reducedMotionRef = useRef(false);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    reducedMotionRef.current =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(card);
      const tl = gsap.timeline({ paused: true, defaults: { overwrite: 'auto' } });

      if (reducedMotionRef.current) {
        gsap.set(q('.lt-inv-draw, .lt-inv-draw-check, .lt-port-draw-curve, .lt-port-draw-arrow'), {
          drawSVG: '100%',
        });
      } else {
        gsap.set(q('.lt-port-draw-curve, .lt-port-draw-arrow'), { drawSVG: '100%' });
        tl.to(card, { y: -8, scale: 1.06, duration: 0.26, ease: 'power3.out' }, 0);
        TILE_SNAP_BUILDERS[tileKey](tl, q);
      }

      const handoffAt = reducedMotionRef.current ? 0 : 0.26;

      tl.to(q('.lt-card-hover-shadow'), { opacity: 1, duration: 0.22, ease: 'power2.out' }, 0)
        .to(q('.lt-card-surface'), { opacity: 1, duration: 0.14, ease: 'power2.out' }, handoffAt)
        .to(q('.lt-preview-stage'), { y: 6, scale: 0.98, opacity: 0, duration: 0.15, ease: 'power2.out' }, handoffAt)
        .to(q('.lt-reveal-sheet'), { opacity: 1, duration: 0.15, ease: 'power2.out' }, handoffAt + 0.02)
        .fromTo(
          q('.lt-reveal-rule'),
          { scaleX: 0 },
          { scaleX: 1, duration: 0.24, ease: 'power2.out', transformOrigin: 'left center' },
          handoffAt + 0.03
        )
        .fromTo(
          q('.lt-reveal-line'),
          { y: 4, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.26, stagger: 0.045, ease: 'power2.out' },
          handoffAt + 0.05
        )
        .fromTo(
          q('.lt-accent-underline'),
          { backgroundSize: '0% 2px' },
          { backgroundSize: '100% 2px', duration: 0.3, stagger: 0.04, ease: 'power2.out' },
          handoffAt + 0.12
        );

      tlRef.current = tl;
    }, card);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, [cardRef, tileKey]);

  useEffect(() => {
    const tl = tlRef.current;
    const card = cardRef.current;
    if (!tl || !card) return;
    if (reducedMotionRef.current) {
      tl.progress(isOpen ? 1 : 0).pause();
      return;
    }
    const q = gsap.utils.selector(card);
    if (isOpen) {
      if (tileKey === 'portfolio') {
        gsap.fromTo(
          q('.lt-port-draw-curve'),
          { drawSVG: '0%' },
          { drawSVG: '100%', duration: 0.22, ease: 'power2.out', overwrite: 'auto' }
        );
        gsap.fromTo(
          q('.lt-port-draw-arrow'),
          { drawSVG: '0%' },
          { drawSVG: '100%', duration: 0.14, delay: 0.16, ease: 'power2.out', overwrite: 'auto' }
        );
      }
      tl.timeScale(1).play();
    } else {
      if (tileKey === 'portfolio') {
        gsap.set(q('.lt-port-draw-curve, .lt-port-draw-arrow'), { drawSVG: '100%', overwrite: 'auto' });
      }
      tl.timeScale(1.45).reverse();
    }
  }, [isOpen, cardRef, tileKey]);
}
