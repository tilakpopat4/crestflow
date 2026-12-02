import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  rounded?: 'none' | 'sm' | 'md' | 'lg' | 'full';
}

/**
 * Base minimal skeleton loader block using step animation (no shimmer gradients).
 */
export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  rounded = 'md',
  ...props
}) => {
  const roundedCls =
    rounded === 'full'
      ? 'rounded-full'
      : rounded === 'lg'
      ? 'rounded-lg'
      : rounded === 'sm'
      ? 'rounded-sm'
      : rounded === 'none'
      ? 'rounded-none'
      : 'rounded-md';

  return (
    <div
      aria-hidden="true"
      className={`cf-skeleton pointer-events-none select-none ${roundedCls} ${className}`}
      {...props}
    />
  );
};
