import { useId, useMemo, useState, type ReactNode } from 'react';
import { BarChart3, ChevronRight, TrendingUp } from 'lucide-react';
import { useBodyWeight } from '../../hooks/useBodyWeight';
import { useExerciseSelections } from '../../hooks/useCloud';
import type { AttendanceMap, DateKey } from '../../types/gym';
import { formatPercentage, type TrackerContext } from '../../utils/consistencyUtils';
import { summarizeRecentPeriods, type SummaryPeriod } from '../../utils/progressSummary';
import { DragSegmented } from '../ui/DragSegmented';
import { TrendLine } from '../ui/TrendLine';

interface ProgressSummaryProps {
  profileId: string;
  todayKey: DateKey;
  attendance: AttendanceMap;
  context: TrackerContext;
  /** Today's Went / Did Not Go row, shown at the top of the same card. */
  today?: ReactNode;
  onOpenMonthlyStatistics?: () => void;
}

const PERIOD_COUNT: Record<SummaryPeriod, number> = { week: 8, month: 6 };

/**
 * Weekly / monthly workout summary with one smooth line that draws itself once (Phase 9). Every number
 * comes from the shared attendance, exercise and body-weight data.
 */
export function ProgressSummary({ profileId, todayKey, attendance, context, today, onOpenMonthlyStatistics }: ProgressSummaryProps) {
  const [period, setPeriod] = useState<SummaryPeriod>('week');
  const { byDate } = useExerciseSelections(profileId);
  const { entries } = useBodyWeight(profileId);
  const headingId = useId();

  const weights = useMemo(() => entries.map((entry) => ({ date: entry.date, weightKg: entry.weightKg })), [entries]);
  const summaries = useMemo(
    () => summarizeRecentPeriods(todayKey, period, PERIOD_COUNT[period], attendance, context, byDate, weights),
    [todayKey, period, attendance, context, byDate, weights],
  );
  const current = summaries[summaries.length - 1];
  const previous = summaries[summaries.length - 2];
  const maxVisits = Math.max(1, ...summaries.map((summary) => summary.attendance.validDays));

  const visitsDelta = previous ? current.attendance.visits - previous.attendance.visits : null;
  const periodWord = period === 'week' ? 'week' : 'month';

  const compare =
    visitsDelta === null
      ? ''
      : visitsDelta === 0
        ? `Same as last ${periodWord}.`
        : `${Math.abs(visitsDelta)} ${visitsDelta > 0 ? 'more' : 'fewer'} than last ${periodWord}.`;

  // One card for "Today" and the week / month at a glance. The month ring and missed / streak
  // numbers already sit at the top of Track, so they are not repeated here.
  return (
    <section className="detail-card progress-summary progress-summary--merged" aria-labelledby={headingId} data-testid="progress-summary">
      {today && <div className="progress-summary__today" data-testid="consistency-track">{today}</div>}
      <div className="progress-summary__header">
        <h2 id={headingId} className="detail-card__title">
          <TrendingUp size={16} aria-hidden="true" /> {period === 'week' ? 'This week' : 'This month'}
        </h2>
        <DragSegmented
          className="segmented--compact"
          label="Summary period"
          options={[
            { id: 'week', label: 'Week', testId: 'summary-week' },
            { id: 'month', label: 'Month', testId: 'summary-month' },
          ]}
          value={period}
          onChange={setPeriod}
        />
      </div>

      <p className="progress-summary__headline">
        <strong data-testid="summary-visits">
          {current.attendance.visits}
          <span className="muted"> / {current.attendance.validDays}</span>
        </strong>{' '}
        gym days
        <span className="progress-summary__dot" aria-hidden="true" />
        <span data-testid="summary-consistency">{formatPercentage(current.attendance.percentage)}</span>
        <span className="progress-summary__dot" aria-hidden="true" />
        <span data-testid="summary-exercises">{current.exercisesLogged}</span> exercises
      </p>
      <p className="progress-summary__range" data-testid="summary-range">
        {current.range.label}
        {compare && <> · <span data-testid="summary-compare">{compare}</span></>}
      </p>

      {/* The key draws the line again for the other period. */}
      <TrendLine
        key={period}
        label={`Gym visits per ${periodWord}`}
        testId="summary-bars"
        max={maxVisits}
        points={summaries.map((summary) => ({
          key: summary.range.start,
          value: summary.attendance.visits,
          label: summary.range.shortLabel,
          says: `${summary.range.label}: ${summary.attendance.visits} of ${summary.attendance.validDays} gym days`,
        }))}
      />

      {onOpenMonthlyStatistics && (
        <button type="button" className="settings-row progress-summary__more" onClick={onOpenMonthlyStatistics} data-testid="open-monthly-statistics">
          <BarChart3 size={16} aria-hidden="true" />
          <span>Monthly statistics</span>
          <ChevronRight size={16} aria-hidden="true" className="progress-summary__chevron" />
        </button>
      )}
    </section>
  );
}
