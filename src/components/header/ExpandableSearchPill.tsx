import { motion, useReducedMotion } from "motion/react";
import { Search } from "lucide-react";
import { Client, Invoice, WorkItem } from "../../types";
import { SearchCommandPalette } from "./SearchCommandPalette";

interface ExpandableSearchPillProps {
  search: {
    searchRef: React.RefObject<HTMLDivElement | null>;
    inputRef: React.RefObject<HTMLInputElement | null>;
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    activeCategory: "all" | "clients" | "work" | "invoices";
    setActiveCategory: (cat: "all" | "clients" | "work" | "invoices") => void;
    cleanQuery: string;
    filteredClients: Client[];
    filteredWork: WorkItem[];
    filteredInvoices: Invoice[];
    handleSelectClient: (client: Client) => void;
    handleSelectWork: (work: WorkItem) => void;
    handleSelectInvoice: (invoice: Invoice) => void;
  };
  clients: Client[];
  workItems?: WorkItem[];
  invoices: Invoice[];
  globalQuery: string;
  setGlobalQuery: (q: string) => void;
  align?: "left" | "right";
  expandedWidth?: number;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Compact G2 bubble Search trigger ("Search  Ctrl K") that opens the blurred Command Palette
 * without resizing inline or covering surrounding workspace cards.
 */
export function ExpandableSearchPill({
  search,
  clients,
  workItems = [],
  invoices,
  globalQuery,
  setGlobalQuery,
}: ExpandableSearchPillProps) {
  const reduced = useReducedMotion();
  const isExpanded = search.isOpen;
  const shortcutLabel =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)
      ? "⌘K"
      : "Ctrl K";

  return (
    <div ref={search.searchRef} className="relative flex items-center shrink-0">
      <motion.button
        type="button"
        onClick={() => search.setIsOpen(true)}
        whileHover={reduced ? undefined : { y: -2, scale: 1.03 }}
        whileTap={reduced ? undefined : { scale: 0.96 }}
        transition={reduced ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }}
        aria-label="Open workspace search (Ctrl+K)"
        aria-expanded={isExpanded}
        aria-haspopup="dialog"
        title="Search clients, work items, invoices (Ctrl+K)"
        className="cf-top-bubble cf-dash-allo-inside inline-flex h-11 items-center gap-2.5 px-3.5 sm:pr-2 text-xs font-medium text-text-secondary hover:text-text-primary cursor-pointer shrink-0"
      >
        <Search size={15} strokeWidth={1.85} aria-hidden="true" className="shrink-0" />
        <span className="hidden sm:inline text-[13px] font-medium text-text-secondary">
          Search
        </span>
        <kbd className="hidden sm:inline-flex items-center rounded-full bg-bg-surface px-2 py-0.5 text-[10.5px] font-medium text-text-secondary shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_2px_rgba(17,17,17,0.06)]">
          {shortcutLabel}
        </kbd>
      </motion.button>

      <SearchCommandPalette
        isOpen={search.isOpen}
        onClose={() => search.setIsOpen(false)}
        inputRef={search.inputRef}
        activeCategory={search.activeCategory}
        setActiveCategory={search.setActiveCategory}
        globalQuery={globalQuery}
        setGlobalQuery={setGlobalQuery}
        cleanQuery={search.cleanQuery}
        clients={clients}
        workItems={workItems}
        invoices={invoices}
        filteredClients={search.filteredClients}
        filteredWork={search.filteredWork}
        filteredInvoices={search.filteredInvoices}
        onSelectClient={search.handleSelectClient}
        onSelectWork={search.handleSelectWork}
        onSelectInvoice={search.handleSelectInvoice}
      />
    </div>
  );
}
