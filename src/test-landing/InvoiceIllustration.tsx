import React, { useId } from 'react';

/**
 * Pure minimal 2D monochrome SVG illustration for Invoice Management.
 * Driven by GSAP: the dark charcoal invoice slip glides upward from the envelope pocket
 * while ledger lines and the settled checkmark draw cleanly above a whisper elliptical floor shadow.
 */
export const InvoiceIllustration: React.FC = () => {
  const shadowId = `${useId()}-inv-shadow`;

  return (
    <div
      aria-hidden="true"
      className="lt-art-invoice mx-auto flex w-full max-w-[15.75rem] sm:max-w-[16.75rem] items-center justify-center select-none"
    >
      <svg
        viewBox="0 0 260 260"
        className="h-auto w-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id={shadowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#111111" stopOpacity="0.11" />
            <stop offset="50%" stopColor="#111111" stopOpacity="0.045" />
            <stop offset="100%" stopColor="#111111" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Minimal overhead (top-down) projected whisper elliptical floor shadow */}
        <ellipse
          className="lt-inv-shadow"
          cx="130"
          cy="217"
          rx="78"
          ry="7.5"
          opacity="0.85"
          fill={`url(#${shadowId})`}
        />

      {/* 1. Back flat 2D envelope wall (inset slightly at bottom for a single crisp stroke) */}
      <g className="lt-inv-back">
        <rect
          x="49.5"
          y="108"
          width="161"
          height="93"
          rx="12"
          fill="#D4D4D8"
          stroke="#18181B"
          strokeWidth="1.8"
        />
      </g>

      {/* 2. Dark charcoal invoice slip tucked inside pocket; glides smoothly upward on scroll */}
      <g className="lt-inv-slip">
        <rect
          x="72"
          y="63"
          width="116"
          height="126"
          rx="11"
          fill="#27272A"
          stroke="#18181B"
          strokeWidth="1.8"
        />
        {/* Resting top header bars visible above the envelope V-cut */}
        <line
          x1="122"
          y1="86"
          x2="170"
          y2="86"
          stroke="#FFFFFF"
          strokeWidth="6.2"
          strokeLinecap="round"
        />
        <line
          x1="99"
          y1="101"
          x2="170"
          y2="101"
          stroke="#E4E4E7"
          strokeWidth="6.2"
          strokeLinecap="round"
        />

        {/* Lower slip details drawn via GSAP DrawSVGPlugin as the slip rises */}
        <line
          className="lt-inv-draw"
          x1="90"
          y1="118"
          x2="170"
          y2="118"
          stroke="#52525B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <line
          className="lt-inv-draw"
          x1="90"
          y1="133"
          x2="127"
          y2="133"
          stroke="#A1A1AA"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <line
          className="lt-inv-draw"
          x1="90"
          y1="145"
          x2="115"
          y2="145"
          stroke="#52525B"
          strokeWidth="4.0"
          strokeLinecap="round"
        />
        <circle
          className="lt-inv-draw-check"
          cx="157"
          cy="139"
          r="11.5"
          stroke="#E4E4E7"
          strokeWidth="2.8"
        />
        <path
          className="lt-inv-draw-check"
          d="M151.5 139.2 L155.5 143.2 L163 134.8"
          stroke="#FFFFFF"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* 3. Front flat 2D white envelope pocket with clean V-cut masking lower half of slip */}
      <g className="lt-inv-front">
        <path
          d="M48 119 C48 111.5 54 107.5 60.5 110.5 L125.5 138.8 C128.4 140 131.6 140 134.5 138.8 L199.5 110.5 C206 107.5 212 111.5 212 119 L212 192 C212 199.2 206.2 205 199 205 L61 205 C53.8 205 48 199.2 48 192 Z"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <line
          x1="59"
          y1="196"
          x2="112"
          y2="152"
          stroke="#E4E4E7"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <line
          x1="201"
          y1="196"
          x2="148"
          y2="152"
          stroke="#E4E4E7"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
      </svg>
    </div>
  );
};
