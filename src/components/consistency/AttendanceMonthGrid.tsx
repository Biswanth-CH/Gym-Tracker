import { useMemo } from 'react';
import type { AttendanceMap, DateKey } from '../../types/gym';
import { getDayState, type MonthInfo, type TrackerContext } from '../../utils/consistencyUtils';
import { addDays, mondayIndex, parseDateKey, toDateKey } from '../../utils/dateUtils';
import { AttendanceCell } from './AttendanceCell';

interface AttendanceMonthGridProps {
  month: MonthInfo;
  attendance: AttendanceMap;
  context: TrackerContext;
  onSelectDate: (dateKey: DateKey) => void;
  workoutCounts?: ReadonlyMap<DateKey, number>;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Monday-first weeks of one month; `null` pads the days outside the month. Exported for tests. */
export function monthWeeks(month: Pick<MonthInfo, 'firstDayKey' | 'lastDayKey'>): (DateKey | null)[][] {
  const first = parseDateKey(month.firstDayKey);
  const cells: (DateKey | null)[] = Array.from({ length: mondayIndex(first) }, () => null);
  for (let day = first; toDateKey(day) <= month.lastDayKey; day = addDays(day, 1)) cells.push(toDateKey(day));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (DateKey | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  return weeks;
}

/**
 * Month view of the attendance calendar: a full-width, Monday-first calendar with the date
 * in every day, using the same colours and day dialog as the heatmap.
 */
export function AttendanceMonthGrid({ month, attendance, context, onSelectDate, workoutCounts }: AttendanceMonthGridProps) {
  const weeks = useMemo(() => monthWeeks(month), [month]);
  return (
    <div className="attendance-month" data-testid="attendance-month">
      <p className="attendance-month__title">
        {month.label} {month.year}
      </p>
      <div className="attendance-month__weekdays" aria-hidden="true">
        {WEEKDAYS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="attendance-month__days" role="group" aria-label={`${month.label} ${month.year}`}>
        {weeks.flat().map((dateKey, index) =>
          dateKey ? (
            <AttendanceCell
              key={dateKey}
              dateKey={dateKey}
              state={getDayState(dateKey, attendance, context)}
              isToday={dateKey === context.todayKey}
              workoutCount={workoutCounts?.get(dateKey) ?? 0}
              onSelect={onSelectDate}
              dayNumber={parseDateKey(dateKey).getDate()}
            />
          ) : (
            <span key={`pad-${index}`} className="attendance-month__pad" aria-hidden="true" />
          ),
        )}
      </div>
    </div>
  );
}
