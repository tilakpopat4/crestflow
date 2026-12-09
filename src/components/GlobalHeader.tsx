import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Lock, LogOut, Plus } from "lucide-react";
import { User } from "firebase/auth";
import { useFirestore } from "../hooks/useFirestore";
import { Client, WorkItem, Invoice, UserProfile } from "../types";
import { Tab } from "../App";
import { calculateWorkJourney } from "../lib/anniversary";
import { SubscriptionState } from "../hooks/useSubscription";
import { useAccess } from "../hooks/useAccess";
import { SAMPLE_CLIENTS, SAMPLE_INVOICES, SAMPLE_WORK_ITEMS } from "../data/sampleWorkspaceData";
import { useGlobalHeaderSearch } from "../hooks/useGlobalHeaderSearch";
import NotificationBellPopover from "./notifications/NotificationBellPopover";
import JourneyStatusPopover from "./header/JourneyStatusPopover";
import { ExpandableSearchPill } from "./header/ExpandableSearchPill";
import { useTrialEndingNotifier } from "../hooks/useTrialEndingNotifier";
import { resolveUserAvatarUrl } from "../shared/avatarUtils";
import { useViewportScale } from "../lib/viewportScale";
import { CrestFlowGlassLogo } from "./ui/liquid-glass-logo-reveal";
import "./ui/bubble-dock-nav.css";
import "./header/floating-top-bar.css";
import "./dashboard/dashboard-hero-kpi.css";

interface GlobalHeaderProps {
  user: User | null;
  activeTab: Tab;
  setActiveTab: (tab: Tab, query?: string) => void;
  onSearchSelect?: (type: "client" | "work" | "invoice", id: string, query?: string) => void;
  globalQuery: string;
  setGlobalQuery: (query: string) => void;
  profile?: UserProfile | null;
  onEditProfile?: () => void;
  onOpenAnniversaryModal?: () => void;
  onLogout?: () => void;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
  onNavigateToPricing?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

/**
 * Backgroundless floating G2-bubble top bar matching the landing-page logo pill aesthetic.
 */
export default function GlobalHeader({
  user,
  activeTab,
  setActiveTab,
  onSearchSelect,
  globalQuery,
  setGlobalQuery,
  profile,
  onEditProfile,
  onOpenAnniversaryModal,
  onLogout,
  onNavigateToPricing,
}: GlobalHeaderProps) {
  useViewportScale(true);
  const reduced = useReducedMotion();
  const journey = calculateWorkJourney(profile?.freelanceStartDate);
  const avatarUrl = resolveUserAvatarUrl(profile?.photoURL, user?.photoURL);
  const access = useAccess();
  useTrialEndingNotifier(user, access.state, access.validUntil);
  const isExploring = access.state === "none";
  const liveUid = !isExploring ? user?.uid : undefined;

  const { data: fsClients } = useFirestore<Client>("clients", liveUid);
  const { data: fsWorkItems } = useFirestore<WorkItem>("workItems", liveUid);
  const { data: fsInvoices } = useFirestore<Invoice>("invoices", liveUid);

  const clients = isExploring ? SAMPLE_CLIENTS : fsClients;
  const workItems = isExploring ? SAMPLE_WORK_ITEMS : fsWorkItems;
  const invoices = isExploring ? SAMPLE_INVOICES : fsInvoices;

  const search = useGlobalHeaderSearch({
    clients,
    workItems,
    invoices,
    globalQuery,
    setActiveTab,
    onSearchSelect,
  });

  const handleIssueInvoice = () => {
    if (!access.requireAccess("create_invoice", "Create and issue new client invoices.")) return;
    setActiveTab("invoice");
  };

  return (
    <header className="cf-bubble-g2-scope pointer-events-none sticky top-0 z-30 bg-transparent px-4 sm:px-6 lg:px-8 pt-[max(env(safe-area-inset-top),0.65rem)] pb-0.5 transition-colors duration-150">
      <div className="w-full flex items-center justify-between gap-2.5 sm:gap-3">
        <div className="pointer-events-auto flex items-center shrink-0">
          <CrestFlowGlassLogo onClick={() => setActiveTab("dashboard")} />
          <span className="sr-only">CrestFlow</span>
        </div>

        <div className="pointer-events-auto flex items-center justify-end gap-2 shrink-0 min-w-0">
          <ExpandableSearchPill
            search={search}
            clients={clients}
            invoices={invoices}
            globalQuery={globalQuery}
            setGlobalQuery={setGlobalQuery}
          />

          <NotificationBellPopover
            user={user}
            clients={clients}
            invoices={invoices}
            workItems={workItems}
            onNavigateToClients={() => setActiveTab("clients")}
            onNavigateToPricing={onNavigateToPricing}
          />

          <JourneyStatusPopover
            journey={journey}
            isOpen={search.showJourneyMenu}
            onToggle={() => search.setShowJourneyMenu((v) => !v)}
            onClose={() => search.setShowJourneyMenu(false)}
            onEditProfile={onEditProfile}
            onOpenAnniversaryModal={onOpenAnniversaryModal}
            menuRef={search.journeyMenuRef}
          />

          {activeTab !== "invoice" && (
            <motion.button
              type="button"
              onClick={handleIssueInvoice}
              whileHover={reduced ? undefined : { y: -2, scale: 1.03 }}
              whileTap={reduced ? undefined : { scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="cf-top-issue-pill cf-dash-allo-inside inline-flex h-11 items-center gap-1.5 px-3.5 sm:px-5 text-xs font-medium cursor-pointer shrink-0"
              aria-label={access.canWrite ? "Issue Invoice" : "Issue Invoice (unlock required)"}
            >
              {access.canWrite ? (
                <Plus size={14} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Lock size={13} strokeWidth={2} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Issue Invoice</span>
              <span className="sm:hidden">Issue</span>
            </motion.button>
          )}

          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            {onEditProfile && (
              <button
                type="button"
                onClick={onEditProfile}
                className="cf-top-bubble flex h-11 w-11 items-center justify-center cursor-pointer"
                title="Open Profile Settings"
                aria-label="Open Profile Settings"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Profile"
                    className="w-7 h-7 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                    decoding="async"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-avatar-bg text-avatar-fg flex items-center justify-center text-xs font-semibold">
                    {(profile?.name || user?.displayName)?.charAt(0) || "U"}
                  </div>
                )}
              </button>
            )}

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="cf-top-bubble flex h-11 w-11 items-center justify-center text-pill-inactive-fg hover:text-text-primary cursor-pointer"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={16} strokeWidth={1.6} />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
