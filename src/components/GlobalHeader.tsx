import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Lock, LogOut, Plus } from "lucide-react";
import { User } from "firebase/auth";
import { useFirestore } from "../hooks/useFirestore";
import { Client, WorkItem, Invoice, UserProfile } from "../types";
import { Tab } from "../App";
import { calculateStreakAndAccountStats, calculateWorkJourney } from "../lib/anniversary";
import { SubscriptionState } from "../hooks/useSubscription";
import { useAccess } from "../hooks/useAccess";
import { SAMPLE_CLIENTS, SAMPLE_INVOICES, SAMPLE_WORK_ITEMS } from "../data/sampleWorkspaceData";
import { useGlobalHeaderSearch } from "../hooks/useGlobalHeaderSearch";
import NotificationBellPopover from "./notifications/NotificationBellPopover";
import JourneyStatusPopover from "./header/JourneyStatusPopover";
import { ExpandableSearchPill } from "./header/ExpandableSearchPill";
import Logo from "./Logo";
import { useTrialEndingNotifier } from "../hooks/useTrialEndingNotifier";
import { useViewportScale } from "../lib/viewportScale";
import { useLayoutTuner, type HeaderActionId } from "../lib/layoutTuner";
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
  const [tuner] = useLayoutTuner();
  const reduced = useReducedMotion();
  const journey = calculateWorkJourney(profile?.freelanceStartDate);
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

  const streakStats = React.useMemo(() => {
    const candidateDates = [
      user?.metadata?.creationTime,
      profile?.createdAt ? new Date(profile.createdAt).toISOString() : undefined,
      profile?.freelanceStartDate,
    ].filter((v): v is string => Boolean(v));

    const earliestCreatedAt = candidateDates.reduce<string | undefined>((earliest, cur) => {
      const curMs = Date.parse(cur);
      if (Number.isNaN(curMs)) return earliest;
      if (!earliest) return cur;
      const earliestMs = Date.parse(earliest);
      return Number.isNaN(earliestMs) || curMs < earliestMs ? cur : earliest;
    }, undefined);

    return calculateStreakAndAccountStats({
      userId: liveUid || user?.uid,
      accountCreatedAt: earliestCreatedAt,
      workDates: workItems.map((w) =>
        typeof w.date === 'number'
          ? new Date(w.date).toISOString()
          : w.date || (w.createdAt ? new Date(w.createdAt).toISOString() : undefined),
      ),
    });
  }, [liveUid, user?.uid, user?.metadata?.creationTime, profile?.createdAt, profile?.freelanceStartDate, workItems]);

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

  const issueInvoiceButton = activeTab !== "invoice" && (
    <motion.button
      type="button"
      onClick={handleIssueInvoice}
      whileHover={reduced ? undefined : { y: -2, scale: 1.03 }}
      whileTap={reduced ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      style={{ height: "calc(var(--cf-tune-search-h, 44px) * var(--cf-ui-scale, 1))" }}
      className="cf-top-issue-pill cf-dash-allo-inside inline-flex items-center gap-1.5 px-3.5 sm:px-5 text-xs font-medium cursor-pointer shrink-0"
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
  );

  const popoverAlign = tuner.headerAlign === "left" ? "left" : "right";
  const actionMap: Record<HeaderActionId, React.ReactNode> = {
    search: (
      <ExpandableSearchPill
        key="search"
        search={search}
        clients={clients}
        workItems={workItems}
        invoices={invoices}
        globalQuery={globalQuery}
        setGlobalQuery={setGlobalQuery}
      />
    ),
    streak: (
      <JourneyStatusPopover
        key="streak"
        journey={journey}
        streakStats={streakStats}
        isOpen={search.showJourneyMenu}
        onToggle={() => search.setShowJourneyMenu((v) => !v)}
        onClose={() => search.setShowJourneyMenu(false)}
        onEditProfile={onEditProfile}
        onOpenAnniversaryModal={onOpenAnniversaryModal}
        menuRef={search.journeyMenuRef}
        align={popoverAlign}
      />
    ),
    bell: (
      <NotificationBellPopover
        key="bell"
        user={user}
        clients={clients}
        invoices={invoices}
        workItems={workItems}
        onNavigateToClients={() => setActiveTab("clients")}
        onNavigateToPricing={onNavigateToPricing}
        align={popoverAlign}
      />
    ),
    issue: <React.Fragment key="issue">{issueInvoiceButton}</React.Fragment>,
  };

  const rowAlignClass =
    tuner.headerAlign === "left"
      ? "justify-start"
      : tuner.headerAlign === "between"
        ? "justify-between"
        : tuner.headerShowLogo
          ? "justify-between"
          : "justify-end";

  return (
    <header className="cf-bubble-g2-scope cf-tune-header pointer-events-none relative z-30 bg-transparent border-0 shrink-0 pt-[max(env(safe-area-inset-top),0.875rem)] sm:pt-[max(env(safe-area-inset-top),1rem)] pb-3 sm:pb-4 transition-colors duration-150">
      <div className="mx-auto w-full max-w-[1440px] px-4 md:px-8">
        <div className={`cf-dash-header-capsule pointer-events-auto flex items-center gap-3 ${rowAlignClass}`}>
        {tuner.headerShowLogo && (
          <div
            style={{
              transform:
                "translate(calc(var(--cf-tune-logo-x, 0px) * var(--cf-geo-scale, 1)), calc(var(--cf-tune-logo-y, 0px) * var(--cf-geo-scale, 1))) scale(var(--cf-tune-logo-scale, 1))",
              transformOrigin: "left center",
            }}
            className="pointer-events-auto flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0"
          >
            <button
              type="button"
              onClick={() => setActiveTab("dashboard")}
              aria-label="CrestFlow dashboard"
              style={{
                height: "calc(var(--cf-tune-logo-h, 46px) * var(--cf-ui-scale, 1))",
                paddingLeft: "calc(var(--cf-tune-logo-px, 14px) * var(--cf-ui-scale, 1))",
                paddingRight: "calc(var(--cf-tune-logo-px, 14px) * var(--cf-ui-scale, 1))",
              }}
              className="cf-top-logo-pill inline-flex items-center justify-center cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary transition-transform duration-200 hover:scale-[1.03]"
            >
              <span
                style={{ height: "calc(var(--cf-tune-logo-icon-h, 26px) * var(--cf-ui-scale, 1))" }}
                className="inline-flex items-center"
              >
                <Logo className="h-full w-auto" />
              </span>
            </button>
          </div>
        )}

        <div
          style={{
            gap: "calc(var(--cf-tune-header-gap, 10px) * var(--cf-geo-scale, 1))",
            transform:
              "translate(calc(var(--cf-tune-header-x, 0px) * var(--cf-geo-scale, 1)), calc(var(--cf-tune-header-y, 0px) * var(--cf-geo-scale, 1))) scale(var(--cf-tune-header-scale, 1))",
            transformOrigin: tuner.headerAlign === "left" ? "left center" : "right center",
          }}
          className="pointer-events-auto flex items-center shrink-0 min-w-0"
        >
          {tuner.headerOrder.map((id) => actionMap[id])}

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              style={{ height: "calc(var(--cf-tune-search-h, 44px) * var(--cf-ui-scale, 1))" }}
              className="flex md:hidden cf-top-bubble px-3 items-center justify-center text-pill-inactive-fg hover:text-text-primary cursor-pointer shrink-0"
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
