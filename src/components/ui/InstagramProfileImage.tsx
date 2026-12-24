import React, { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

export interface InstagramProfileImageProps {
  profileId?: string;
  username: string;
  cdnUrl?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  lazy?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<InstagramProfileImageProps['size']>, string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

/**
 * Reusable Instagram profile image delivered strictly via backend/CDN URLs
 * (never contacts Instagram directly from the browser).
 */
export const InstagramProfileImage: React.FC<InstagramProfileImageProps> = ({
  profileId,
  username,
  cdnUrl,
  size = 'md',
  className,
  lazy = true,
}) => {
  const src = useMemo(() => {
    const explicit = typeof cdnUrl === 'string' ? cdnUrl.trim() : '';
    if (explicit && !/instagram\.com/i.test(explicit)) return explicit;
    if (profileId) return `/api/profiles/${encodeURIComponent(profileId)}/image`;
    return '';
  }, [cdnUrl, profileId]);

  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  const initials = (username.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2) || 'IG').toUpperCase();

  return (
    <div
      className={cn(
        'relative shrink-0 rounded-full overflow-hidden bg-[#1B1B22] border border-[#2A2A33] flex items-center justify-center select-none',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {src && !failed ? (
        <>
          {!loaded && (
            <div
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-[#2A2A33]/60"
            />
          )}
          <img
            src={src}
            alt={`@${username}`}
            loading={lazy ? 'lazy' : 'eager'}
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={cn(
              'w-full h-full object-cover transition-opacity duration-200',
              loaded ? 'opacity-100' : 'opacity-0',
            )}
          />
        </>
      ) : (
        <span className="font-semibold text-[#F7F7F8] tracking-tight" aria-label={`@${username}`}>
          {initials}
        </span>
      )}
    </div>
  );
};
