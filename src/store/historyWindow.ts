import type { CloudTable } from '../services/cloud/tables';
import type { DateKey } from '../types/gym';
import { addDays, toDateKey } from '../utils/dateUtils';

/** Long histories open on their newest part. Older rows are read afterwards, or only when a page needs them. */
export type HistoryTable = 'attendance_records' | 'body_weight_entries' | 'daily_exercise_selections';

const HISTORY: Record<HistoryTable, { column: string; days: number }> = {
  // Enough for almost every current streak. The rest follows right after the first screen.
  attendance_records: { column: 'date', days: 120 },
  // The weight chart, its comparison and the latest value. Older weights load with Weight Data or the Year chart.
  body_weight_entries: { column: 'recorded_date', days: 400 },
  // Track shows twelve months, and nothing in the app looks further back.
  daily_exercise_selections: { column: 'date', days: 400 },
};

export function historyOf(table: CloudTable): { column: string; since: DateKey } | null {
  const history = HISTORY[table as HistoryTable];
  return history ? { column: history.column, since: toDateKey(addDays(new Date(), -history.days)) } : null;
}

/**
 * Whether a streak counted from recent rows only is certain: it ended inside them. A run of attended
 * days that reaches back to the first of them may be longer.
 */
export function streakIsCertain(streak: number, validDaysInWindow: number): boolean {
  return streak < validDaysInWindow - 1;
}
