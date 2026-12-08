import React, { useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Download, LogOut, UserRound } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { UserProfile } from '../../types';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { resolveUserAvatarUrl } from '../../shared/avatarUtils';
import { cn } from '@/lib/utils';
import './bubble-dock-nav.css';

const LAYER_SPRING = { type: 'spring', stiffness: 560, damping: 26, mass: 0.7 } as const;
const EASE_OUT: [number, number, number, number] = [0.25, 1, 0.5, 1];

export interface BubbleDockProfileProps {
  user?: User;
  profile?: UserProfile | null;
  activeTab: string;
  onEditProfile?: () => void;
  onLogout?: () => void;
}

/**
 * Floating account bubble popover anchored inside the centered dashboard dock,
 * combining ObsidianUI layer spring transitions with Radix Popover.
 */
export const BubbleDockProfile: React.FC<BubbleDockProfileProps> = ({
  user,
  profile,
  activeTab,
  onEditProfile,
  onLogout,
}) => {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const { isInstallable, isInstalled, promptInstall } = usePwaInstall();

  const avatarUrl = resolveUserAvatarUrl(profile?.photoURL, user?.photoURL);
  const displayName = profile?.name || user?.displayName || 'User Account';
  const subtitle = profile?.professionalTitle || user?.email || 'View Profile';
  const isProfileActive = activeTab === 'profile';

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Open account menu"
          title={displayName}
          className={cn(
            'relative inline-flex h-10 w-10 items-center justify-center shrink-0 cursor-pointer cf-bubble-g2-btn transition-transform duration-150 hover:scale-[1.05]',
            isProfileActive
              ? 'cf-bubble-g2-active'
              : 'cf-bubble-g2-float-item',
          )}
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="h-8 w-8 rounded-full object-cover"
              referrerPolicy="no-referrer"
              decoding="async"
            />
          ) : (
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold cf-bubble-g2-active">
              {displayName.charAt(0).toUpperCase() || 'U'}
            </span>
          )}
        </button>
      </PopoverPrimitive.Trigger>

      <AnimatePresence>
        {open && (
          <PopoverPrimitive.Portal forceMount>
            <PopoverPrimitive.Content
              side="top"
              align="end"
              sideOffset={14}
              asChild
            >
              <motion.div
                initial={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.94, y: 10, filter: 'blur(6px)' }
                }
                animate={{
                  opacity: 1,
                  scale: 1,
                  y: 0,
                  filter: 'blur(0px)',
                  transition: reduced
                    ? { duration: 0.01 }
                    : {
                        ...LAYER_SPRING,
                        opacity: { duration: 0.16, ease: EASE_OUT },
                        filter: { duration: 0.2, ease: EASE_OUT },
                      },
                }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0.01 } }
                    : {
                        opacity: 0,
                        scale: 0.96,
                        y: 6,
                        transition: { duration: 0.14, ease: EASE_OUT },
                      }
                }
                className="cf-bubble-g2-layer cf-bubble-g2-popover z-50 w-60 p-2 outline-none"
              >
                <div className="px-3 py-2">
                  <p className="truncate text-[13px] font-semibold text-[var(--cf-dock-ink)]">
                    {displayName}
                  </p>
                  <p className="truncate text-[11.5px] text-[var(--cf-dock-muted)] mt-0.5">
                    {subtitle}
                  </p>
                </div>

                <div className="mt-1 grid gap-0.5">
                  {onEditProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onEditProfile();
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-[var(--cf-dock-ink)] hover:bg-[var(--cf-dock-hover)] cf-bubble-g2-pill cf-bubble-g2-btn cursor-pointer transition-colors duration-150"
                    >
                      <UserRound className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                      <span>Profile &amp; Settings</span>
                    </button>
                  )}

                  {isInstallable && !isInstalled && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void promptInstall();
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-[var(--cf-dock-ink)] hover:bg-[var(--cf-dock-hover)] cf-bubble-g2-pill cf-bubble-g2-btn cursor-pointer transition-colors duration-150"
                    >
                      <Download className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                      <span>Install App</span>
                    </button>
                  )}

                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void onLogout();
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-[var(--cf-dock-muted)] hover:text-[var(--cf-dock-ink)] hover:bg-[var(--cf-dock-hover)] cf-bubble-g2-pill cf-bubble-g2-btn cursor-pointer transition-colors duration-150"
                    >
                      <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </motion.div>
            </PopoverPrimitive.Content>
          </PopoverPrimitive.Portal>
        )}
      </AnimatePresence>
    </PopoverPrimitive.Root>
  );
};
