import React from 'react';

export const CF_LOWER_WING_PATH =
  'M 267.2 428.8 L 281.0 413.5 L 302.5 393.0 L 310.5 386.8 L 321.5 379.8 L 326.8 377.0 L 336.5 373.8 L 351.5 372.5 L 375.5 372.5 L 537.8 372.5 L 549.8 372.5 L 562.2 365.8 L 574.8 357.8 L 581.2 352.5 L 590.8 343.2 L 599.0 334.2 L 610.8 319.0 L 620.8 304.0 L 630.0 286.5 L 379.8 286.5 L 368.5 286.5 L 355.2 291.0 L 342.2 298.0 L 330.8 307.0 L 321.8 316.8 L 313.2 328.8 L 305.2 342.5 L 293.0 367.5 Z';

export const CF_UPPER_ARC_PATH =
  'M 630.2 171.5 L 297.0 171.5 L 280.0 173.0 L 267.2 176.0 L 258.5 179.0 L 249.5 183.2 L 241.5 188.0 L 234.5 193.0 L 225.2 201.0 L 84.2 344.0 L 79.0 351.8 L 75.0 360.0 L 72.0 370.2 L 71.0 376.8 L 71.0 389.2 L 72.0 396.0 L 76.0 409.0 L 80.0 417.0 L 86.2 425.8 L 176.0 515.5 L 181.5 519.8 L 189.2 523.8 L 200.5 527.5 L 212.2 529.5 L 237.5 529.8 L 256.0 527.2 L 272.5 527.0 L 285.0 525.5 L 300.8 521.8 L 314.0 516.8 L 326.0 510.5 L 336.5 503.8 L 346.5 495.8 L 357.8 484.8 L 407.5 413.2 L 404.0 412.0 L 367.5 404.5 L 358.5 405.0 L 346.8 408.0 L 332.8 415.0 L 321.8 424.0 L 289.0 462.5 L 282.2 469.0 L 276.8 472.0 L 270.0 474.0 L 261.5 474.2 L 253.8 473.0 L 247.2 470.8 L 240.2 467.0 L 233.2 461.8 L 194.8 424.8 L 191.0 419.0 L 188.0 411.2 L 186.8 405.2 L 185.8 395.2 L 186.0 389.2 L 188.0 376.5 L 190.8 368.5 L 195.0 360.8 L 278.5 277.2 L 290.8 267.8 L 301.0 262.0 L 315.8 256.8 L 334.0 254.0 L 552.2 253.5 L 560.2 253.5 L 568.0 250.8 L 575.5 247.5 L 583.2 242.8 L 590.2 237.0 L 596.8 230.0 L 602.5 222.0 L 629.5 174.0 Z';

interface LogoProps {
  className?: string;
}

/**
 * Single inline SVG CrestFlow brand mark inheriting currentColor via --logo-color.
 */
export default function Logo({ className = 'w-8 h-8' }: LogoProps) {
  return (
    <svg
      viewBox="50 150 600 400"
      fill="none"
      role="img"
      aria-label="CrestFlow"
      className={`logo ${className} shrink-0 select-none`}
    >
      <path d={CF_UPPER_ARC_PATH} fill="currentColor" />
      <path d={CF_LOWER_WING_PATH} fill="currentColor" />
    </svg>
  );
}

interface BrandWordmarkProps {
  className?: string;
}

/**
 * Official CrestFlow brand wordmark tinted dynamically via currentColor (--logo-color)
 * so it renders crisp black on light surfaces and white on dark surfaces.
 */
export const BrandWordmark: React.FC<BrandWordmarkProps> = ({ className = 'h-5' }) => {
  return (
    <span
      role="img"
      aria-label="CrestFlow"
      className={`logo inline-block relative align-middle shrink-0 select-none ${className}`}
      style={{ aspectRatio: '782 / 145' }}
    >
      <img
        src="/brand/crestflow-wordmark.png"
        alt=""
        aria-hidden="true"
        className="h-full w-auto opacity-0 pointer-events-none select-none block"
        draggable={false}
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-current"
        style={{
          WebkitMaskImage: "url('/brand/crestflow-wordmark.png')",
          maskImage: "url('/brand/crestflow-wordmark.png')",
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskSize: '100% 100%',
          maskSize: '100% 100%',
        }}
      />
    </span>
  );
};

/**
 * Official CrestFlow Pro combined brand lockup (icon + wordmark + PRO badge),
 * cropped cleanly from the provided brand asset and blended onto light surfaces.
 */
export const BrandProLogo: React.FC<BrandWordmarkProps> = ({ className = 'h-7' }) => {
  return (
    <span
      role="img"
      aria-label="CrestFlow Pro"
      className={`inline-block relative overflow-hidden align-middle shrink-0 select-none ${className}`}
      style={{ aspectRatio: '913 / 160' }}
    >
      <img
        src="/assets/aistudio/pro_71716053.png"
        alt="CrestFlow Pro"
        draggable={false}
        className="absolute max-w-none max-h-none pointer-events-none select-none mix-blend-multiply"
        style={{
          width: '109.5290%',
          height: '625.0000%',
          left: '-7.3384%',
          top: '-239.3750%',
        }}
      />
    </span>
  );
};
