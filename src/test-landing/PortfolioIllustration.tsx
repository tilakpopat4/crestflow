import React, { useId } from 'react';

/**
 * Pure minimal 2D monochrome SVG illustration for Personalized Portfolio.
 * Driven by GSAP: three tucked sheets fan outward and upward from the flat charcoal folder
 * while the pinned growth curve and arrow draw cleanly above a whisper elliptical floor shadow.
 */
export const PortfolioIllustration: React.FC = () => {
  const shadowId = `${useId()}-port-shadow`;

  return (
    <div
      aria-hidden="true"
      className="lt-art-portfolio mx-auto flex w-full max-w-[15.75rem] sm:max-w-[16.75rem] items-center justify-center select-none"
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
          className="lt-port-shadow"
          cx="130"
          cy="215"
          rx="82"
          ry="7.5"
          opacity="0.85"
          fill={`url(#${shadowId})`}
        />

      {/* 1. Back flat 2D charcoal folder silhouette with top-left tab */}
      <path
        d="M44 92 C44 85 49.5 80 56 80 L96 80 C101 80 105 82 108.5 85.5 L116 93 C118.5 95.5 121.8 97 125.5 97 L204 97 C210.6 97 216 102.4 216 109 L216 190 C216 196.6 210.6 202 204 202 L56 202 C49.4 202 44 196.6 44 190 Z"
        fill="#232327"
        stroke="#18181B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* 2. Center tucked storyboard grid sheet */}
      <g className="lt-port-sheet-mid">
        <rect
          x="97"
          y="72"
          width="66"
          height="84"
          rx="6"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.5"
        />
        <line x1="108" y1="86" x2="152" y2="86" stroke="#18181B" strokeWidth="3.6" strokeLinecap="round" />
        <line x1="108" y1="98" x2="152" y2="98" stroke="#71717A" strokeWidth="2" />
        <line x1="108" y1="109" x2="152" y2="109" stroke="#71717A" strokeWidth="2" />
        <line x1="108" y1="120" x2="152" y2="120" stroke="#71717A" strokeWidth="2" />
        <line x1="123" y1="98" x2="123" y2="132" stroke="#71717A" strokeWidth="1.8" />
        <line x1="137" y1="98" x2="137" y2="132" stroke="#71717A" strokeWidth="1.8" />
      </g>

      {/* 3. Left tucked analytics pie-chart sheet */}
      <g className="lt-port-sheet-left">
        <g transform="rotate(-9 98 118)">
          <rect
            x="67"
            y="80"
            width="63"
            height="80"
            rx="6"
            fill="#E4E4E7"
            stroke="#18181B"
            strokeWidth="1.5"
          />
          <circle cx="89" cy="105" r="12.5" fill="#52525B" stroke="#18181B" strokeWidth="2.2" />
          <path
            d="M89 105 L101.5 105 A12.5 12.5 0 0 0 87 92.6 Z"
            fill="#FFFFFF"
            stroke="#18181B"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="107" y1="100" x2="122" y2="100" stroke="#18181B" strokeWidth="3" strokeLinecap="round" />
          <line x1="107" y1="108" x2="120" y2="108" stroke="#52525B" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="77" y1="127" x2="121" y2="127" stroke="#52525B" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>

      {/* 4. Right tucked reel-metrics bar-chart sheet */}
      <g className="lt-port-sheet-right">
        <g transform="rotate(9 162 118)">
          <rect
            x="130"
            y="80"
            width="63"
            height="80"
            rx="6"
            fill="#D4D4D8"
            stroke="#18181B"
            strokeWidth="1.5"
          />
          <line x1="141" y1="94" x2="170" y2="94" stroke="#18181B" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="141" y1="102" x2="182" y2="102" stroke="#52525B" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="147" y1="131" x2="147" y2="121" stroke="#52525B" strokeWidth="5.2" strokeLinecap="round" />
          <line x1="157" y1="131" x2="157" y2="115" stroke="#2E2E33" strokeWidth="5.2" strokeLinecap="round" />
          <line x1="167" y1="131" x2="167" y2="119" stroke="#52525B" strokeWidth="5.2" strokeLinecap="round" />
          <line x1="177" y1="131" x2="177" y2="109" stroke="#18181B" strokeWidth="5.2" strokeLinecap="round" />
        </g>
      </g>

      {/* 5. Front flat 2D charcoal pocket + pinned growth-curve badge */}
      <g className="lt-port-front">
        <rect
          x="44"
          y="108"
          width="172"
          height="96"
          rx="12"
          fill="#2E2E33"
          stroke="#18181B"
          strokeWidth="1.9"
        />
        <line
          x1="58"
          y1="117"
          x2="202"
          y2="117"
          stroke="#52525B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect
          x="88"
          y="133"
          width="84"
          height="50"
          rx="7"
          fill="#E4E4E7"
          stroke="#18181B"
          strokeWidth="1.5"
        />
        <path
          d="M101 144 V172 H159"
          stroke="#52525B"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Rising growth curve & arrowhead drawn via GSAP DrawSVGPlugin */}
        <path
          className="lt-port-draw-curve"
          d="M106 167 C121 164, 134 155, 154 146"
          stroke="#18181B"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        <path
          className="lt-port-draw-arrow"
          d="M146 144.8 L154.5 145.8 L151.2 153.4"
          stroke="#18181B"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      </svg>
    </div>
  );
};
