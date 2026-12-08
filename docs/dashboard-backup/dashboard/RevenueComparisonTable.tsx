import React from 'react';
import { MonthDataPoint, formatCurrency, calculateChange } from './chartUtils';

interface RevenueComparisonTableProps {
  months: MonthDataPoint[];
  hasPrevYearData: boolean;
}

export const RevenueComparisonTable: React.FC<RevenueComparisonTableProps> = ({
  months,
  hasPrevYearData,
}) => {
  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-border-default bg-bg-surface">
      <table className="w-full text-left text-xs whitespace-nowrap">
        <thead className="sticky top-0 bg-table-header-bg border-b border-table-divider text-xs uppercase tracking-wider font-semibold text-table-header-fg">
          <tr>
            <th scope="col" className="px-4 py-3">Month</th>
            <th scope="col" className="px-4 py-3 text-right">Paid Revenue</th>
            <th scope="col" className="px-4 py-3 text-right">
              {hasPrevYearData ? 'Year before' : 'Invoiced'}
            </th>
            <th scope="col" className="px-4 py-3 text-right">Change</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-table-divider text-text-secondary">
          {months.map((p) => {
            const ch = calculateChange(p.now, p.prev);
            return (
              <tr
                key={`tbl-${p.year}-${p.month}`}
                className="h-12 hover:bg-table-row-hover transition-colors duration-150"
              >
                <th
                  scope="row"
                  className="px-4 py-3 font-medium text-text-primary"
                >
                  {p.shortMonth} {p.year}
                </th>
                <td className="px-4 py-3 text-right font-medium text-text-primary tabular-figures">
                  {formatCurrency(p.now)}
                </td>
                <td className="px-4 py-3 text-right text-text-secondary tabular-figures">
                  {formatCurrency(p.prev)}
                </td>
                <td className="px-4 py-3 text-right font-medium tabular-figures text-text-primary">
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

