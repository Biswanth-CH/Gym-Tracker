import { useId, useMemo, useState, type ReactNode } from 'react';
import { CardArt } from '../art/CardArt';
import { BarChart3, ChevronRight, MoveHorizontal } from 'lucide-react';
import { useBodyWeight } from '../../hooks/useBodyWeight';
import { useExerciseSelections } from '../../hooks/useCloud';
import type { AttendanceMap, DateKey } from '../../types/gym';
import { formatPercentage, type TrackerContext } from '../../utils/consistencyUtils';
import { summarizeCalendar, type SummaryPeriod } from '../../utils/progressSummary';
import { haptic } from '../../utils/haptics';
import { ChartFilter } from '../ui/ChartFilter';
import { TrendBars } from '../ui/TrendBars';

interface ProgressSummaryProps {
  profileId: string;
  todayKey: DateKey;
  attendance: AttendanceMap;
  context: TrackerContext;
  /** Today's Went / Did Not Go row, shown at the top of the same card. */
  today?: ReactNode;
  onOpenMonthlyStatistics?: () => void;
}

/**
 * The weeks of this month or the months of this year as bars that grow once. Every number
 * comes from the shared attendance, exercise and body-weight data.
 */
export function ProgressSummary({ profileId, todayKey, attendance, context, today, onOpenMonthlyStatistics }: ProgressSummaryProps) {
  const [period, setPeriod] = useState<SummaryPeriod>('week');
  /** The week or month picked in the chart. null: the current one. */
  const [picked, setPicked] = useState<number | null>(null);
  const { byDate } = useExerciseSelections(profileId);
  const { entries } = useBodyWeight(profileId);
  const headingId = useId();

  const weights = useMemo(() => entries.map((entry) => ({ date: entry.date, weightKg: entry.weightKg })), [entries]);
  const { periods: summaries, before, now } = useMemo(
    () => summarizeCalendar(todayKey, period, attendance, context, byDate, weights),
    [todayKey, period, attendance, context, byDate, weights],
  );
  // Weeks and months still to come are drawn, but there is nothing to pick in them.
  const at = picked === null ? now : Math.min(picked, now);
  const isNow = at === now;
  const current = summaries[at];
  const previous = at > 0 ? summaries[at - 1] : before;

  // Nothing to compare with before the first tracked day.
  const visitsDelta = previous.attendance.validDays > 0 ? current.attendance.visits - previous.attendance.visits : null;
  const periodWord = period === 'week' ? 'week' : 'month';

  const compare =
    visitsDelta === null
      ? ''
      : visitsDelta === 0
        ? isNow ? `Same as last ${periodWord}.` : `Same as the ${periodWord} before.`
        : `${Math.abs(visitsDelta)} ${visitsDelta > 0 ? 'more' : 'fewer'} than ${isNow ? `last ${periodWord}` : `the ${periodWord} before`}.`;

  // One card for "Today" and the week / month at a glance. The month ring and missed / streak
  // numbers already sit at the top of Track, so they are not repeated here.
  return (
    <section className="detail-card progress-summary progress-summary--merged thing thing--clipboard" aria-labelledby={headingId} data-testid="progress-summary">
      <CardArt kind="clipboard" />
      {today && <div className="progress-summary__today" data-testid="consistency-track">{today}</div>}
      <div className="progress-summary__header">
        <h2 id={headingId} className="detail-card__title">
          {isNow ? `This ${periodWord}` : `Earlier ${periodWord}`}
        </h2>
        <ChartFilter
          label="Summary period"
          options={[
            { id: 'week', label: 'Week', testId: 'summary-week' },
            { id: 'month', label: 'Month', testId: 'summary-month' },
          ]}
          value={period}
          onChange={(next) => {
            setPeriod(next);
            setPicked(null);
          }}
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
        {compare && <span data-testid="summary-compare">{compare}</span>}
      </p>

      {/* The key draws the bars again for the other period. */}
      <TrendBars
        key={period}
        label={`Gym visits per ${periodWord}`}
        testId="summary-bars"
        picked={at}
        onPick={(index) => {
          const next = Math.min(index, now);
          if (next !== at) haptic();
          setPicked(next === now ? null : next);
        }}
        bars={summaries.map((summary, index) => ({
          key: summary.range.start,
          value: summary.attendance.visits,
          of: summary.attendance.validDays,
          isAhead: index > now,
          label: summary.range.shortLabel,
          says: index > now ? `${summary.range.label}: still to come` : `${summary.range.label}: ${summary.attendance.visits} of ${summary.attendance.validDays} gym days`,
        }))}
      />

      <div className="progress-summary__pick">
        {isNow ? (
          <p className="gesture-hint">
            <MoveHorizontal size={16} aria-hidden="true" /> Slide to pick a {periodWord}
          </p>
        ) : (
          <button type="button" className="link-button" onClick={() => setPicked(null)} data-testid="summary-now">
            Back to this {periodWord}
          </button>
        )}
      </div>

      {onOpenMonthlyStatistics && (
        <button type="button" className="settings-row row-light progress-summary__more" onClick={onOpenMonthlyStatistics} data-testid="open-monthly-statistics">
          <BarChart3 size={16} aria-hidden="true" />
          <span>Monthly statistics</span>
          <ChevronRight size={16} aria-hidden="true" className="progress-summary__chevron" />
        </button>
      )}
    </section>
  );
}
