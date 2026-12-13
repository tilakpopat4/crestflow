/**
 * GSAP-animated CrestGuide vector mascot matching the pencil character silhouette.
 * Animates a continuous Hi/Hello wave, subtle idle bounce, head tilt, and double blink.
 */

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface CrestGuideGsapMascotProps {
  /** Sizing utility classes for the square SVG stage. */
  className?: string;
  /** Accessible label for screen readers; pass empty string when decorative inside a button. */
  ariaLabel?: string;
}

const INK = '#111111';
const CHALK = '#F4F5F6';
const PURE_WHITE = '#FFFFFF';
const JOINT = '#303238';
const CRIMSON = '#E1002D';
const BLUSH = '#F29CA8';

const EYES = [
  { id: 'l', cx: 117, ix: 117.6, g1x: 115.6, g2x: 119.5 },
  { id: 'r', cx: 143, ix: 142.4, g1x: 140.4, g2x: 144.3 },
] as const;

/**
 * Renders an inline hierarchical SVG mascot driven by a seamless GSAP timeline.
 */
export const CrestGuideGsapMascot: React.FC<CrestGuideGsapMascotProps> = ({
  className = 'w-10 h-10',
  ariaLabel = 'CrestGuide waving mascot (GSAP)',
}) => {
  const rootRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = rootRef.current;
    if (!svg || typeof window === 'undefined') return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const upper = svg.querySelector<SVGGElement>('[data-rig="upper"]');
      const head = svg.querySelector<SVGGElement>('[data-rig="head"]');
      const armR = svg.querySelector<SVGGElement>('[data-rig="arm-r"]');
      const forearmR = svg.querySelector<SVGGElement>('[data-rig="forearm-r"]');
      const handR = svg.querySelector<SVGGElement>('[data-rig="hand-r"]');
      const eyesOpen = svg.querySelector<SVGGElement>('[data-rig="eyes-open"]');
      const eyesClosed = svg.querySelector<SVGGElement>('[data-rig="eyes-closed"]');

      if (!upper || !head || !armR || !forearmR || !handR) return;

      gsap.set(head, { svgOrigin: '130 100', rotation: -3 });
      gsap.set(armR, { svgOrigin: '108 112' });
      gsap.set(forearmR, { svgOrigin: '86 122' });
      gsap.set(handR, { svgOrigin: '72 95' });
      if (eyesClosed) gsap.set(eyesClosed, { opacity: 0 });

      const waveTl = gsap.timeline({ repeat: -1, yoyo: true });
      waveTl
        .to(upper, { y: -2.6, duration: 0.48, ease: 'sine.inOut' }, 0)
        .to(head, { rotation: 3.5, duration: 0.48, ease: 'sine.inOut' }, 0)
        .to(armR, { rotation: 8, duration: 0.48, ease: 'sine.inOut' }, 0)
        .to(forearmR, { rotation: 16, duration: 0.48, ease: 'sine.inOut' }, 0.06)
        .to(handR, { rotation: 14, duration: 0.48, ease: 'sine.inOut' }, 0.12);

      let blinkTl: gsap.core.Timeline | undefined;
      if (eyesOpen && eyesClosed) {
        blinkTl = gsap.timeline({ repeat: -1, repeatDelay: 2.2 });
        blinkTl
          .set(eyesOpen, { opacity: 0 })
          .set(eyesClosed, { opacity: 1 })
          .to({}, { duration: 0.11 })
          .set(eyesOpen, { opacity: 1 })
          .set(eyesClosed, { opacity: 0 })
          .to({}, { duration: 0.16 })
          .set(eyesOpen, { opacity: 0 })
          .set(eyesClosed, { opacity: 1 })
          .to({}, { duration: 0.1 })
          .set(eyesOpen, { opacity: 1 })
          .set(eyesClosed, { opacity: 0 });
      }

      return () => {
        waveTl.kill();
        blinkTl?.kill();
      };
    });

    return () => mm.revert();
  }, []);

  const decorative = ariaLabel === '';

  return (
    <svg
      ref={rootRef}
      viewBox="0 0 256 256"
      fill="none"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : ariaLabel}
      aria-hidden={decorative ? true : undefined}
      className={`select-none pointer-events-none ${className}`}
    >
      {/* Legs & oversized robot boots */}
      <g data-rig="legs">
        <path
          d="M104 162 H120 L118 192 H102 Z M136 162 H152 L154 192 H138 Z"
          fill={CHALK}
          stroke={INK}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path d="M105 186 Q111 180 116 186" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M140 186 Q146 180 151 186" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <rect x="98" y="188" width="24" height="12" rx="6" fill={INK} />
        <rect x="134" y="188" width="24" height="12" rx="6" fill={INK} />
        <path
          d="M100 194 H120 L125 227 C126 235 119 240 107 240 C95 240 90 235 92 227 Z"
          fill={INK}
          stroke={INK}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M136 194 H156 L164 227 C166 235 161 240 149 240 C137 240 130 235 131 227 Z"
          fill={INK}
          stroke={INK}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <circle cx="98" cy="226" r="4.2" fill={JOINT} stroke={CHALK} strokeWidth="1.6" />
        <circle cx="158" cy="226" r="4.2" fill={JOINT} stroke={CHALK} strokeWidth="1.6" />
      </g>

      {/* Upper body rig (subtle idle bob) */}
      <g data-rig="upper">
        <rect x="122" y="96" width="16" height="16" rx="4" fill={CHALK} stroke={INK} strokeWidth="3" />
        <path
          d="M102 146 H158 C163 158 158 170 137 170 L130 162 L123 170 C102 170 97 158 102 146 Z"
          fill={INK}
          stroke={INK}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M106 108 C116 104 144 104 154 108 C158 122 156 138 152 146 H108 C104 138 102 122 106 108 Z"
          fill={INK}
          stroke={INK}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M117 109 C121 122 121 130 116 140" stroke={JOINT} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M143 109 C139 122 139 130 144 140" stroke={JOINT} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M118 107 Q130 120 142 107 Z" fill={CHALK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />

        {/* Utility Belt + CrestFlow Crimson Buckle */}
        <rect x="104" y="140" width="52" height="12" rx="4" fill={CHALK} stroke={INK} strokeWidth="2.8" />
        <rect x="120" y="137" width="20" height="18" rx="4" fill={CHALK} stroke={INK} strokeWidth="2.8" />
        <rect x="124" y="140.5" width="12" height="11" rx="2.5" fill={CRIMSON} stroke={INK} strokeWidth="2" />

        {/* Left Arm on Hip */}
        <g>
          <path d="M151 112 L174 131 L156 146" stroke={INK} strokeWidth="12.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M151 112 L174 131 L156 146" stroke={CHALK} strokeWidth="6.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="174" cy="131" r="4.4" fill={JOINT} stroke={INK} strokeWidth="2" />
          <circle cx="156" cy="146" r="6.8" fill={CHALK} stroke={INK} strokeWidth="2.8" />
        </g>

        {/* Right Arm Waving (nested follow-through joints) */}
        <g data-rig="arm-r">
          <path d="M108 112 L86 122" stroke={INK} strokeWidth="12.5" strokeLinecap="round" />
          <path d="M108 112 L86 122" stroke={CHALK} strokeWidth="6.8" strokeLinecap="round" />
          <circle cx="86" cy="122" r="4.8" fill={JOINT} stroke={INK} strokeWidth="2" />

          <g data-rig="forearm-r">
            <path d="M86 122 L72 95" stroke={INK} strokeWidth="12.2" strokeLinecap="round" />
            <path d="M86 122 L72 95" stroke={CHALK} strokeWidth="6.6" strokeLinecap="round" />

            <g data-rig="hand-r">
              <circle cx="72" cy="95" r="4.8" fill={JOINT} stroke={INK} strokeWidth="2.2" />
              <rect x="56" y="70" width="6" height="18" rx="3" transform="rotate(-22 59 79)" fill={CHALK} stroke={INK} strokeWidth="2.4" />
              <rect x="67" y="67" width="6" height="19" rx="3" transform="rotate(7 70 76)" fill={CHALK} stroke={INK} strokeWidth="2.4" />
              <rect x="61" y="82" width="14" height="12" rx="5.5" fill={CHALK} stroke={INK} strokeWidth="2.6" />
              <ellipse cx="61" cy="87" rx="4.8" ry="3" transform="rotate(-22 61 87)" fill={CHALK} stroke={INK} strokeWidth="2.2" />
              <circle cx="72" cy="87" r="3" fill={CHALK} stroke={INK} strokeWidth="2.2" />
            </g>
          </g>
        </g>

        {/* Head, Dual Hair Spikes & Expressive Anime Face */}
        <g data-rig="head">
          <path d="M98 72 C98 40 120 34 130 34 C146 34 164 42 164 72 C164 89 154 96 130 96 C106 96 98 89 98 72 Z" fill={INK} />
          <path d="M123 39 Q129 18 140 8 Q144 26 146 42 Z" fill={INK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M104 48 Q84 46 66 51 Q80 63 99 69 Z" fill={INK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
          <ellipse cx="98" cy="70" rx="4.5" ry="7.2" fill={CHALK} stroke={INK} strokeWidth="2.6" />
          <ellipse cx="162" cy="70" rx="4.5" ry="7.2" fill={CHALK} stroke={INK} strokeWidth="2.6" />
          <path d="M101 66 C101 47 113 43 130 43 C147 43 159 47 159 66 C159 86 146 95 130 95 C114 95 101 86 101 66 Z" fill={CHALK} stroke={INK} strokeWidth="3" />
          <ellipse cx="111" cy="81" rx="4.4" ry="2" fill={BLUSH} opacity="0.65" />
          <ellipse cx="149" cy="81" rx="4.4" ry="2" fill={BLUSH} opacity="0.65" />

          <g data-rig="eyes-open">
            {EYES.map((eye) => (
              <g key={eye.id}>
                <ellipse cx={eye.cx} cy="70" rx="6.8" ry="8.8" fill={PURE_WHITE} stroke={INK} strokeWidth="2.2" />
                <ellipse cx={eye.ix} cy="70.8" rx="4.9" ry="6.8" fill={INK} />
                <circle cx={eye.g1x} cy="67.5" r="2.1" fill={PURE_WHITE} />
                <circle cx={eye.g2x} cy="73.5" r="1.0" fill={PURE_WHITE} />
                <path d={`M${eye.cx - 7} 64 Q${eye.cx} 59 ${eye.cx + 7} 64`} stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
                <path d={`M${eye.cx - 6} 58 Q${eye.cx} 55 ${eye.cx + 6} 58`} stroke={INK} strokeWidth="2" strokeLinecap="round" />
              </g>
            ))}
          </g>

          <g data-rig="eyes-closed" opacity="0">
            {EYES.map((eye) => (
              <g key={eye.id}>
                <path d={`M${eye.cx - 6} 71 Q${eye.cx} 76 ${eye.cx + 6} 71`} stroke={INK} strokeWidth="3" strokeLinecap="round" />
                <path d={`M${eye.cx - 6} 58 Q${eye.cx} 55 ${eye.cx + 6} 58`} stroke={INK} strokeWidth="2" strokeLinecap="round" />
              </g>
            ))}
          </g>

          <circle cx="130" cy="78" r="1.2" fill={INK} />
          <path d="M124 83.5 Q130 88.5 136 83.5" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          <path
            d="M101 59 C104 42 120 39 130 39 C140 39 156 42 159 59 L154 78 L150 60 L141 59 L136 47 L130 62 L124 47 L119 59 L110 60 L106 78 Z"
            fill={INK}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
};
