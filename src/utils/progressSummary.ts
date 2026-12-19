import type { AttendanceMap, DateKey } from '../types/gym';
import { compareWeightPeriods, type WeightComparison, type WeightPoint } from './bodyWeightAnalytics';
import { calculateRangeStats, type PeriodStats, type TrackerContext } from './consistencyUtils';
import { addDays, endOfMonth, mondayIndex, parseDateKey, startOfMonth, toDateKey } from './dateUtils';

/**
 * Weekly / monthly workout summaries (Phase 9). Built only from existing calculations:
 * attendance → `calculateRangeStats` (same numbers as the Consistency page), body weight →
 * `compareWeightPeriods` (same as the weight card), logged exercises → the daily exercise
 * selections. Nothing is stored.
 */

export type SummaryPeriod = 'week' | 'month';

export interface PeriodRange {
  start: DateKey;
  /** Inclusive; for the current period this is today. */
  end: DateKey;
  /** Full period end (may be after today). */
  periodEnd: DateKey;
  label: string;
  shortLabel: string;
}

export interface PeriodSummary {
  range: PeriodRange;
  attendance: PeriodStats;
  /** Distinct exercise variations logged as "today's variation" in the period. */
  exercisesLogged: number;
  /** Days with at least one logged exercise. */
  workoutDays: number;
  weight: WeightComparison;
}

const shortDate = (key: DateKey) => parseDateKey(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const monthName = (date: Date, style: 'long' | 'short') => date.toLocaleDateString(undefined, { month: style, year: style === 'long' ? 'numeric' : undefined });

/** The last `count` weeks (Monday–Sunday) or months, oldest first; the last one contains today. */
export function periodRanges(todayKey: DateKey, period: SummaryPeriod, count: number): PeriodRange[] {
  const today = parseDateKey(todayKey);
  const ranges: PeriodRange[] = [];
  for (let back = count - 1; back >= 0; back -= 1) {
    if (period === 'week') {
      const monday = addDays(today, -mondayIndex(today) - back * 7);
      const sunday = addDays(monday, 6);
      const start = toDateKey(monday);
      const periodEnd = toDateKey(sunday);
      ranges.push({ start, periodEnd, end: periodEnd < todayKey ? periodEnd : todayKey, label: `Week of ${shortDate(start)}`, shortLabel: shortDate(start) });
    } else {
      const first = startOfMonth(today.getFullYear(), today.getMonth() - back);
      const last = endOfMonth(first.getFullYear(), first.getMonth());
      const start = toDateKey(first);
      const periodEnd = toDateKey(last);
      ranges.push({ start, periodEnd, end: periodEnd < todayKey ? periodEnd : todayKey, label: monthName(first, 'long'), shortLabel: monthName(first, 'short') });
    }
  }
  return ranges;
}

function daysBetweenInclusive(start: DateKey, end: DateKey): number {
  let count = 0;
  for (let day = parseDateKey(start); toDateKey(day) <= end; day = addDays(day, 1)) count += 1;
  return count;
}

export function summarizePeriod(
  range: PeriodRange,
  previous: PeriodRange | null,
  attendance: AttendanceMap,
  context: TrackerContext,
  selectionsByDate: ReadonlyMap<DateKey, readonly string[]>,
  weights: readonly WeightPoint[],
): PeriodSummary {
  const exercises = new Set<string>();
  let workoutDays = 0;
  for (const [date, ids] of selectionsByDate) {
    if (date < range.start || date > range.end || ids.length === 0) continue;
    workoutDays += 1;
    ids.forEach((id) => exercises.add(id));
  }
  const previousStart = previous?.start ?? toDateKey(addDays(parseDateKey(range.start), -daysBetweenInclusive(range.start, range.end)));
  const previousEnd = previous?.periodEnd ?? toDateKey(addDays(parseDateKey(range.start), -1));
  return {
    range,
    attendance: calculateRangeStats(range.start, range.end, attendance, context),
    exercisesLogged: exercises.size,
    workoutDays,
    weight: compareWeightPeriods(weights, { start: range.start, end: range.end, previousStart, previousEnd, lengthDays: daysBetweenInclusive(range.start, range.end) }),
  };
}

/** Summaries for the last `count` periods, oldest first (the last is the current period). */
export function summarizeRecentPeriods(
  todayKey: DateKey,
  period: SummaryPeriod,
  count: number,
  attendance: AttendanceMap,
  context: TrackerContext,
  selectionsByDate: ReadonlyMap<DateKey, readonly string[]>,
  weights: readonly WeightPoint[],
): PeriodSummary[] {
  const ranges = periodRanges(todayKey, period, count);
  return ranges.map((range, index) => summarizePeriod(range, ranges[index - 1] ?? null, attendance, context, selectionsByDate, weights));
}

/** The seven dates (Monday → Sunday) of the week containing `todayKey`. */
export function weekDateKeys(todayKey: DateKey): DateKey[] {
  const today = parseDateKey(todayKey);
  const monday = addDays(today, -mondayIndex(today));
  return Array.from({ length: 7 }, (_, index) => toDateKey(addDays(monday, index)));
}
