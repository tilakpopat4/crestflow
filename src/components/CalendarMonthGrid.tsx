import React from 'react';
import {
  CalendarCell,
  YearMonth,
  monthName,
  weeksOf,
  weekdayOrder
} from '../lib/calendarUtils';

export interface CellRenderInfo {
  selected?: string;
  range?: 'single' | 'start' | 'end' | 'middle' | 'preview';
  edge?: string;
  label: string;
  current?: string;
  disabled?: string;
  tab: string;
  text: string;
}

interface CalendarMonthGridProps {
  id: string;
  view: YearMonth;
  onGridKey: (event: React.KeyboardEvent) => void;
  cellInfo: (cell: CalendarCell) => CellRenderInfo;
  onPickDay: (day: number) => void;
  onFocusDay: (day: number) => void;
  onHoverDay: (event: React.PointerEvent, day: number, disabled?: string) => void;
  className?: string;
}

export const CalendarMonthGrid: React.FC<CalendarMonthGridProps> = ({
  id,
  view,
  onGridKey,
  cellInfo,
  onPickDay,
  onFocusDay,
  onHoverDay,
  className = ''
}) => {
  const weeks = weeksOf(view);
  const weekdays = weekdayOrder();

  return (
    <div className={`min-w-0 flex-1 ${className}`}>
      <table
        id={id}
        onKeyDown={onGridKey}
        role="grid"
        aria-labelledby={`${id}-caption`}
        className="w-full table-fixed border-collapse select-none"
      >
        <caption
          id={`${id}-caption`}
          className="pb-2 text-sm leading-9 font-medium text-text-primary"
        >
          {monthName(view)}
        </caption>
        <thead>
          <tr>
            {weekdays.map((name) => (
              <th
                key={name}
                scope="col"
                abbr={name}
                className="h-8 text-xs font-medium text-text-secondary"
              >
                {name.slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w} hidden={week.every((c) => !c.inMonth) ? true : undefined}>
              {week.map((c) => {
                const a = cellInfo(c);
                if (!c.inMonth) {
                  return <td key={c.day} className="p-0" />;
                }

                return (
                  <td
                    key={c.day}
                    aria-selected={a.selected === 'true' ? true : a.selected === 'false' ? false : Boolean(a.selected)}
                    data-range={a.range}
                    data-edge={a.edge}
                    className="group p-0 first:rounded-l-lg last:rounded-r-lg aria-selected:bg-bg-surface data-[range=end]:rounded-r-lg data-[range=preview]:bg-bg-surface data-[range=single]:rounded-lg data-[range=start]:rounded-l-lg"
                  >
                    <button
                      type="button"
                      tabIndex={Number(a.tab)}
                      aria-label={a.label}
                      aria-current={a.current as any}
                      aria-disabled={a.disabled === 'true' ? true : a.disabled === 'false' ? false : Boolean(a.disabled)}
                      onClick={() => !a.disabled && onPickDay(c.day)}
                      onFocus={() => onFocusDay(c.day)}
                      onPointerEnter={(e) => onHoverDay(e, c.day, a.disabled)}
                      className="relative flex h-9 sm:h-10 w-full cursor-pointer items-center justify-center rounded-lg text-xs sm:text-sm text-text-primary tabular-figures transition-colors duration-150 group-data-edge:bg-pill-active-bg group-data-edge:text-pill-active-fg group-data-edge:font-semibold hover:bg-pill-hover-bg group-data-edge:hover:bg-btn-primary-hover group-data-[range=middle]:hover:bg-pill-hover-bg focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring aria-disabled:cursor-not-allowed aria-disabled:text-text-secondary aria-disabled:hover:bg-transparent aria-[current=date]:font-semibold aria-[current=date]:after:absolute aria-[current=date]:after:bottom-1.5 aria-[current=date]:after:left-1/2 aria-[current=date]:after:size-1 aria-[current=date]:after:-translate-x-1/2 aria-[current=date]:after:rounded-full aria-[current=date]:after:bg-current motion-reduce:transition-none"
                    >
                      {a.text}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

