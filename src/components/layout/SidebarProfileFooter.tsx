import React from 'react';
import { LogOut, Download } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'motion/react';
import { User } from 'firebase/auth';
import { UserProfile } from '../../types';
import { usePwaInstall } from '../../hooks/usePwaInstall';

interface SidebarProfileFooterProps {
  user?: User;
  profile?: UserProfile | null;
  onEditProfile?: () => void;
  onLogout?: () => void;
  activeTab: string;
  isIconOnly: boolean;
  shouldReduceMotion: boolean | null;
}

/**
 * SidebarProfileFooter renders the user profile avatar and account details
 * at the bottom of the navigation sidebar, animating smoothly between full and icon-only modes.
 */
export const SidebarProfileFooter: React.FC<SidebarProfileFooterProps> = ({
  user,
  profile,
  onEditProfile,
  onLogout,
  activeTab,
  isIconOnly,
  shouldReduceMotion,
}) => {
  const { isInstallable, isInstalled, promptInstall } = usePwaInstall();

  return (
    <div
      className={clsx(
        "hidden md:flex flex-col border-t border-border-default transition-all duration-150",
        isIconOnly ? "p-2 items-center gap-2" : "px-5 py-4 gap-3"
      )}
    >
      <div className={clsx("flex w-full", isIconOnly ? "flex-col items-center gap-2" : "items-center justify-between gap-2")}>
        <button
          type="button"
          onClick={onEditProfile}
          className={clsx(
            "flex items-center overflow-hidden rounded-[8px] transition-all duration-150 text-left cursor-pointer border-0 group",
            isIconOnly ? "justify-center p-1.5" : "space-x-2.5 flex-1 min-w-0 p-1.5",
            activeTab === 'profile'
              ? "bg-bg-app text-text-primary font-medium cf-nav-active-3d"
              : "bg-transparent hover:bg-bg-app/70 text-text-secondary hover:text-text-primary"
          )}
          title={isIconOnly ? (profile?.name || user?.displayName || 'Profile Settings') : "Open Profile Settings"}
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt="Profile"
              className="w-8 h-8 rounded-full shrink-0"
              referrerPolicy="no-referrer"
              decoding="async"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-avatar-bg text-avatar-fg flex items-center justify-center text-xs font-semibold shrink-0">
              {(profile?.name || user?.displayName)?.charAt(0) || 'U'}
            </div>
          )}
          <AnimatePresence initial={false}>
            {!isIconOnly && (
              <motion.div
                key="profile-details"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, width: 0 }}
                transition={{ duration: 0.15 }}
                className="flex-1 min-w-0 overflow-hidden whitespace-nowrap"
              >
                <p className="text-xs font-semibold truncate text-text-primary">
                  {profile?.name || user?.displayName || 'User Account'}
                </p>
                <p className="text-[11px] truncate mt-0.5 text-text-secondary">
                  {profile?.professionalTitle || user?.email || 'View Profile'}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </button>

        <div className="flex items-center shrink-0 gap-1">
          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={() => promptInstall()}
              className="text-text-secondary hover:text-text-primary p-2 rounded-lg hover:bg-bg-app/70 transition-colors duration-150 cursor-pointer border-0 bg-transparent"
              title="Install CrestFlow App"
              aria-label="Install CrestFlow App"
            >
              <Download size={16} strokeWidth={1.5} />
            </button>
          )}

          {onLogout && (
            <button
              onClick={onLogout}
              className="text-text-secondary hover:text-text-primary p-2 rounded-lg hover:bg-bg-app/70 transition-colors duration-150 cursor-pointer border-0 bg-transparent"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {!isIconOnly && (
        <div className="pt-2 border-t border-border-default text-[11px] leading-snug text-text-secondary">
          <p>© 2026 Built in India</p>
          <p className="mt-0.5 opacity-80">Version 1.1.0</p>
        </div>
      )}
    </div>
  );
};
