# Main Dashboard Legacy Code Backup (`f2cced5`)

Archived snapshot of CrestFlow's original main dashboard implementation before rebuilding the dashboard piece by piece using shadcn + ObsidianUI primitives on `main`.

> [!NOTE]
> All files in this folder are exact copies retrieved from `main` at commit `f2cced5` (`src/components/DashboardTab.tsx`, `src/components/dashboard/*`, `src/hooks/useDashboardBackup.ts`, `src/components/ui/StatCard.tsx`). Placed under `docs/dashboard-backup/` so TypeScript (`tsconfig.json` includes `src` and `worker`) and Vite (`vite build`) do not compile stale duplicate modules.

## Archived Files

- `DashboardTab.tsx` (268 lines) — Top-level container wired in `src/components/layout/AppRouterView.tsx`
- `useDashboardBackup.ts` (86 lines) — JSON export/import and legacy `localStorage` migration (`clients`, `monthlyWork`)
- `StatCard.tsx` (84 lines) — Shared KPI metric card (also used by `ClientDashboard`, `ClientOnboardingTab`, `InvoiceMetrics`, `PortfolioRequestsPanel`)
- `dashboard/chartUtils.ts` (203 lines) — `buildMonthlyDataFromInvoices`, `formatCurrency`, `formatCompact`, `calculateChange`, `MonthDataPoint`
- `dashboard/RevenueComparisonChart.tsx` (299 lines) — Interactive pointer/keyboard monthly scrubber + SVG/CSS chart
- `dashboard/RevenueChartHeader.tsx` (102 lines) — Chart header + `Last 12m` / `Invoiced` / `Year before` toggles
- `dashboard/RevenueChartEmptyState.tsx` (44 lines) — Zero-data empty state with invoicing CTA
- `dashboard/RevenueScrubberColumns.tsx` (93 lines) — Active crosshair marker + floating comparison tooltip
- `dashboard/RevenueComparisonTable.tsx` (59 lines) — Expandable tabular view of monthly paid vs comparison revenue
- `dashboard/DashboardRecentInvoices.tsx` (127 lines) — Recent 8 active-client invoices table with status toggle & delete
- `dashboard/DashboardMilestoneBanner.tsx` (51 lines) — Freelancing journey / anniversary summary banner
- `dashboard/DashboardWorkspaceTools.tsx` (128 lines) — Unused/earlier extracted Workspace Tools block (inline version currently lives in `DashboardTab.tsx`)
- `references/fernly-project-dashboard.tsx` — Complete retrieved Fernly project dashboard component pasted as visual/component reference
- `references/corbel-sales-dashboard.part.tsx` — Recovered portion (`Sparkline` onward truncated by the conversation log cap) of the Corbel sales dashboard reference pasted in the same prompt

## Core Business Logic & Contracts to Preserve During Piece-by-Piece Rebuild

1. **Props & Routing (`AppRouterView.tsx`)**:
   - `{ user, profile, onNavigateToClients, onNavigateToWork, onNavigateToInvoices, onEditProfile }`
2. **Live Data vs Explorer Sample Mode**:
   - `isExploring = access.state === 'none'`; `liveUid = !isExploring ? user?.uid : undefined`
   - Collections via `useFirestore`: `'clients'`, `'invoices'`, `'workItems'` (`SAMPLE_CLIENTS`, `SAMPLE_INVOICES`, `SAMPLE_WORK_ITEMS` when exploring)
   - Background overdue/due notifier: `usePaymentDueNotifier(user, clients, invoices, workItems)`
3. **Computed KPIs (`metrics`)**:
   - **Earned / Month**: Paid invoices whose `lastPaymentDate || inv.date` falls in the current month/year
   - **Total Due**: `Pending` invoices for non-closed clients
   - **Overdue**: `Pending` invoices past `inv.date + (client.paymentCycleDays || 30) * 86400000` for non-closed clients
   - **Issued**: Count of invoices whose `inv.date` falls in the current month/year
4. **Actions & Modals**:
   - `handleExportCsvFiles()` via `buildClientsCsv`, `buildWorkItemsCsv`, `buildInvoicesCsv` + `downloadExportFile` + `trackAccessEvent('export_clicked', ...)`
   - `toggleInvoiceStatus(id)` -> opens `PaymentDateModal`, `handleConfirmPaymentDate(id, ts)` updates invoice (`Paid`/`Pending`) + client `lastPaymentDate`
   - `deleteInvoice(id)` -> resets linked `workItems` back to `'Uninvoiced'` and removes invoice
5. **Existing Test Contracts Referencing `DashboardTab.tsx`**:
   - `tests/admin-ai-summarizer-toggle.test.ts` (guards AI Summarizer behind `useAiSummarizerConfig` / `isAiEnabled`)
   - `tests/notification-bell.test.ts` (must NOT render inline payment reminders banner)
   - `tests/promise-and-onboarding.test.ts` (verifies the 4 top KPI metrics & collapsible Workspace Tools)
   - `tests/tab-layout-consistency.test.ts` (imports `buildMonthlyDataFromInvoices`, verifies `<RevenueComparisonChart`, no `DashboardClientRevenue`)
   - `tests/trial-ending-reminder.test.ts` (must NOT render `TrialProgressCard`)
   - `tests/visual-and-copy-fixes.test.ts` (dark chart tokens)
