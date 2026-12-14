import { useMemo, useState } from "react";
import type { Invoice } from "../../types";
import { BarChart, type BarDatum } from "@/components/ui/xevrion-bar-chart";
import type { RevenueSeriesMode } from "./CorbelRevenueTooltip";
import { RevenueChartEmptyState } from "./RevenueChartEmptyState";
import { RevenueChartHeader } from "./RevenueChartHeader";
import { buildMonthlyDataFromInvoices, formatCompact, formatCurrency } from "./chartUtils";
import "./corbel-revenue-chart.css";
import "./dashboard-hero-kpi.css";

const AXIS_STEPS = [
  250, 500, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 25000,
  30000, 40000, 50000, 75000, 100000, 150000, 250000, 500000,
];

function computeAxisMax(values: number[]): number {
  const peak = Math.max(...values, 1000);
  const target = peak * 1.08;
  const step = AXIS_STEPS.find((s) => s * 4 >= target) ?? Math.ceil(target / 4);
  return step * 4;
}

interface RevenueComparisonChartProps {
  invoices?: Invoice[];
  freelanceStartDate?: string | null;
  workItems?: { date?: string | number; createdAt?: number | string; [key: string]: any }[];
  onNavigateToInvoices?: () => void;
  chartHeight?: number;
  showGridLines?: boolean;
  showAvgLine?: boolean;
}

/**
 * Monochrome dashboard revenue graph powered by the Xevrion BarChart UI component
 * with spring height transitions, dataset switching, and CrestFlow invoice data.
 */
export function RevenueComparisonChart({
  invoices,
  freelanceStartDate,
  workItems,
  onNavigateToInvoices,
  chartHeight,
  showGridLines = false,
  showAvgLine = true,
}: RevenueComparisonChartProps) {
  const { data, hasData, hasPrevYearData } = useMemo(
    () => buildMonthlyDataFromInvoices(invoices, freelanceStartDate, workItems),
    [invoices, freelanceStartDate, workItems]
  );

  const [series, setSeries] = useState<RevenueSeriesMode>("now");

  const values = useMemo(() => data.map((point) => point[series]), [data, series]);

  const barData = useMemo<BarDatum[]>(
    () =>
      data.map((point) => ({
        label: point.shortMonth,
        value: point[series] ?? 0,
        meta: `${point.shortMonth} ${point.year}`,
      })),
    [data, series]
  );

  if (!hasData || data.length === 0) {
    return <RevenueChartEmptyState onNavigateToInvoices={onNavigateToInvoices} />;
  }

  const max = computeAxisMax(values);
  const ticks = [0, max * 0.25, max * 0.5, max * 0.75, max];
  const totalAmount = values.reduce((sum, v) => sum + v, 0);
  const earningMonthsCount = values.filter((v) => v > 0).length;
  const avg = earningMonthsCount > 0 ? totalAmount / earningMonthsCount : 0;
  const firstPoint = data[0];
  const sinceLabel = firstPoint ? `Since ${firstPoint.shortMonth} ${firstPoint.year}` : "";

  return (
    <div className="cf-cb-chart-shell flex flex-1 h-full flex-col justify-between">
      <RevenueChartHeader
        totalAmount={totalAmount}
        sinceLabel={sinceLabel}
        series={series}
        hasPrevYearData={hasPrevYearData}
        onSeriesChange={(next) => setSeries(next)}
      />

      <div className="relative pt-3">
        {/* Semantic token baseline hairline marker */}
        <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0" aria-hidden="true">
          <line className="stroke-border-default stroke-bg-surface-raised" x1="0" y1="0" x2="100%" y2="0" />
        </svg>

        <BarChart
          data={barData}
          max={max}
          ticks={ticks}
          unit="rupees"
          suffix=""
          label={`Monthly net revenue trend (${series === "now" ? "Paid" : "Invoiced"})`}
          className="w-full cf-dash-allo-inside"
          tickGutterClassName="w-10 max-sm:w-8"
          plotHeight={chartHeight}
          showGridLines={showGridLines}
          formatTick={(tick) => (tick < 50 ? "₹0" : formatCompact(Math.round(tick)))}
          formatTooltip={(datum) => (
            <span className="cf-dash-allo-num text-xs font-semibold tabular-nums">
              {datum.meta ? `${datum.meta} · ` : ""}
              {formatCurrency(datum.value)}
            </span>
          )}
          averageValue={showAvgLine && avg > 0 ? avg : undefined}
          averageLabel={showAvgLine && avg > 0 ? `avg ${formatCompact(Math.round(avg))}` : undefined}
        />
      </div>
    </div>
  );
}

export default RevenueComparisonChart;
