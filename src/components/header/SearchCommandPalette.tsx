import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Search, X } from "lucide-react";
import { Client, Invoice, WorkItem } from "../../types";
import { formatInvoiceNumber } from "../../lib/invoiceUtils";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

interface SearchCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  activeCategory: "all" | "clients" | "work" | "invoices";
  setActiveCategory: (cat: "all" | "clients" | "work" | "invoices") => void;
  globalQuery: string;
  setGlobalQuery: (q: string) => void;
  cleanQuery: string;
  clients: Client[];
  workItems: WorkItem[];
  invoices: Invoice[];
  filteredClients: Client[];
  filteredWork: WorkItem[];
  filteredInvoices: Invoice[];
  onSelectClient: (client: Client) => void;
  onSelectWork: (work: WorkItem) => void;
  onSelectInvoice: (inv: Invoice) => void;
}

interface PaletteItem {
  key: string;
  title: string;
  subtitle: string;
  category: string;
  onSelect: () => void;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CATEGORIES = [
  { id: "all" as const, label: "All" },
  { id: "clients" as const, label: "Clients" },
  { id: "work" as const, label: "Work" },
  { id: "invoices" as const, label: "Invoices" },
];

/**
 * Blurred Command Palette overlay styled with CrestFlow G2 bubble geometry and Allo typography.
 */
export function SearchCommandPalette({
  isOpen, onClose, inputRef, activeCategory, setActiveCategory,
  globalQuery, setGlobalQuery, cleanQuery, clients, workItems, invoices,
  filteredClients, filteredWork, filteredInvoices,
  onSelectClient, onSelectWork, onSelectInvoice,
}: SearchCommandPaletteProps) {
  const reduced = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(0);
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [isOpen, inputRef]);

  const items = useMemo<PaletteItem[]>(() => {
    const activeClients = clients.filter((c) => !c.isClosed);
    const clientSource = cleanQuery ? filteredClients : activeClients.slice(0, 3);
    const workSource = cleanQuery
      ? filteredWork
      : workItems.filter((w) => !clients.find((c) => c.id === w.clientId)?.isClosed).slice(0, 2);
    const invSource = cleanQuery
      ? filteredInvoices
      : invoices.filter((i) => !clients.find((c) => c.id === i.clientId || c.name === i.clientName)?.isClosed).slice(0, 3);

    const list: PaletteItem[] = [];
    if (activeCategory === "all" || activeCategory === "clients") {
      clientSource.forEach((c) => list.push({
        key: `c-${c.id}`, title: c.name,
        subtitle: c.email || c.phone || `₹${c.defaultRate}/reel`,
        category: "Clients", onSelect: () => onSelectClient(c),
      }));
    }
    if (activeCategory === "all" || activeCategory === "work") {
      workSource.forEach((w) => {
        const owner = clients.find((c) => c.id === w.clientId)?.name || "Workspace";
        list.push({
          key: `w-${w.id}`, title: w.description || "Work item",
          subtitle: `${owner} · ₹${w.rate} · ${w.status || "Logged"}`,
          category: "Work", onSelect: () => onSelectWork(w),
        });
      });
    }
    if (activeCategory === "all" || activeCategory === "invoices") {
      invSource.forEach((inv) => {
        const invNo = formatInvoiceNumber(inv, invoices);
        list.push({
          key: `i-${inv.id}`, title: `${inv.clientName} · ${invNo}`,
          subtitle: `₹${Number(inv.totalAmount || 0).toLocaleString("en-IN")} · ${inv.status}`,
          category: "Invoices", onSelect: () => onSelectInvoice(inv),
        });
      });
    }
    return list.slice(0, cleanQuery ? 24 : 6);
  }, [
    cleanQuery, activeCategory, clients, workItems, invoices,
    filteredClients, filteredWork, filteredInvoices,
    onSelectClient, onSelectWork, onSelectInvoice,
  ]);

  useEffect(() => { setActiveIndex(0); }, [cleanQuery, activeCategory]);
  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
    if (!items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (e.key === "Enter" && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="search-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.01 : 0.16, ease: EASE_OUT }}
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
            style={{ willChange: "opacity", paddingTop: "var(--cf-tune-search-modal-top, 11vh)" }}
            className="fixed inset-0 z-50 flex items-start justify-center px-4 bg-text-primary/20 backdrop-blur-[10px] cf-dash-allo-inside"
          >
            <motion.div
              key="search-panel"
              data-search-palette="true"
              role="dialog"
              aria-modal="true"
              aria-label="Search workspace"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: reduced ? 0.01 : 0.18, ease: EASE_OUT }}
              style={{
                backgroundColor: "var(--bg-app)",
                maxWidth: "min(calc(100vw - 2rem), var(--cf-tune-search-modal-w, 544px))",
                ["--cf-tune-radius" as string]: "26px",
                willChange: "transform, opacity",
                backfaceVisibility: "hidden",
              }}
              className="cf-dash-bubble cf-dash-bubble-float w-full overflow-hidden"
            >
              <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border-default/50">
                <Search size={17} strokeWidth={1.85} className="text-text-secondary shrink-0" aria-hidden="true" />
                <input
                  ref={inputRef}
                  type="text"
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Search CrestFlow..."
                  aria-label="Search clients, work logs, and invoices"
                  style={{ border: "none", outline: "none", boxShadow: "none", backgroundColor: "transparent" }}
                  className="cf-dash-allo-inside min-w-0 flex-1 border-0 bg-transparent text-[14px] text-text-primary placeholder:text-input-placeholder outline-none focus:outline-none focus-visible:outline-none"
                />
                {globalQuery && (
                  <button
                    type="button"
                    onClick={() => { setGlobalQuery(""); inputRef.current?.focus(); }}
                    aria-label="Clear search query"
                    className="p-1 rounded-full text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary cursor-pointer"
                  >
                    <X size={14} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full bg-bg-surface px-2.5 py-1 text-[11px] font-medium text-text-secondary hover:text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_3px_rgba(17,17,17,0.08)] cursor-pointer shrink-0"
                >
                  Esc
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 px-4 pt-2.5 pb-1">
                <span className="cf-dash-allo-sub text-[11px] font-medium text-text-secondary">
                  {cleanQuery ? `Results (${items.length})` : "Quick Access"}
                </span>
                <div className="flex items-center gap-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                        activeCategory === cat.id
                          ? "bg-pill-active-bg text-pill-active-fg"
                          : "bg-transparent text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[54vh] overflow-y-auto px-2 pb-2.5 space-y-0.5 [scrollbar-width:thin]">
                {items.length === 0 ? (
                  <div className="py-10 text-center text-text-secondary">
                    <p className="text-sm font-medium text-text-primary">No matching records</p>
                    <p className="text-xs mt-1">Try a client name, work note, or invoice number.</p>
                  </div>
                ) : (
                  items.map((item, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={item.key}
                        ref={(el) => { itemRefs.current[idx] = el; }}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.onSelect}
                        className={`w-full text-left rounded-[16px] px-3 py-2.5 flex items-center justify-between gap-3 transition-colors duration-100 cursor-pointer ${
                          active
                            ? "bg-bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_8px_-3px_rgba(17,17,17,0.06)]"
                            : "bg-transparent hover:bg-bg-surface/60"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="cf-dash-allo-heading text-[13.5px] text-text-primary truncate">{item.title}</div>
                          <div className="text-xs text-text-secondary truncate mt-0.5">{item.subtitle}</div>
                        </div>
                        <span className="cf-dash-allo-sub text-[11px] font-medium text-text-secondary shrink-0">
                          {item.category}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}
