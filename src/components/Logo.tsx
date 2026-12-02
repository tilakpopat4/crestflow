import React from 'react';

interface LogoProps {
  className?: string;
}

/**
 * Official CrestFlow brand icon (/brand/crestflow-icon.png).
 */
export default function Logo({ className = 'w-8 h-8' }: LogoProps) {
  return (
    <img
      src="/brand/crestflow-icon.png"
      alt="CrestFlow"
      decoding="async"
      className={`${className} object-contain shrink-0 select-none`}
    />
  );
}

interface BrandWordmarkProps {
  className?: string;
}

/**
 * Official CrestFlow editorial serif wordmark (/brand/crestflow-wordmark.png).
 */
export const BrandWordmark: React.FC<BrandWordmarkProps> = ({ className = 'h-5' }) => {
  return (
    <img
      src="/brand/crestflow-wordmark.png"
      alt="CrestFlow"
      decoding="async"
      className={`${className} w-auto object-contain shrink-0 select-none`}
    />
  );
};
