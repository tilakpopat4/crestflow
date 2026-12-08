import React from 'react';
import { MonthDataPoint, formatCurrency, calculateChange } from './chartUtils';
import './dashboard-hero-kpi.css';

interface RevenueComparisonTableProps {
  months: MonthDataPoint[];
  hasPrevYearData: boolean;
}

export const RevenueComparisonTable: React.FC<RevenueComparisonTableProps> = ({
  months,
  hasPrevYearData,
}) => {
  return (
    <div className="cf-dash-table-card mt-4 overflow-x-auto">
      <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
        <thead className="sticky top-0 bg-table-header-bg border-b border-table-divider text-[11px] uppercase tracking-[0.06em] font-semibold text-table-header-fg cf-dash-hero-sub">
          <tr>
            <th scope="col" className="px-4 py-3">Month</th>
            <th scope="col" className="px-4 py-3 text-right">Paid Revenue</th>
            <th scope="col" className="px-4 py-3 text-right">
              {hasPrevYearData ? 'Year before' : 'Invoiced'}
            </th>
            <th scope="col" className="px-4 py-3 text-right">Change</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-table-divider text-text-secondary cf-dash-allo-inside">
          {months.map((p) => {
            const ch = calculateChange(p.now, p.prev);
            return (
              <tr
                key={`tbl-${p.year}-${p.month}`}
                className="h-12 hover:bg-table-row-hover transition-colors duration-150"
              >
                <th scope="row" className="px-4 py-3 font-medium text-text-primary">
                  {p.shortMonth} {p.year}
                </th>
                <td className="cf-dash-allo-num px-4 py-3 text-right text-text-primary tabular-figures">
                  {formatCurrency(p.now)}
                </td>
                <td className="cf-dash-allo-inside px-4 py-3 text-right text-text-secondary tabular-figures">
                  {formatCurrency(p.prev)}
                </td>
                <td className="cf-dash-allo-num px-4 py-3 text-right text-text-primary tabular-figures">
                  {`${ch < 0 ? '−' : '+'}${Math.abs(ch).toFixed(1)}%`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default RevenueComparisonTable;
