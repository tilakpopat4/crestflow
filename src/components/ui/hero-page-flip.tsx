import React, { useEffect, useRef, useState } from 'react';
import HTMLFlipBook from 'react-pageflip';
import { useReducedMotion } from 'motion/react';
import { ProfileHoverCard } from './profile-hover-card';

interface HeroPageFlipProps {
  name: string;
  image: string;
  dark?: boolean;
  /** Delays the automatic opening page-flip until any full-screen intro buffer finishes. */
  active?: boolean;
  className?: string;
}

const FlipPage = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, className = '', style, ...rest }, ref) => (
    <div ref={ref} className={`w-full h-full ${className}`} style={style} {...rest}>
      {children}
    </div>
  ),
);
FlipPage.displayName = 'FlipPage';

/**
 * Wraps the hero portrait in Nodlik's `react-pageflip` (StPageFlip) book stage:
 * opens from a dark studio cover into the portrait + GSAP bookmark ribbon,
 * while preserving interactive corner-curl physics and left-edge flush framing.
 */
export const HeroPageFlip: React.FC<HeroPageFlipProps> = ({
  name,
  image,
  dark = true,
  active = true,
  className = '',
}) => {
  const reduced = useReducedMotion();
  const bookRef = useRef<any>(null);
  const [initialized, setInitialized] = useState(false);
  const [flippedToPortrait, setFlippedToPortrait] = useState(() => Boolean(reduced));
  const hasAutoFlippedRef = useRef(false);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  useEffect(() => {
    if (reduced) {
      setFlippedToPortrait(true);
      return;
    }
    if (!active || !initialized || hasAutoFlippedRef.current) return;

    const timer = window.setTimeout(() => {
      const api = bookRef.current?.pageFlip?.();
      if (api && typeof api.flipNext === 'function') {
        hasAutoFlippedRef.current = true;
        api.flipNext('top');
      }
    }, 90);

    return () => window.clearTimeout(timer);
  }, [active, initialized, reduced]);

  return (
    <div
      className={`cf-hero-pageflip relative w-full overflow-hidden rounded-r-[30px] ${className}`}
      style={{ borderRadius: '0 30px 30px 0' }}
    >
      <HTMLFlipBook
        ref={bookRef}
        width={472}
        height={560}
        size="stretch"
        minWidth={280}
        maxWidth={520}
        minHeight={320}
        maxHeight={620}
        maxShadowOpacity={0.45}
        drawShadow
        flippingTime={900}
        usePortrait
        startZIndex={1}
        autoSize
        showCover={false}
        mobileScrollSupport
        clickEventForward
        useMouseEvents
        swipeDistance={30}
        showPageCorners
        disableFlipByClick={false}
        startPage={reduced ? 1 : 0}
        className="w-full h-full"
        style={{ borderRadius: '0 30px 30px 0' }}
        onInit={() => setInitialized(true)}
        onFlip={(e: { data?: number }) => {
          if (e?.data === 1) {
            setFlippedToPortrait(true);
          }
        }}
      >
        <FlipPage
          style={{
            borderRadius: '0 30px 30px 0',
            backgroundColor: '#131318',
            border: '1px solid #2A2A33',
            borderLeft: 'none',
          }}
          className="flex flex-col items-center justify-center p-8 text-[#F7F7F8] select-none"
        >
          <div className="flex flex-col items-center gap-3 text-center">
            <span
              className="text-4xl sm:text-5xl tracking-tight text-[#F7F7F8]/90"
              style={{ fontFamily: '"DM Serif Display", Georgia, serif' }}
            >
              {initials || name.charAt(0).toUpperCase()}
            </span>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#A1A1AA]">
              Portfolio
            </span>
          </div>
        </FlipPage>

        <FlipPage className="w-full h-full">
          <ProfileHoverCard
            name={name}
            image={image}
            dark={dark}
            photoOnly
            flushLeft
            showBookmark
            bookmarkActive={flippedToPortrait}
            enableCrop={false}
            className="h-full w-full"
          />
        </FlipPage>
      </HTMLFlipBook>
    </div>
  );
};
