import { useEffect, useId, useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { useBodyWeight } from '../../hooks/useBodyWeight';
import { useExerciseSelections } from '../../hooks/useCloud';
import { useWeightUnitPreference } from '../../hooks/useWeightUnitPreference';
import type { AttendanceMap, DateKey } from '../../types/gym';
import { formatWeightComparison } from '../../utils/bodyWeightAnalytics';
import { formatPercentage, type TrackerContext } from '../../utils/consistencyUtils';
import { summarizeRecentPeriods, type SummaryPeriod } from '../../utils/progressSummary';

interface ProgressSummaryProps {
  profileId: string;
  todayKey: DateKey;
  attendance: AttendanceMap;
  context: TrackerContext;
}

const PERIOD_COUNT: Record<SummaryPeriod, number> = { week: 8, month: 6 };
const RING_RADIUS = 34;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Weekly / monthly workout summary with animated charts (Phase 9). The bars and ring grow in
 * once (CSS transitions, shortened or removed by the profile's animation setting / reduced
 * motion). Every number comes from the shared attendance, exercise and body-weight data.
 */
export function ProgressSummary({ profileId, todayKey, attendance, context }: ProgressSummaryProps) {
  const [period, setPeriod] = useState<SummaryPeriod>('week');
  const [animated, setAnimated] = useState(false);
  const { byDate } = useExerciseSelections(profileId);
  const { entries } = useBodyWeight(profileId);
  const [unit] = useWeightUnitPreference();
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
  const percentage = current.attendance.percentage ?? 0;
  const periodWord = period === 'week' ? 'week' : 'month';

  return (
    <section className="detail-card progress-summary" aria-labelledby={headingId} data-testid="progress-summary">
      <div className="progress-summary__header">
        <h2 id={headingId} className="detail-card__title">
          <TrendingUp size={16} aria-hidden="true" /> {period === 'week' ? 'Weekly' : 'Monthly'} summary
        </h2>
        <div className="segmented" role="group" aria-label="Summary period">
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
      <p className="progress-summary__range" data-testid="summary-range">
        {current.range.label}
      </p>

      <div className="progress-summary__top">
        <div className={`progress-ring${animated ? ' is-animated' : ''}`} role="img" aria-label={`Consistency this ${periodWord}: ${formatPercentage(current.attendance.percentage)}`}>
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle className="progress-ring__track" cx="40" cy="40" r={RING_RADIUS} />
            <circle
              className="progress-ring__value"
              cx="40"
              cy="40"
              r={RING_RADIUS}
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={animated ? RING_CIRCUMFERENCE * (1 - percentage / 100) : RING_CIRCUMFERENCE}
            />
          </svg>
          <span className="progress-ring__label" data-testid="summary-consistency">
            {formatPercentage(current.attendance.percentage)}
          </span>
        </div>
        <dl className="progress-summary__stats">
          <div>
            <dt>Gym visits</dt>
            <dd data-testid="summary-visits">
              {current.attendance.visits}
              <span className="muted"> / {current.attendance.validDays}</span>
            </dd>
          </div>
          <div>
            <dt>Missed</dt>
            <dd data-testid="summary-missed">{current.attendance.missed}</dd>
          </div>
          <div>
            <dt>Exercises logged</dt>
            <dd data-testid="summary-exercises">{current.exercisesLogged}</dd>
          </div>
          <div>
            <dt>Workout days</dt>
            <dd data-testid="summary-workout-days">{current.workoutDays}</dd>
          </div>
        </dl>
      </div>
      <p className="progress-summary__compare" data-testid="summary-compare">
        {visitsDelta === null
          ? ''
          : visitsDelta === 0
            ? `Same number of gym visits as last ${periodWord}.`
            : `${Math.abs(visitsDelta)} ${Math.abs(visitsDelta) === 1 ? 'visit' : 'visits'} ${visitsDelta > 0 ? 'more' : 'fewer'} than last ${periodWord}.`}{' '}
        {formatWeightComparison(current.weight, unit, period)}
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
    </section>
  );
}
