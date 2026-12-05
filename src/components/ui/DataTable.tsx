import React from 'react';
import { cn } from '@/lib/utils';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  render?: (row: T, index: number) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
  width?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T, index: number) => string | number;
  onRowClick?: (row: T) => void;
  emptyState?: React.ReactNode;
  className?: string;
}

/**
 * Standard Design System DataTable.
 * Uses bg-surface-raised headers, uppercase column labels, bg-surface-raised row hover,
 * and tabular numeric right alignment.
 */
export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  onRowClick,
  emptyState,
  className,
}: DataTableProps<T>) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div
      className={cn(
        "w-full overflow-x-auto rounded-[12px] border border-border-default bg-bg-app select-none",
        className
      )}
    >
      <table className="w-full text-left border-collapse">
        <thead className="sticky top-0 bg-table-header-bg z-10">
          <tr className="border-b border-table-divider">
            {columns.map((col) => (
              <th
                key={col.key}
                style={{ width: col.width }}
                className={cn(
                  "py-3.5 px-4 text-[11px] font-semibold uppercase tracking-[0.05em] text-table-header-fg select-none whitespace-nowrap",
                  col.align === 'right' && "text-right",
                  col.align === 'center' && "text-center",
                  col.className
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-table-divider text-sm">
          {data.map((row, idx) => (
            <tr
              key={keyExtractor(row, idx)}
              onClick={() => onRowClick?.(row)}
              className={cn(
                "h-12 transition-colors duration-150 group",
                onRowClick ? "cursor-pointer hover:bg-table-row-hover" : "hover:bg-table-row-hover"
              )}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    "py-3 px-4 text-text-primary whitespace-nowrap",
                    col.align === 'right' && "text-right tabular-figures",
                    col.align === 'center' && "text-center",
                    col.className
                  )}
                >
                  {col.render ? col.render(row, idx) : (row as any)[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
