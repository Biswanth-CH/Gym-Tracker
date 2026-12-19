import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { BarChart3, ChevronRight, TrendingUp } from 'lucide-react';
import { useBodyWeight } from '../../hooks/useBodyWeight';
import { useExerciseSelections } from '../../hooks/useCloud';
import type { AttendanceMap, DateKey } from '../../types/gym';
import { formatPercentage, type TrackerContext } from '../../utils/consistencyUtils';
import { summarizeRecentPeriods, type SummaryPeriod } from '../../utils/progressSummary';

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
 * Weekly / monthly workout summary with animated charts (Phase 9). The bars and ring grow in
 * once (CSS transitions, shortened or removed by the profile's animation setting / reduced
 * motion). Every number comes from the shared attendance, exercise and body-weight data.
 */
export function ProgressSummary({ profileId, todayKey, attendance, context, today, onOpenMonthlyStatistics }: ProgressSummaryProps) {
  const [period, setPeriod] = useState<SummaryPeriod>('week');
  const [animated, setAnimated] = useState(false);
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

  // Start from zero, then grow on the next frame (re-run when the period changes).
  useEffect(() => {
    setAnimated(false);
    const frame = window.requestAnimationFrame(() => setAnimated(true));
    return () => window.cancelAnimationFrame(frame);
  }, [period]);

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
        <div className="segmented segmented--compact" role="group" aria-label="Summary period">
          {(['week', 'month'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={`segmented__option${period === value ? ' is-active' : ''}`}
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
              data-testid={`summary-${value}`}
            >
              {value === 'week' ? 'Week' : 'Month'}
            </button>
          ))}
        </div>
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

      <ol className={`progress-bars${animated ? ' is-animated' : ''}`} aria-label={`Gym visits per ${periodWord}`} data-testid="summary-bars">
        {summaries.map((summary, index) => {
          const isCurrent = index === summaries.length - 1;
          const height = (summary.attendance.visits / maxVisits) * 100;
          return (
            <li
              key={summary.range.start}
              className={`progress-bars__item${isCurrent ? ' is-current' : ''}`}
              aria-label={`${summary.range.label}: ${summary.attendance.visits} of ${summary.attendance.validDays} gym days`}
            >
              <span className="progress-bars__value" aria-hidden="true">
                {summary.attendance.visits}
              </span>
              <span className="progress-bars__track" aria-hidden="true">
                <span className="progress-bars__bar" style={{ height: animated ? `${height}%` : '0%', transitionDelay: `${index * 40}ms` }} />
              </span>
              <span className="progress-bars__label" aria-hidden="true">
                {summary.range.shortLabel}
              </span>
            </li>
          );
        })}
      </ol>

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
