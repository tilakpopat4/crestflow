import React from 'react';

const CF_LOWER_WING_PATH =
  'M 267.2 428.8 L 281.0 413.5 L 302.5 393.0 L 310.5 386.8 L 321.5 379.8 L 326.8 377.0 L 336.5 373.8 L 351.5 372.5 L 375.5 372.5 L 537.8 372.5 L 549.8 372.5 L 562.2 365.8 L 574.8 357.8 L 581.2 352.5 L 590.8 343.2 L 599.0 334.2 L 610.8 319.0 L 620.8 304.0 L 630.0 286.5 L 379.8 286.5 L 368.5 286.5 L 355.2 291.0 L 342.2 298.0 L 330.8 307.0 L 321.8 316.8 L 313.2 328.8 L 305.2 342.5 L 293.0 367.5 Z';

const CF_UPPER_ARC_PATH =
  'M 630.2 171.5 L 297.0 171.5 L 280.0 173.0 L 267.2 176.0 L 258.5 179.0 L 249.5 183.2 L 241.5 188.0 L 234.5 193.0 L 225.2 201.0 L 84.2 344.0 L 79.0 351.8 L 75.0 360.0 L 72.0 370.2 L 71.0 376.8 L 71.0 389.2 L 72.0 396.0 L 76.0 409.0 L 80.0 417.0 L 86.2 425.8 L 176.0 515.5 L 181.5 519.8 L 189.2 523.8 L 200.5 527.5 L 212.2 529.5 L 237.5 529.8 L 256.0 527.2 L 272.5 527.0 L 285.0 525.5 L 300.8 521.8 L 314.0 516.8 L 326.0 510.5 L 336.5 503.8 L 346.5 495.8 L 357.8 484.8 L 407.5 413.2 L 404.0 412.0 L 367.5 404.5 L 358.5 405.0 L 346.8 408.0 L 332.8 415.0 L 321.8 424.0 L 289.0 462.5 L 282.2 469.0 L 276.8 472.0 L 270.0 474.0 L 261.5 474.2 L 253.8 473.0 L 247.2 470.8 L 240.2 467.0 L 233.2 461.8 L 194.8 424.8 L 191.0 419.0 L 188.0 411.2 L 186.8 405.2 L 185.8 395.2 L 186.0 389.2 L 188.0 376.5 L 190.8 368.5 L 195.0 360.8 L 278.5 277.2 L 290.8 267.8 L 301.0 262.0 L 315.8 256.8 L 334.0 254.0 L 552.2 253.5 L 560.2 253.5 L 568.0 250.8 L 575.5 247.5 L 583.2 242.8 L 590.2 237.0 L 596.8 230.0 L 602.5 222.0 L 629.5 174.0 Z';

interface CrestFlowHubMarkProps {
  className?: string;
  flat?: boolean;
}

/**
 * Vector-crisp, high-detail dark studio CrestFlow hub badge with chamfered bevel,
 * precision corner reticle ticks, and exact CF wing paths with zero bitmap halo.
 */
export const CrestFlowHubMark: React.FC<CrestFlowHubMarkProps> = ({
  className = 'h-12 w-12',
  flat = false,
}) => {
  return (
    <div
      className={`relative z-10 flex shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-[#18181B] bg-[#161619] ${className}`}
      style={
        flat
          ? undefined
          : {
              boxShadow:
                '0 6px 14px -4px rgba(17, 17, 17, 0.28), 0 0 0 1px rgba(24, 24, 27, 0.9)',
            }
      }
    >
      <svg
        viewBox="0 0 700 700"
        className="h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cfHubBg" x1="0" y1="0" x2="700" y2="700" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2B2B31" />
            <stop offset="55%" stopColor="#1B1B20" />
            <stop offset="100%" stopColor="#111114" />
          </linearGradient>
          <radialGradient id="cfHubGlow" cx="35%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cfHubBevel" x1="0" y1="0" x2="700" y2="700" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="cfWingFill" x1="350" y1="168" x2="350" y2="532" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="78%" stopColor="#F4F4F5" />
            <stop offset="100%" stopColor="#D4D4D8" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="700" height="700" fill="url(#cfHubBg)" />
        <rect x="0" y="0" width="700" height="700" fill="url(#cfHubGlow)" />

        {/* Subtle inner bevel + precision reticle ring */}
        <rect
          x="22"
          y="22"
          width="656"
          height="656"
          rx="148"
          stroke="url(#cfHubBevel)"
          strokeWidth="10"
        />
        <circle
          cx="350"
          cy="350"
          r="256"
          stroke="#FFFFFF"
          strokeOpacity="0.055"
          strokeWidth="4"
        />

        {/* Subtle corner alignment ticks for architectural detail */}
        <path
          d="M 88 134 L 88 88 L 134 88 M 566 88 L 612 88 L 612 134 M 88 566 L 88 612 L 134 612 M 566 612 L 612 612 L 612 566"
          stroke="#FFFFFF"
          strokeOpacity="0.14"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Crisp occlusion shadow under CF wings */}
        <g transform="translate(0, 10)" opacity="0.45">
          <path d={CF_UPPER_ARC_PATH} fill="#050507" />
          <path d={CF_LOWER_WING_PATH} fill="#050507" />
        </g>

        {/* Razor-sharp CrestFlow CF emblem */}
        <g>
          <path d={CF_UPPER_ARC_PATH} fill="url(#cfWingFill)" />
          <path d={CF_LOWER_WING_PATH} fill="url(#cfWingFill)" />
        </g>
      </svg>
    </div>
  );
};
