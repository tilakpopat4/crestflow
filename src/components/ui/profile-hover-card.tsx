import React from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';
import { Check, Crop, RotateCcw, UserCheck, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BookmarkRibbon } from './bookmark-ribbon';

export interface ProfileImageCrop {
  x: number;
  y: number;
  scale: number;
}

export interface ProfileHoverCardProps {
  name?: string;
  description?: string;
  image?: string;
  isVerified?: boolean;
  followers?: number | string;
  followersLabel?: string;
  following?: number | string;
  followingLabel?: string;
  ctaLabel?: string;
  enableAnimations?: boolean;
  dark?: boolean;
  /** When true, displays only the high-resolution photo with no text, badges, or bottom scrim. */
  photoOnly?: boolean;
  /** When true, flattens left corners and border so the card can sit flush against the left edge. */
  flushLeft?: boolean;
  /** When true, renders a GSAP-animated studio bookmark ribbon in the top-right corner. */
  showBookmark?: boolean;
  /** Controls when the bookmark ribbon GSAP entrance/follow-through plays. */
  bookmarkActive?: boolean;
  /** Pauses the bookmark ribbon idle sway when the hero scene is offscreen/hidden. */
  bookmarkSwayActive?: boolean;
  /** When true, shows a minimal monochrome crop/position button so users can frame their photo. */
  enableCrop?: boolean;
  initialCrop?: ProfileImageCrop;
  onCropChange?: (crop: ProfileImageCrop) => void;
  className?: string;
  onFollow?: () => void;
}

const DEFAULT_CROP: ProfileImageCrop = { x: 50, y: 24, scale: 1 };

/**
 * Full-bleed portrait hover card with optional photo-only mode and live crop/zoom controls.
 * Strictly monochrome studio aesthetic using Allo typography.
 */
export function ProfileHoverCard({
  name = 'Creator Name',
  description = '',
  image = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=90',
  isVerified = true,
  followers = '10+',
  followersLabel = 'clients',
  following = '25+',
  followingLabel = 'campaigns',
  ctaLabel = 'Work with me',
  enableAnimations = true,
  dark = false,
  photoOnly = false,
  flushLeft = false,
  showBookmark = false,
  bookmarkActive = true,
  bookmarkSwayActive = true,
  enableCrop = false,
  initialCrop = DEFAULT_CROP,
  onCropChange,
  className,
  onFollow,
}: ProfileHoverCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const shouldAnimate = enableAnimations && !shouldReduceMotion;
  const [imgFailed, setImgFailed] = React.useState(false);
  const [cropOpen, setCropOpen] = React.useState(false);
  const [crop, setCrop] = React.useState<ProfileImageCrop>(initialCrop);

  React.useEffect(() => {
    setImgFailed(false);
  }, [image]);

  const updateCrop = (patch: Partial<ProfileImageCrop>) => {
    setCrop((prev) => {
      const next = { ...prev, ...patch };
      onCropChange?.(next);
      return next;
    });
  };

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const containerVariants: Variants = {
    rest: { transform: 'translate3d(0, 0, 0) scale(1)' },
    hover:
      shouldAnimate && !cropOpen && !photoOnly
        ? {
            transform: 'translate3d(0, -3px, 0) scale(1.015)',
            transition: { type: 'spring', stiffness: 400, damping: 28, mass: 0.6 },
          }
        : {},
  };

  const imageVariants: Variants = {
    rest: { transform: `scale(${crop.scale})` },
    hover:
      shouldAnimate && !cropOpen
        ? { transform: `scale(${Math.min(2, crop.scale + 0.035)})` }
        : { transform: `scale(${crop.scale})` },
  };

  const contentVariants: Variants = {
    hidden: { opacity: 0, y: 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: 'spring',
        stiffness: 400,
        damping: 28,
        mass: 0.6,
        staggerChildren: 0.06,
        delayChildren: 0.08,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 12, scale: 0.97 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { type: 'spring', stiffness: 400, damping: 25, mass: 0.5 },
    },
  };

  const letterVariants: Variants = {
    hidden: { opacity: 0, scale: 0.85 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: { type: 'spring', damping: 10, stiffness: 220, mass: 0.7 },
    },
  };

  const fadeColor = dark ? '11, 11, 14' : '17, 17, 17';
  const focusRingClass = dark
    ? 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]'
    : 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]';

  return (
    <motion.div
      data-slot="profile-hover-card"
      initial="rest"
      whileHover="hover"
      variants={containerVariants}
      style={
        {
          borderRadius: flushLeft ? '0 30px 30px 0' : '30px',
          cornerShape: 'superellipse(2.05)',
          border: dark ? '1px solid #2A2A33' : '1px solid rgba(17, 17, 17, 0.08)',
          ...(flushLeft ? { borderLeft: 'none' } : {}),
          boxShadow: dark
            ? '0 22px 44px -18px rgba(0, 0, 0, 0.72)'
            : '0 22px 44px -18px rgba(17, 17, 17, 0.24)',
          backgroundColor: dark ? '#131318' : '#18181B',
          fontFamily: '"Allo", "Inter", system-ui, sans-serif',
        } as React.CSSProperties
      }
      className={cn(
        'group relative h-[380px] w-full overflow-hidden text-[#F7F7F8]',
        photoOnly ? 'cursor-default' : 'cursor-pointer',
        className,
      )}
    >
      {/* Full-bleed high-dimension cover photo with live objectPosition & zoom */}
      {!imgFailed && image ? (
        <motion.img
          src={image}
          alt={name}
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onError={() => setImgFailed(true)}
          style={{
            objectPosition: `${crop.x}% ${crop.y}%`,
            transformOrigin: `${crop.x}% ${crop.y}%`,
          }}
          className="absolute inset-0 w-full h-full object-cover"
          variants={imageVariants}
          animate={cropOpen ? { scale: crop.scale } : undefined}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          draggable={false}
        />
      ) : (
        <div
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle at 50% 30%, #27272A 0%, #131318 65%, #0B0B0E 100%)',
          }}
          className={cn(
            'absolute inset-0 flex items-center justify-center text-6xl font-bold tracking-tight text-[#F7F7F8]/20 select-none',
            !photoOnly && 'pb-28',
          )}
        >
          {initials}
        </div>
      )}

      {/* Optional GSAP-animated studio bookmark ribbon */}
      {showBookmark && (
        <BookmarkRibbon
          active={bookmarkActive}
          swayActive={bookmarkSwayActive}
          className="absolute top-0 right-5 sm:right-6 z-20"
        />
      )}

      {/* Optional monochrome crop trigger (top-right on hover or when open) */}
      {enableCrop && !imgFailed && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setCropOpen((prev) => !prev);
          }}
          aria-label={cropOpen ? 'Close photo crop controls' : 'Crop or reposition photo'}
          aria-expanded={cropOpen}
          style={{
            backgroundColor: cropOpen ? '#F7F7F8' : 'rgba(11, 11, 14, 0.62)',
            color: cropOpen ? '#0B0B0E' : '#F7F7F8',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
          }}
          className={cn(
            'absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]',
            cropOpen
              ? 'opacity-100'
              : 'opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100',
            focusRingClass,
          )}
        >
          <Crop size={12} aria-hidden="true" />
          <span>{cropOpen ? 'Done' : 'Crop'}</span>
        </button>
      )}

      {/* Inline monochrome crop controls */}
      {enableCrop && cropOpen && !imgFailed && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            backgroundColor: 'rgba(11, 11, 14, 0.80)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            borderRadius: '20px',
          }}
          className="absolute inset-x-3 bottom-3 z-20 p-3.5 space-y-2.5 text-[#F7F7F8]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { label: 'Top', y: 12 },
                  { label: 'Center', y: 50 },
                  { label: 'Bottom', y: 88 },
                ] as const
              ).map((preset) => {
                const isActive = Math.abs(crop.y - preset.y) <= 6;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateCrop({ y: preset.y })}
                    style={{
                      backgroundColor: isActive ? '#F7F7F8' : 'rgba(255,255,255,0.12)',
                      color: isActive ? '#0B0B0E' : '#F7F7F8',
                    }}
                    className="rounded-full px-2.5 py-1 text-[10px] font-semibold border-0 cursor-pointer transition-colors"
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setCrop(DEFAULT_CROP);
                onCropChange?.(DEFAULT_CROP);
              }}
              aria-label="Reset photo crop"
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium text-[#A1A1AA] hover:text-[#F7F7F8] bg-transparent border-0 cursor-pointer"
            >
              <RotateCcw size={11} aria-hidden="true" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-[10px] text-[#A1A1AA]">
            <label className="space-y-1 block">
              <span className="flex justify-between tabular-nums">
                <span>X</span>
                <span className="text-[#F7F7F8]">{crop.x}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={crop.x}
                onChange={(e) => updateCrop({ x: Number(e.target.value) })}
                className="w-full h-1 accent-[#F7F7F8] cursor-pointer"
              />
            </label>
            <label className="space-y-1 block">
              <span className="flex justify-between tabular-nums">
                <span>Y</span>
                <span className="text-[#F7F7F8]">{crop.y}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={crop.y}
                onChange={(e) => updateCrop({ y: Number(e.target.value) })}
                className="w-full h-1 accent-[#F7F7F8] cursor-pointer"
              />
            </label>
            <label className="space-y-1 block">
              <span className="flex justify-between tabular-nums">
                <span>Zoom</span>
                <span className="text-[#F7F7F8]">{crop.scale.toFixed(1)}x</span>
              </span>
              <input
                type="range"
                min={1}
                max={1.8}
                step={0.05}
                value={crop.scale}
                onChange={(e) => updateCrop({ scale: Number(e.target.value) })}
                className="w-full h-1 accent-[#F7F7F8] cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* Optional text/stats/CTA overlay — omitted entirely in photoOnly mode */}
      {!photoOnly && (
        <>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `linear-gradient(to top, rgba(${fadeColor}, 0.94) 0%, rgba(${fadeColor}, 0.45) 38%, rgba(${fadeColor}, 0.08) 65%, rgba(${fadeColor}, 0) 100%)`,
            }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 h-44 pointer-events-none"
            style={{
              backdropFilter: 'blur(2px)',
              WebkitBackdropFilter: 'blur(2px)',
              maskImage: 'linear-gradient(to top, black 0%, black 42%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to top, black 0%, black 42%, transparent 100%)',
            }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 h-24 pointer-events-none"
            style={{
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
              maskImage: 'linear-gradient(to top, black 0%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to top, black 0%, transparent 100%)',
            }}
          />

          <motion.div
            variants={contentVariants}
            initial={shouldAnimate ? 'hidden' : 'visible'}
            animate="visible"
            className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 space-y-3"
          >
            <motion.div variants={itemVariants} className="flex items-center gap-2">
              <motion.h2
                className="text-2xl font-bold tracking-tight"
                style={{ color: '#F7F7F8', fontFamily: '"Allo", "Inter", system-ui, sans-serif' }}
                variants={{ visible: { transition: { staggerChildren: 0.02 } } }}
              >
                {name.split('').map((letter, index) => (
                  <motion.span key={index} variants={letterVariants} className="inline-block">
                    {letter === ' ' ? '\u00A0' : letter}
                  </motion.span>
                ))}
              </motion.h2>
              {isVerified && (
                <motion.div
                  variants={itemVariants}
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#F7F7F8] text-[#0B0B0E]"
                  whileHover={shouldAnimate ? { scale: 1.12, rotate: 6 } : undefined}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                </motion.div>
              )}
            </motion.div>

            {description && (
              <motion.p
                variants={itemVariants}
                className="text-xs sm:text-sm leading-relaxed line-clamp-2"
                style={{ color: '#D4D4D8' }}
              >
                {description}
              </motion.p>
            )}

            <motion.div variants={itemVariants} className="flex items-center gap-5 pt-0.5">
              <div className="flex items-center gap-1.5 text-xs" style={{ color: '#D4D4D8' }}>
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="font-semibold" style={{ color: '#F7F7F8' }}>
                  {followers}
                </span>
                <span className="text-[11px]">{followersLabel}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs" style={{ color: '#D4D4D8' }}>
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="font-semibold" style={{ color: '#F7F7F8' }}>
                  {following}
                </span>
                <span className="text-[11px]">{followingLabel}</span>
              </div>
            </motion.div>

            {onFollow && (
              <motion.button
                type="button"
                variants={itemVariants}
                onClick={onFollow}
                style={{
                  backgroundColor: '#F7F7F8',
                  color: '#0B0B0E',
                  borderRadius: '9999px',
                  border: 0,
                }}
                className={cn(
                  'w-full h-10 text-xs font-semibold tracking-tight transition-opacity hover:opacity-90 cursor-pointer',
                  focusRingClass,
                )}
              >
                {ctaLabel}
              </motion.button>
            )}
          </motion.div>
        </>
      )}
    </motion.div>
  );
}

export default ProfileHoverCard;
