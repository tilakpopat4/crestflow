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
        "hidden md:flex border-t border-border-default transition-all duration-150",
        isIconOnly ? "p-2 flex-col items-center gap-2" : "p-4 items-center justify-between gap-2"
      )}
    >
      <button
        type="button"
        onClick={onEditProfile}
        className={clsx(
          "flex items-center overflow-hidden rounded-lg transition-colors duration-150 text-left cursor-pointer border-0 group",
          isIconOnly ? "justify-center p-1.5" : "space-x-3 flex-1 min-w-0 p-1.5",
          activeTab === 'profile'
            ? "bg-pill-active-bg text-pill-active-fg font-semibold"
            : "bg-transparent hover:bg-pill-hover-bg text-pill-inactive-fg hover:text-pill-hover-fg"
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
              <p className={clsx("text-sm font-semibold truncate transition-colors duration-150", activeTab === 'profile' ? "text-pill-active-fg" : "text-text-primary")}>
                {profile?.name || user?.displayName || 'User Account'}
              </p>
              <p className={clsx("text-xs truncate mt-0.5", activeTab === 'profile' ? "text-pill-active-fg" : "text-text-secondary")}>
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
            className="text-pill-inactive-fg hover:text-pill-hover-fg p-2 rounded-lg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
            title="Install CrestFlow App"
            aria-label="Install CrestFlow App"
          >
            <Download size={16} strokeWidth={1.5} />
          </button>
        )}

        {onLogout && (
          <button
            onClick={onLogout}
            className="text-pill-inactive-fg hover:text-pill-hover-fg p-2 rounded-lg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={16} strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
};
