import React, { useState, useEffect } from 'react';
import { db, auth, googleProvider } from '../firebase';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { Users, UserCheck, ShieldCheck, RefreshCw, ArrowLeft, ArrowUpRight, LogOut, Mail, History, Compass, Zap, Tag } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import AdminQuickExecute from './admin/AdminQuickExecute';
import AdminWhitelistManager from './admin/AdminWhitelistManager';
import AdminUserSubscriptions from './admin/AdminUserSubscriptions';
import AdminUsersManager from './admin/AdminUsersManager';
import AdminEmailManager from './admin/AdminEmailManager';
import AdminPlatformHistory from './admin/AdminPlatformHistory';
import AdminSitemapManager from './admin/AdminSitemapManager';
import AdminDiscountsManager from './admin/AdminDiscountsManager';
import NotFoundScreen from './NotFoundScreen';
import { useSubscriptionConfig } from '../lib/subscriptionConfig';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useAdminUsersAndHistory } from '../hooks/useAdminUsersAndHistory';
import { logAdminAudit } from '../lib/adminExecutionService';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import { isDedicatedAdminHostname, MAIN_APP_URL } from '../shared/adminHost';

type AdminSection = 'execute' | 'subscriptions' | 'discounts' | 'history' | 'whitelist' | 'admins' | 'email' | 'sitemap';

interface AdminTabProps {
  user?: User | null;
  onNavigateBack?: () => void;
}

/**
 * Admin Command Center.
 * Authenticated via Google Login; restricted to tilakpopat2007@gmail.com and admin_users in Firestore.
 */
export default function AdminTab({ user: propUser, onNavigateBack }: AdminTabProps = {}) {
  const currentUser = propUser ?? auth.currentUser;
  const { isAdmin, isSuperAdmin, loading: adminAuthLoading, adminEmails } = useAdminAuth(currentUser);
  const { isEnabled: isSubscriptionEnabled, setEnabled: setSubscriptionEnabled } = useSubscriptionConfig();
  const [togglingSubscription, setTogglingSubscription] = useState(false);
  const [activeSection, setActiveSection] = useState<AdminSection | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const { users, stats: unifiedStats, loading: loadingUnified, refresh: refreshUnified } =
    useAdminUsersAndHistory(isAdmin);
  const [whitelistCount, setWhitelistCount] = useState(0);

  const fetchWhitelistStats = async () => {
    if (!isAdmin) return;
    try {
      const wlSnap = await getDocs(query(collection(db, 'subscription_whitelist'), limit(200)));
      setWhitelistCount(wlSnap.size);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'subscription_whitelist');
      } catch (wrapped) {
        console.warn('Error fetching Firestore whitelist stats:', wrapped);
      }
    }
  };

  useEffect(() => {
    if (isAdmin) fetchWhitelistStats();
  }, [isAdmin]);

  const handleToggleSubscription = async (newVal: boolean) => {
    setTogglingSubscription(true);
    try { await setSubscriptionEnabled(newVal); }
    catch (err) { console.error('Failed to toggle subscription:', err); setStatusMessage('Failed to update subscription status.'); }
    finally { setTogglingSubscription(false); }
  };

  const handleRefreshAll = () => { fetchWhitelistStats(); refreshUnified(); };

  const handleSwitchAccount = async () => {
    try { await signOut(auth); await signInWithPopup(auth, googleProvider); }
    catch (err: any) { if (err?.code !== 'auth/popup-closed-by-user') setStatusMessage(`Sign in error: ${err?.message || 'Unable to sign in.'}`); }
  };

  const isStandaloneAdminHost =
    typeof window !== 'undefined' && isDedicatedAdminHostname(window.location.hostname);

  const handleExitToApp = () => {
    if (isStandaloneAdminHost) {
      window.location.assign(MAIN_APP_URL);
      return;
    }
    onNavigateBack?.();
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/admin/sso-cookie', { method: 'DELETE', credentials: 'include' }).catch(() => {});
      await signOut(auth);
      if (!isStandaloneAdminHost) onNavigateBack?.();
    } catch (err) {
      console.error('Error signing out:', err);
    }
  };

  if (adminAuthLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-bg-app text-text-secondary text-xs">
        Checking access...
      </div>
    );
  }

  if (!isAdmin) {
    return <NotFoundScreen onBack={handleExitToApp} />;
  }

  const navItems = [
    { id: 'execute' as const, label: 'Quick Execute', description: 'Run admin grants, overrides, and quick actions', icon: Zap },
    { id: 'subscriptions' as const, label: 'User Subscriptions', description: 'Inspect active plans, renewals, and payments', icon: Users },
    { id: 'discounts' as const, label: 'Discounts & Coupons', description: 'Manage plan discounts, durations, and coupon codes', icon: Tag },
    { id: 'history' as const, label: 'Platform History', description: 'Audit logs, billing events, and user timelines', icon: History },
    { id: 'whitelist' as const, label: 'VIP Whitelist', description: 'Grant or revoke complimentary Pro access', icon: UserCheck },
    { id: 'admins' as const, label: 'Admin Accounts', description: 'Manage administrator emails and permissions', icon: ShieldCheck },
    { id: 'email' as const, label: 'Email & Mailer', description: 'Automated triggers, campaigns, and delivery logs', icon: Mail },
    { id: 'sitemap' as const, label: 'Portal Sitemap & Pages', description: 'Inspect all live app and public portal routes', icon: Compass },
  ];
  const activeItem = navItems.find((item) => item.id === activeSection) || null;

  return (
    <div className="p-4 md:p-8 pt-1 md:pt-2 pb-24 max-w-[1440px] mx-auto space-y-6 text-text-primary w-full min-w-0">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border-default pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Admin Command Center</h1>
          <div className="text-xs text-text-secondary flex items-center gap-1.5 mt-1 flex-wrap">
            <span>Signed in as:</span>
            <span className="font-semibold text-text-secondary font-mono">{currentUser?.email}</span>
            {isSuperAdmin && <span className="text-text-primary font-medium">(Super Admin)</span>}
          </div>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {(onNavigateBack || isStandaloneAdminHost) && (
            <button onClick={handleExitToApp} className="px-3.5 py-2 bg-bg-surface hover:bg-bg-surface-raised text-text-secondary rounded-lg text-sm font-medium transition-colors duration-120 cursor-pointer border-0 inline-flex items-center gap-1.5">
              <ArrowLeft className="w-4 h-4" /><span>Exit to App</span>
            </button>
          )}
          <button onClick={handleRefreshAll} className="p-2 text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-surface transition-colors duration-120 border-0 cursor-pointer" title="Refresh platform data">
            <RefreshCw className={`w-4 h-4 ${loadingUnified ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={handleSignOut} className="bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary px-3.5 py-2 rounded-lg text-sm font-medium transition-colors duration-120 cursor-pointer border-0 inline-flex items-center gap-1.5" title="Sign out of admin account">
            <LogOut className="w-4 h-4 text-text-primary" /><span>Sign Out</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div role="status" className="px-4 py-3 rounded-xl bg-bg-surface border border-input-border-error text-xs font-medium text-accent-critical flex items-center justify-between gap-2">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer text-xs font-semibold">Dismiss</button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!activeSection ? (
          <motion.div
            key="overview"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.25, 1, 0.5, 1] }}
            className="space-y-6"
          >
            {/* Platform Feature Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Subscription Feature Toggle */}
              <div className="bg-bg-surface rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4 border border-border-default">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${isSubscriptionEnabled ? 'admin-indicator-active' : 'admin-indicator-inactive'}`} />
                    <h2 className="text-base font-bold text-text-primary">Subscriptions: {isSubscriptionEnabled ? 'ACTIVE (ON)' : 'DISABLED (OFF)'}</h2>
                  </div>
                  <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                    {isSubscriptionEnabled
                      ? 'Subscriptions are active across the platform. Non-whitelisted freelancers are prompted for membership.'
                      : 'Subscriptions are turned OFF. All membership banners, upgrade buttons, and paywalls are removed.'}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-border-default">
                  <span className="text-xs sm:text-sm font-medium text-text-primary">{isSubscriptionEnabled ? 'Subscriptions ON' : 'Subscriptions OFF'}</span>
                  <button
                    type="button" role="switch" aria-checked={isSubscriptionEnabled} aria-label="Toggle Platform Subscription System"
                    onClick={() => handleToggleSubscription(!isSubscriptionEnabled)} disabled={togglingSubscription}
                    className={`admin-toggle-switch relative inline-flex items-center rounded-full transition-colors duration-150 cursor-pointer border-0 ${isSubscriptionEnabled ? 'admin-toggle-active' : 'admin-toggle-inactive'}`}
                  >
                    <span className={`admin-toggle-knob inline-block h-4 w-4 transform rounded-full transition-transform duration-150 ${isSubscriptionEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              </div>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1.5 border border-border-default">
                <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Total Freelancers</div>
                <div className="text-2xl sm:text-3xl font-bold">{unifiedStats.totalUsers}</div>
              </div>
              <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1.5 border border-border-default">
                <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Active Subscriptions</div>
                <div className="text-2xl sm:text-3xl font-bold text-text-primary">{unifiedStats.activeSubscribers}</div>
              </div>
              <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1.5 border border-border-default">
                <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">VIP Whitelist</div>
                <div className="text-2xl sm:text-3xl font-bold">{whitelistCount}</div>
              </div>
              <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1.5 border border-border-default">
                <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Admin Accounts</div>
                <div className="text-2xl sm:text-3xl font-bold">{adminEmails.length}</div>
              </div>
            </div>

            {/* 4x2 Admin Modules Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {navItems.map((sec) => {
                const Icon = sec.icon;
                return (
                  <motion.button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSection(sec.id)}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                    className="group bg-bg-surface hover:bg-bg-surface-raised border border-border-default hover:border-border-strong rounded-xl p-5 min-h-[132px] flex flex-col justify-between text-left cursor-pointer transition-colors duration-150"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="p-2 rounded-lg bg-bg-surface-raised border border-border-default text-text-primary">
                        <Icon className="w-4 h-4" />
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-150" />
                    </div>
                    <div className="space-y-1 pt-4">
                      <div className="text-sm font-semibold text-text-primary">{sec.label}</div>
                      <p className="text-xs text-text-secondary leading-snug line-clamp-2">{sec.description}</p>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={activeSection}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.25, 1, 0.5, 1] }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveSection(null)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-bg-surface hover:bg-bg-surface-raised border border-border-default text-xs font-semibold text-text-primary cursor-pointer transition-colors duration-150"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Command Center</span>
              </button>
              {activeItem && (
                <div className="inline-flex items-center gap-2 text-xs text-text-secondary">
                  <activeItem.icon className="w-3.5 h-3.5 text-text-primary" />
                  <span className="font-semibold text-text-primary">{activeItem.label}</span>
                </div>
              )}
            </div>

            {activeSection === 'execute' && <AdminQuickExecute users={users} onRefresh={handleRefreshAll} />}
            {activeSection === 'subscriptions' && <AdminUserSubscriptions users={users} loading={loadingUnified} onRefresh={refreshUnified} />}
            {activeSection === 'discounts' && <AdminDiscountsManager />}
            {activeSection === 'history' && <AdminPlatformHistory users={users} stats={unifiedStats} loading={loadingUnified} onRefresh={refreshUnified} />}
            {activeSection === 'whitelist' && <AdminWhitelistManager />}
            {activeSection === 'admins' && <AdminUsersManager currentUserEmail={currentUser?.email} />}
            {activeSection === 'email' && <AdminEmailManager users={users} />}
            {activeSection === 'sitemap' && <AdminSitemapManager />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
