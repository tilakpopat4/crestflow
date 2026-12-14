import React, { useId } from 'react';

/**
 * Pure minimal 2D monochrome SVG illustration for Tool Integrations.
 * Renders Google Drive (1.3x), WhatsApp (1.0x), and Gmail (1.3x) floating above
 * ultra-light, height-calibrated top-down elliptical floor shadows on a shared floor plane.
 */
export const IntegrationsIllustration: React.FC = () => {
  const idPrefix = useId();
  const driveShadowId = `${idPrefix}-shadow-drive`;
  const whatsappShadowId = `${idPrefix}-shadow-whatsapp`;
  const gmailShadowId = `${idPrefix}-shadow-gmail`;

  return (
    <div
      aria-hidden="true"
      className="lt-art-integrations mx-auto flex w-full max-w-[23rem] sm:max-w-[25.5rem] items-center justify-center select-none"
    >
      <svg
        viewBox="0 0 360 240"
        className="h-auto w-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Highest logo (Drive): broadest, airiest whisper floor shadow */}
          <radialGradient id={driveShadowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#111111" stopOpacity="0.07" />
            <stop offset="54%" stopColor="#111111" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#111111" stopOpacity="0" />
          </radialGradient>

          {/* Lowest logo (WhatsApp): gently grounded whisper floor shadow */}
          <radialGradient id={whatsappShadowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#111111" stopOpacity="0.11" />
            <stop offset="50%" stopColor="#111111" stopOpacity="0.045" />
            <stop offset="100%" stopColor="#111111" stopOpacity="0" />
          </radialGradient>

          {/* Mid-high logo (Gmail): soft diffused whisper floor shadow */}
          <radialGradient id={gmailShadowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#111111" stopOpacity="0.08" />
            <stop offset="52%" stopColor="#111111" stopOpacity="0.035" />
            <stop offset="100%" stopColor="#111111" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Minimal overhead (top-down) projected whisper floor shadows along shared bottom plane (y = 222) */}
        <ellipse
          className="lt-int-shadow-drive"
          cx="86"
          cy="222"
          rx="40"
          ry="6.5"
          fill={`url(#${driveShadowId})`}
        />
        <ellipse
          className="lt-int-shadow-whatsapp"
          cx="180"
          cy="222"
          rx="30"
          ry="5.5"
          fill={`url(#${whatsappShadowId})`}
        />
        <ellipse
          className="lt-int-shadow-gmail"
          cx="275"
          cy="222"
          rx="38"
          ry="6.2"
          fill={`url(#${gmailShadowId})`}
        />

        {/* 1. Google Drive (1.3x width relative to WhatsApp) — clean 3-ribbon monochrome mark */}
        <g className="lt-int-drive">
          <g transform="translate(86 88) rotate(-14)">
            <g transform="scale(0.95) translate(-56 -51)">
              <polygon
                points="38,12 56,43 29,90 11,59"
                fill="#FFFFFF"
                stroke="#18181B"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <polygon
                points="38,12 74,12 101,59 65,59"
                fill="#D4D4D8"
                stroke="#18181B"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <polygon
                points="47,59 101,59 83,90 29,90"
                fill="#27272A"
                stroke="#18181B"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </g>

        {/* 2. WhatsApp (1.0x reference width) — seamless speech bubble + minimal handset */}
        <g className="lt-int-whatsapp">
          <g transform="translate(180 163) rotate(-3)">
            <path
              d="M0 -34.5 A34.5 34.5 0 1 1 -19.29 28.60 L-32.53 32.53 L-28.60 19.29 A34.5 34.5 0 0 1 0 -34.5 Z"
              fill="#FFFFFF"
              stroke="#18181B"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
            <path
              d="M0 -27.2 A27.2 27.2 0 1 1 -15.41 22.41 L-25.46 25.46 L-22.41 15.41 A27.2 27.2 0 0 1 0 -27.2 Z"
              fill="#71717A"
              stroke="#18181B"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Clean minimal 2D telephone handset inside bubble */}
            <path
              d="M-11 -12.5 C-13.5 -9.5 -12.5 -2.5 -6.5 4.2 C-0.5 10.8 7 13.5 11.2 11.5 L14.2 8.2 C15.2 7 14.8 5.2 13.4 4.4 L8.6 1.8 C7.3 1.1 5.7 1.5 4.9 2.7 L3.4 4.8 C0.2 3.2 -2.8 0.4 -4.5 -2.8 L-2.4 -4.3 C-1.2 -5.1 -0.8 -6.7 -1.5 -8 L-4.1 -12.8 C-4.9 -14.2 -6.7 -14.6 -7.9 -13.6 Z"
              fill="#FFFFFF"
            />
          </g>
        </g>

        {/* 3. Gmail (1.3x width relative to WhatsApp) — clean flat 2D monochrome M mark */}
        <g className="lt-int-gmail">
          <g transform="translate(275 103) rotate(13)">
            <g transform="scale(0.95) translate(-56 -45)">
              <path
                d="M10 25 L30 39 V75 C30 77.8 27.8 80 25 80 H15 C12.2 80 10 77.8 10 75 Z"
                fill="#27272A"
                stroke="#18181B"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path
                d="M82 39 L102 25 V75 C102 77.8 99.8 80 97 80 H87 C84.2 80 82 77.8 82 75 Z"
                fill="#D4D4D8"
                stroke="#18181B"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path
                d="M10 23 C10 16.5 17.4 12.8 22.6 16.8 L56 42 L89.4 16.8 C94.6 12.8 102 16.5 102 23 V31.5 L56 66 L10 31.5 Z"
                fill="#52525B"
                stroke="#18181B"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
};
