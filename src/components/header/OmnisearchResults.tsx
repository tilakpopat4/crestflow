import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Search, Users, ClipboardList, FileText, ArrowRight } from 'lucide-react';
import { Client, WorkItem, Invoice } from '../../types';
import { formatInvoiceNumber } from '../../lib/invoiceUtils';
import StatusBadge from '../StatusBadge';

export type SearchCategory = 'all' | 'clients' | 'work' | 'invoices';

interface OmnisearchResultsProps {
  activeCategory: SearchCategory;
  setActiveCategory: (cat: SearchCategory) => void;
  totalResults: number;
  filteredClients: Client[];
  filteredWork: WorkItem[];
  filteredInvoices: Invoice[];
  clients: Client[];
  invoices: Invoice[];
  onSelectClient: (client: Client) => void;
  onSelectWork: (work: WorkItem) => void;
  onSelectInvoice: (inv: Invoice) => void;
}

/**
 * OmnisearchResults renders category filters and itemized search results
 * for clients, work logs, and invoices.
 */
export default function OmnisearchResults({
  activeCategory,
  setActiveCategory,
  totalResults,
  filteredClients,
  filteredWork,
  filteredInvoices,
  clients,
  invoices,
  onSelectClient,
  onSelectWork,
  onSelectInvoice
}: OmnisearchResultsProps) {
  const shouldReduceMotion = useReducedMotion();

  const categories = [
    { id: 'all' as const, label: `All (${totalResults})`, icon: null },
    { id: 'clients' as const, label: `Clients (${filteredClients.length})`, icon: Users },
    { id: 'work' as const, label: `Work Logs (${filteredWork.length})`, icon: ClipboardList },
    { id: 'invoices' as const, label: `Invoices (${filteredInvoices.length})`, icon: FileText }
  ];

  return (
    <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150 max-h-[80vh] flex flex-col">
      <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5 font-medium">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isSelected = activeCategory === cat.id;
            return (
              <motion.button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                className={`relative px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer outline-none select-none ${
                  isSelected
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
                }`}
              >
                {isSelected && (
                  <motion.div
                    layoutId="searchCategoryFilterIndicator"
                    className="absolute inset-0 bg-[#282828] rounded-lg shadow-2xs -z-0"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 450, damping: 35 }
                    }
                  />
                )}
                <span className="relative z-10 flex items-center gap-1">
                  {Icon && <Icon size={12} />}
                  {cat.label}
                </span>
              </motion.button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium shrink-0">
          Real-time results
        </span>
      </div>

      <div className="overflow-y-auto p-2 space-y-4 divide-y divide-slate-100 dark:divide-slate-800">
        {totalResults === 0 ? (
          <div className="p-8 text-center text-slate-500 dark:text-slate-400 space-y-2">
            <Search className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No matching records found</p>
            <p className="text-xs text-slate-400 dark:text-slate-500">Try searching for a client name, project description, reel title, or invoice ID.</p>
          </div>
        ) : (
          <>
            {(activeCategory === 'all' || activeCategory === 'clients') && filteredClients.length > 0 && (
              <div className="pt-2 first:pt-0">
                <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Users size={12} className="text-indigo-500 dark:text-indigo-400" /> Clients ({filteredClients.length})
                </div>
                <div className="mt-1 space-y-1">
                  {filteredClients.map((client) => (
                    <button
                      key={client.id}
                      onClick={() => onSelectClient(client)}
                      className="w-full text-left p-3 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 rounded-xl transition-all flex items-center justify-between group cursor-pointer border border-transparent hover:border-indigo-100 dark:hover:border-indigo-900/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-bold flex items-center justify-center text-sm shrink-0">
                          {client.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-xs md:text-sm text-slate-900 dark:text-slate-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-400 flex items-center gap-2">
                            {client.name}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-3 mt-0.5">
                            {client.email && <span>{client.email}</span>}
                            {client.phone && <span>{client.phone}</span>}
                            <span>Rate: ₹{client.defaultRate}/reel</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1 shrink-0">
                        View Client <ArrowRight size={13} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(activeCategory === 'all' || activeCategory === 'work') && filteredWork.length > 0 && (
              <div className="pt-2 first:pt-0">
                <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <ClipboardList size={12} className="text-indigo-500 dark:text-indigo-400" /> Work Logs ({filteredWork.length})
                </div>
                <div className="mt-1 space-y-1">
                  {filteredWork.map((work) => {
                    const client = clients.find((c) => c.id === work.clientId);
                    return (
                      <button
                        key={work.id}
                        onClick={() => onSelectWork(work)}
                        className="w-full text-left p-3 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 rounded-xl transition-all flex items-center justify-between group cursor-pointer border border-transparent hover:border-indigo-100 dark:hover:border-indigo-900/50"
                      >
                        <div className="flex items-center gap-3 min-w-0 pr-2">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold flex items-center justify-center text-xs shrink-0">
                            <ClipboardList size={16} className="text-slate-600 dark:text-slate-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-xs md:text-sm text-slate-900 dark:text-slate-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-400 truncate">
                              {work.description}
                            </div>
                            <div className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-2.5 mt-0.5 flex-wrap">
                              <span className="font-medium text-slate-600 dark:text-slate-400">
                                {client ? client.name : 'Unknown Client'}
                              </span>
                              <span>•</span>
                              <span>{new Date(work.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                              <span>•</span>
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                ₹{(work.quantity * work.rate).toLocaleString('en-IN')}
                              </span>
                              <span>•</span>
                              <StatusBadge status={work.status === 'Invoiced' ? 'Invoiced' : 'Pending'} />
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1 shrink-0">
                          View Log <ArrowRight size={13} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(activeCategory === 'all' || activeCategory === 'invoices') && filteredInvoices.length > 0 && (
              <div className="pt-2 first:pt-0">
                <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText size={12} className="text-indigo-500 dark:text-indigo-400" /> Invoices ({filteredInvoices.length})
                </div>
                <div className="mt-1 space-y-1">
                  {filteredInvoices.map((inv) => (
                    <button
                      key={inv.id}
                      onClick={() => onSelectInvoice(inv)}
                      className="w-full text-left p-3 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 rounded-xl transition-all flex items-center justify-between group cursor-pointer border border-transparent hover:border-indigo-100 dark:hover:border-indigo-900/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          #{inv.id.substring(0, 4).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-xs md:text-sm text-slate-900 dark:text-slate-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-400 flex items-center gap-2">
                            <span>{formatInvoiceNumber(inv, invoices)}</span>
                            <span className="text-slate-400 dark:text-slate-600 font-normal">•</span>
                            <span>{inv.clientName}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-2 mt-0.5">
                            <span>{new Date(inv.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                            <span>•</span>
                            <span className="font-bold text-slate-900 dark:text-slate-200">
                              ₹{inv.totalAmount.toLocaleString('en-IN')}
                            </span>
                            <span>•</span>
                            <StatusBadge status={inv.status} />
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1 shrink-0">
                        View Invoice <ArrowRight size={13} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
