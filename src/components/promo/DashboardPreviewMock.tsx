import React from 'react';
import {
  IndianRupee,
  Clock,
  TrendingUp,
  AlertCircle,
  Search,
  ChevronLeft,
  Users,
  ClipboardList,
  FileText,
  MessageSquare,
  UserPlus,
  Calendar,
  LayoutDashboard,
  Globe,
} from 'lucide-react';
import Logo from '../Logo';

/**
 * High-fidelity visual preview of the CrestFlow application dashboard using the 8-color palette.
 */
export const DashboardPreviewMock: React.FC = () => {
  return (
    <div className="relative mx-auto mt-6 sm:mt-10 w-full max-w-6xl xl:max-w-7xl text-left select-none flex-1 flex flex-col justify-end">
      <div className="rounded-t-xl border-t border-x border-border-default bg-bg-app overflow-hidden flex flex-col w-full flex-1 min-h-[460px] sm:min-h-[520px] lg:min-h-[560px]">
        <div className="flex flex-1 bg-bg-app overflow-hidden">
          {/* Left Navigation Sidebar */}
          <div className="hidden md:flex w-48 shrink-0 flex-col justify-between border-r border-border-default bg-bg-surface p-3 text-xs">
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-1.5 px-1 py-0.5">
                  <Logo className="w-5 h-5 shrink-0" />
                  <span className="font-bold text-text-primary tracking-tight text-xs">CrestFlow</span>
                  <span className="text-[10px] uppercase bg-pill-active-bg text-pill-active-fg px-1.5 py-0.5 rounded-full font-semibold ml-auto">
                    PRO
                  </span>
                  <ChevronLeft className="size-3.5 text-text-secondary ml-1" strokeWidth={1.5} />
                </div>
                <p className="text-[10px] text-text-secondary px-1 mt-0.5">Freelancing Client Manager</p>
              </div>

              <div className="space-y-0.5 text-text-secondary font-medium text-xs">
                <div className="flex h-7 items-center gap-2 rounded-lg bg-pill-active-bg px-2 text-pill-active-fg font-semibold">
                  <LayoutDashboard className="size-3.5" strokeWidth={1.5} />
                  <span>Dashboard</span>
                </div>
                <div className="flex h-7 items-center gap-2 px-2">
                  <Users className="size-3.5" strokeWidth={1.5} />
                  <span>Clients</span>
                </div>
                <div className="flex h-7 items-center gap-2 px-2">
                  <ClipboardList className="size-3.5" strokeWidth={1.5} />
                  <span>Work Log</span>
                </div>
                <div className="flex h-7 items-center gap-2 px-2">
                  <FileText className="size-3.5" strokeWidth={1.5} />
                  <span>Invoices</span>
                </div>
                <div className="flex h-7 items-center gap-2 px-2">
                  <MessageSquare className="size-3.5" strokeWidth={1.5} />
                  <span>Reviews</span>
                </div>
                <div className="flex h-7 items-center gap-2 px-2">
                  <UserPlus className="size-3.5" strokeWidth={1.5} />
                  <span>Requests</span>
                </div>
                <div className="flex h-7 items-center gap-2 px-2">
                  <Globe className="size-3.5" strokeWidth={1.5} />
                  <span>Portfolio</span>
                </div>
              </div>
            </div>
          </div>

          {/* Main App Workspace */}
          <div className="flex-1 flex flex-col min-w-0 bg-bg-app">
            {/* Global Header Bar */}
            <div className="h-11 border-b border-border-default px-3 sm:px-4 flex items-center justify-between gap-3 text-xs bg-bg-surface">
              <div className="flex-1 max-w-xs sm:max-w-sm bg-input-bg border border-input-border rounded-lg px-2.5 py-1 flex items-center gap-2 text-text-secondary text-xs">
                <Search className="size-3 shrink-0 text-text-secondary" strokeWidth={1.5} />
                <span className="truncate">Search clients, invoices...</span>
                <span className="ml-auto text-[10px] text-text-secondary bg-bg-surface-raised border border-border-default px-1 rounded">⌘K</span>
              </div>

              <div className="flex items-center gap-2 text-text-secondary text-xs shrink-0">
                <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                  <Calendar className="size-3 text-text-secondary" strokeWidth={1.5} />
                  <span>280 days worked</span>
                </span>
                <span className="text-xs text-text-primary bg-bg-surface-raised border border-border-default px-2 py-0.5 rounded-full">
                  Pro: 22 days left
                </span>
              </div>
            </div>

            {/* Dashboard Content Canvas */}
            <div className="flex-1 p-4 sm:p-5 overflow-hidden flex flex-col justify-between space-y-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-text-primary tracking-tight">Dashboard</h2>
                <p className="text-xs text-text-secondary">Financial overview &amp; payment cycles</p>
              </div>

              {/* 4 Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="bg-bg-surface-raised border border-border-default rounded-lg p-3">
                  <div className="flex items-center justify-between text-[10px] text-text-secondary font-medium">
                    <span>TOTAL EARNED THIS MONTH</span>
                    <IndianRupee className="size-3 text-text-primary" strokeWidth={1.5} />
                  </div>
                  <p className="mt-1 text-sm sm:text-base font-bold text-text-primary tabular-figures tracking-tight">₹10,000</p>
                </div>

                <div className="bg-bg-surface-raised border border-border-default rounded-lg p-3">
                  <div className="flex items-center justify-between text-[10px] text-text-secondary font-medium">
                    <span>TOTAL DUE</span>
                    <Clock className="size-3 text-text-secondary" strokeWidth={1.5} />
                  </div>
                  <p className="mt-1 text-sm sm:text-base font-bold text-text-primary tabular-figures tracking-tight">₹0</p>
                </div>

                <div className="hidden sm:block bg-bg-surface-raised border border-border-default rounded-lg p-3">
                  <div className="flex items-center justify-between text-[10px] text-text-secondary font-medium">
                    <span>OVERDUE AMOUNT</span>
                    <AlertCircle className="size-3 text-text-secondary" strokeWidth={1.5} />
                  </div>
                  <p className="mt-1 text-sm sm:text-base font-bold text-text-primary tabular-figures tracking-tight">₹0</p>
                </div>

                <div className="hidden sm:block bg-bg-surface-raised border border-border-default rounded-lg p-3">
                  <div className="flex items-center justify-between text-[10px] text-text-secondary font-medium">
                    <span>INVOICES ISSUED</span>
                    <TrendingUp className="size-3 text-text-secondary" strokeWidth={1.5} />
                  </div>
                  <p className="mt-1 text-sm sm:text-base font-bold text-text-primary tabular-figures tracking-tight">1</p>
                </div>
              </div>

              {/* Net Revenue Comparison Chart (Monochrome + 1 Red Peak Point) */}
              <div className="flex-1 bg-bg-surface-raised border border-border-default rounded-lg p-3 sm:p-4 flex flex-col justify-between min-h-[140px]">
                <div className="flex items-start justify-between gap-2 pb-1">
                  <div>
                    <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider block">
                      NET REVENUE BY MONTH, INR
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-text-primary tracking-tight mt-0.5">
                      Collected ₹36,700 of ₹36,700 invoiced (100% matched)
                    </p>
                  </div>
                  <div className="hidden sm:flex items-center gap-3 text-[10px] text-text-secondary">
                    <span className="flex items-center gap-1.5 text-text-primary">
                      <span className="w-2.5 h-0.5 bg-text-primary inline-block"></span> Net Revenue
                    </span>
                    <span className="flex items-center gap-1.5 text-text-secondary">
                      <span className="w-2.5 h-0.5 border-t border-dashed border-text-secondary inline-block"></span> Invoiced
                    </span>
                  </div>
                </div>

                <div className="relative w-full h-24 sm:h-32 my-1">
                  <svg className="w-full h-full overflow-visible" viewBox="0 0 600 100" preserveAspectRatio="none">
                    <line x1="40" y1="20" x2="590" y2="20" stroke="#616161" strokeWidth="1" />
                    <line x1="40" y1="50" x2="590" y2="50" stroke="#616161" strokeWidth="1" />
                    <line x1="40" y1="80" x2="590" y2="80" stroke="#616161" strokeWidth="1" />

                    <text x="35" y="24" fill="#AAAAAA" fontSize="9" textAnchor="end">₹36k</text>
                    <text x="35" y="54" fill="#AAAAAA" fontSize="9" textAnchor="end">₹20k</text>
                    <text x="35" y="84" fill="#AAAAAA" fontSize="9" textAnchor="end">₹0k</text>

                    <path
                      d="M 60 80 L 115 80 L 170 80 L 225 80 L 280 80 L 335 78 L 390 55 L 445 68 L 500 80 L 560 20"
                      fill="none"
                      stroke="#AAAAAA"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />

                    <path
                      d="M 60 80 L 115 80 L 170 80 L 225 80 L 280 80 L 335 80 L 390 80 L 445 80 L 500 80 L 560 20"
                      fill="none"
                      stroke="#F1F1F1"
                      strokeWidth="2"
                    />

                    <circle cx="560" cy="20" r="4" fill="#E1002D" />
                    <rect x="535" y="6" width="32" height="14" rx="3" fill="#121212" stroke="#616161" strokeWidth="1" />
                    <text x="551" y="16" fill="#F1F1F1" fontSize="8" fontWeight="bold" textAnchor="middle">₹36k</text>
                  </svg>
                </div>

                <div className="flex justify-between pl-8 pr-3 text-[10px] text-text-secondary tabular-figures">
                  <span>Feb</span>
                  <span>Mar</span>
                  <span>Apr</span>
                  <span>May</span>
                  <span>Jun</span>
                  <span>Jul</span>
                  <span>Aug</span>
                  <span>Sep</span>
                  <span>Oct</span>
                  <span className="text-text-primary font-bold">Nov</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPreviewMock;
