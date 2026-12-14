import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Search, X } from "lucide-react";
import { Client, Invoice, WorkItem } from "../../types";
import GlobalSearchDropdown from "./GlobalSearchDropdown";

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
  invoices: Invoice[];
  globalQuery: string;
  setGlobalQuery: (q: string) => void;
  align?: "left" | "right";
  expandedWidth?: number;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Floating G2 bubble search pill that starts compact and expands smoothly on click or Cmd/Ctrl+K.
 */
export function ExpandableSearchPill({
  search,
  clients,
  invoices,
  globalQuery,
  setGlobalQuery,
  align = "right",
  expandedWidth = 310,
}: ExpandableSearchPillProps) {
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(() => Boolean(globalQuery));

  const isExpanded = expanded || search.isOpen || globalQuery.trim().length > 0;

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        setExpanded(true);
      } else if (e.key === "/" && !(document.activeElement instanceof HTMLInputElement)) {
        setExpanded(true);
      } else if (e.key === "Escape" && !globalQuery) {
        setExpanded(false);
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [globalQuery]);

  const handleOpenSearch = () => {
    setExpanded(true);
    search.setIsOpen(true);
    requestAnimationFrame(() => search.inputRef.current?.focus());
  };

  const handleClearOrCollapse = () => {
    setGlobalQuery("");
    search.setIsOpen(false);
    setExpanded(false);
  };

  return (
    <div ref={search.searchRef} className="relative flex items-center">
      <motion.div
        layout
        initial={false}
        animate={{ width: isExpanded ? expandedWidth : 44 }}
        whileHover={!isExpanded && !reduced ? { y: -2, scale: 1.04 } : undefined}
        transition={reduced ? { duration: 0 } : { duration: 0.34, ease: EASE_OUT }}
        className="cf-top-bubble relative flex h-11 max-w-[calc(100vw-8.5rem)] items-center overflow-hidden"
      >
        {!isExpanded ? (
          <button
            type="button"
            onClick={handleOpenSearch}
            aria-label="Open workspace search"
            title="Search clients, work items, invoices (⌘K)"
            className="flex h-11 w-11 items-center justify-center border-0 bg-transparent text-inherit cursor-pointer"
          >
            <Search size={17} strokeWidth={1.8} aria-hidden="true" />
          </button>
        ) : (
          <div className="flex h-11 w-full items-center pl-3.5 pr-2">
            <Search
              size={16}
              strokeWidth={1.75}
              className="mr-2.5 shrink-0 text-text-secondary pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={search.inputRef}
              type="text"
              value={globalQuery}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                search.setIsOpen(true);
              }}
              onFocus={() => {
                setExpanded(true);
                search.setIsOpen(true);
              }}
              onBlur={() => {
                window.setTimeout(() => {
                  if (!globalQuery.trim() && !search.searchRef.current?.contains(document.activeElement)) {
                    setExpanded(false);
                    search.setIsOpen(false);
                  }
                }, 140);
              }}
              placeholder="Search clients, work, invoices..."
              className="min-w-0 flex-1 border-0 bg-transparent text-sm text-input-fg placeholder:text-input-placeholder focus:outline-none"
            />
            <button
              type="button"
              onClick={handleClearOrCollapse}
              title={globalQuery ? "Clear search" : "Close search"}
              aria-label={globalQuery ? "Clear search" : "Close search"}
              className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary cursor-pointer"
            >
              <X size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
      </motion.div>

      {isExpanded && search.isOpen && search.cleanQuery.length > 0 && (
        <div
          className={`absolute ${
            align === "left" ? "left-0" : "right-0"
          } top-full w-[min(24rem,calc(100vw-2rem))] z-50`}
        >
          <GlobalSearchDropdown
            activeCategory={search.activeCategory}
            setActiveCategory={search.setActiveCategory}
            clients={clients}
            filteredClients={search.filteredClients}
            filteredWork={search.filteredWork}
            filteredInvoices={search.filteredInvoices}
            invoices={invoices}
            onSelectClient={(c) => {
              search.handleSelectClient(c);
              setExpanded(false);
            }}
            onSelectWork={(w) => {
              search.handleSelectWork(w);
              setExpanded(false);
            }}
            onSelectInvoice={(inv) => {
              search.handleSelectInvoice(inv);
              setExpanded(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
