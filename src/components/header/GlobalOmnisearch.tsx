import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Client, WorkItem, Invoice } from '../../types';
import { formatInvoiceNumber } from '../../lib/invoiceUtils';
import OmnisearchResults, { SearchCategory } from './OmnisearchResults';

interface GlobalOmnisearchProps {
  globalQuery: string;
  setGlobalQuery: (query: string) => void;
  clients: Client[];
  workItems: WorkItem[];
  invoices: Invoice[];
  onSelectClient: (client: Client) => void;
  onSelectWork: (work: WorkItem) => void;
  onSelectInvoice: (inv: Invoice) => void;
}

/**
 * GlobalOmnisearch provides keyboard-navigable search across clients,
 * work items, and invoices.
 */
export default function GlobalOmnisearch({
  globalQuery,
  setGlobalQuery,
  clients,
  workItems,
  invoices,
  onSelectClient,
  onSelectWork,
  onSelectInvoice
}: GlobalOmnisearchProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('all');
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global keyboard shortcut (⌘K or /) to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isInputActive =
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement;

      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === '/' && document.activeElement !== inputRef.current && !isInputActive) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const cleanQuery = globalQuery.trim().toLowerCase();

  const filteredClients = cleanQuery
    ? clients.filter(
        (c) =>
          c.name.toLowerCase().includes(cleanQuery) ||
          (c.email && c.email.toLowerCase().includes(cleanQuery)) ||
          (c.phone && c.phone.toLowerCase().includes(cleanQuery))
      )
    : [];

  const filteredWork = cleanQuery
    ? workItems.filter((w) => {
        const client = clients.find((c) => c.id === w.clientId);
        if (client?.isClosed) return false;
        const clientName = client ? client.name.toLowerCase() : '';
        return (
          w.description.toLowerCase().includes(cleanQuery) ||
          clientName.includes(cleanQuery) ||
          (w.videoUrl && w.videoUrl.toLowerCase().includes(cleanQuery))
        );
      })
    : [];

  const filteredInvoices = cleanQuery
    ? invoices.filter((inv) => {
        const client = clients.find((c) => c.id === inv.clientId || c.name === inv.clientName);
        if (client?.isClosed) return false;
        const invoiceNo = formatInvoiceNumber(inv, invoices).toLowerCase();
        const itemsText = inv.reels ? inv.reels.map((r) => r.title).join(' ').toLowerCase() : '';
        return (
          inv.clientName.toLowerCase().includes(cleanQuery) ||
          invoiceNo.includes(cleanQuery) ||
          itemsText.includes(cleanQuery)
        );
      })
    : [];

  const totalResults = filteredClients.length + filteredWork.length + filteredInvoices.length;

  const handleSelectClient = (client: Client) => {
    setIsOpen(false);
    onSelectClient(client);
  };

  const handleSelectWork = (work: WorkItem) => {
    setIsOpen(false);
    onSelectWork(work);
  };

  const handleSelectInvoice = (inv: Invoice) => {
    setIsOpen(false);
    onSelectInvoice(inv);
  };

  return (
    <div ref={searchRef} className="relative w-full md:w-auto md:flex-1 md:max-w-2xl mx-auto md:mx-0 order-last md:order-none min-w-0">
      <div className="relative flex items-center">
        <Search size={16} className="absolute left-3 text-slate-400 dark:text-slate-500 pointer-events-none transition-colors group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={globalQuery}
          onChange={(e) => {
            setGlobalQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search clients, work items, video links, invoices..."
          className="w-full bg-slate-100/80 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs md:text-sm pl-9 pr-10 md:pr-20 py-2 md:py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 focus:border-indigo-500 dark:focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
        />
        <div className="absolute right-3 flex items-center gap-1.5">
          {globalQuery ? (
            <button
              onClick={() => {
                setGlobalQuery('');
                setIsOpen(false);
              }}
              className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-slate-400 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              title="Clear search"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md shadow-2xs pointer-events-none">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      {isOpen && cleanQuery.length > 0 && (
        <OmnisearchResults
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
          totalResults={totalResults}
          filteredClients={filteredClients}
          filteredWork={filteredWork}
          filteredInvoices={filteredInvoices}
          clients={clients}
          invoices={invoices}
          onSelectClient={handleSelectClient}
          onSelectWork={handleSelectWork}
          onSelectInvoice={handleSelectInvoice}
        />
      )}
    </div>
  );
}
