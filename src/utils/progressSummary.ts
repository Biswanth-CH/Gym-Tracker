import type { AttendanceMap, DateKey } from '../types/gym';
import { compareWeightPeriods, type WeightComparison, type WeightPoint } from './bodyWeightAnalytics';
import { calculateRangeStats, type PeriodStats, type TrackerContext } from './consistencyUtils';
import { addDays, endOfMonth, mondayIndex, parseDateKey, startOfMonth, toDateKey, formatDayMonth, formatMonth, formatMonthYear } from './dateUtils';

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

/** `number` counts the weeks of a month, from 1. */
function weekRange(monday: Date, number: number, todayKey: DateKey): PeriodRange {
  const start = toDateKey(monday);
  const periodEnd = toDateKey(addDays(monday, 6));
  return { start, periodEnd, end: periodEnd < todayKey ? periodEnd : todayKey, label: `Week ${number} (${formatDayMonth(start)} to ${formatDayMonth(periodEnd)})`, shortLabel: `Week ${number}` };
}

function monthRange(year: number, month: number, todayKey: DateKey): PeriodRange {
  const first = startOfMonth(year, month);
  const start = toDateKey(first);
  const periodEnd = toDateKey(endOfMonth(first.getFullYear(), first.getMonth()));
  return {
    start,
    periodEnd,
    end: periodEnd < todayKey ? periodEnd : todayKey,
    label: formatMonthYear(first.getFullYear(), first.getMonth()),
    shortLabel: formatMonth(first.getFullYear(), first.getMonth(), 'short'),
  };
}

/**
 * Every week (Monday to Sunday) with a day in this month, or January to December of this year, oldest first.
 * `before` is the week or month in front of them, to compare the first one with.
 */
export function calendarRanges(todayKey: DateKey, period: SummaryPeriod): { before: PeriodRange; ranges: PeriodRange[] } {
  const today = parseDateKey(todayKey);
  const year = today.getFullYear();
  if (period === 'month') return { before: monthRange(year, -1, todayKey), ranges: Array.from({ length: 12 }, (_, month) => monthRange(year, month, todayKey)) };
  const first = startOfMonth(year, today.getMonth());
  const last = endOfMonth(year, today.getMonth());
  const ranges: PeriodRange[] = [];
  const monday = addDays(first, -mondayIndex(first));
  for (let day = monday; day <= last; day = addDays(day, 7)) ranges.push(weekRange(day, ranges.length + 1, todayKey));
  return { before: weekRange(addDays(monday, -7), 0, todayKey), ranges };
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

export interface CalendarSummary {
  /** The weeks of this month or the months of this year, also the ones still to come. */
  periods: PeriodSummary[];
  /** The one in front of the first, for comparing. */
  before: PeriodSummary;
  /** Where today is. Everything after it is still to come. */
  now: number;
}

/** What the "This week" and "This month" chart shows. */
export function summarizeCalendar(
  todayKey: DateKey,
  period: SummaryPeriod,
  attendance: AttendanceMap,
  context: TrackerContext,
  selectionsByDate: ReadonlyMap<DateKey, readonly string[]>,
  weights: readonly WeightPoint[],
): CalendarSummary {
  const { before, ranges } = calendarRanges(todayKey, period);
  const summarize = (range: PeriodRange, previous: PeriodRange | null) => summarizePeriod(range, previous, attendance, context, selectionsByDate, weights);
  return {
    periods: ranges.map((range, index) => summarize(range, ranges[index - 1] ?? before)),
    before: summarize(before, null),
    now: ranges.findIndex((range) => range.start <= todayKey && todayKey <= range.periodEnd),
  };
}

/** The seven dates (Monday → Sunday) of the week containing `todayKey`. */
export function weekDateKeys(todayKey: DateKey): DateKey[] {
  const today = parseDateKey(todayKey);
  const monday = addDays(today, -mondayIndex(today));
  return Array.from({ length: 7 }, (_, index) => toDateKey(addDays(monday, index)));
}
