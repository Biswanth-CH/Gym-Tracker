import { ChevronLeft, ChevronRight, Dumbbell, Flame, Trophy, XCircle } from 'lucide-react';
import { InfoHint } from '../ui/InfoHint';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { formatPercentage, type MonthInfo, type PeriodStats } from '../../utils/consistencyUtils';

interface ConsistencySummaryProps {
  month: MonthInfo;
  stats: PeriodStats;
  streak: number;
  /** All-time highest streak (calculateLongestStreak). */
  highestStreak: number;
  isCurrentMonth: boolean;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

export function ConsistencySummary({
  month,
  stats,
  streak,
  highestStreak,
  isCurrentMonth,
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
}: ConsistencySummaryProps) {
  const percentage = stats.percentage === null ? 0 : Math.min(100, stats.percentage);

  return (
    <section className="summary" aria-labelledby="summary-heading">
      <div className="month-switcher">
        <button
          type="button"
          className="icon-button"
          onClick={onPrevious}
          disabled={!canGoPrevious}
          aria-label="Previous month"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h2 id="summary-heading" className="month-switcher__label" aria-live="polite">
          {month.label} {month.year}
          {isCurrentMonth && <span className="month-switcher__tag">This month</span>}
        </h2>
        <button type="button" className="icon-button" onClick={onNext} disabled={!canGoNext} aria-label="Next month">
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      {/* Ring with just the percentage, then three matching tiles: same layout, icon and units in each. */}
      <div className="summary-hero thing thing--weight-plate" data-testid="stat-row-attendance">
        <div className="summary-hero__top">
          <div className="summary-ring" role="img" aria-label={`Consistency ${formatPercentage(stats.percentage)}`}>
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle className="summary-ring__plate" cx="60" cy="60" r="59" />
              <circle className="summary-ring__groove" cx="60" cy="60" r="42" />
              <circle className="summary-ring__hub" cx="60" cy="60" r="33" />
              <circle className="summary-ring__track" cx="60" cy="60" r="52" pathLength={100} />
              <circle className="summary-ring__value" cx="60" cy="60" r="52" pathLength={100} style={{ strokeDasharray: `${percentage} 100`, opacity: percentage > 0 ? 1 : 0 }} />
            </svg>
            <span className="summary-ring__label">
              <AnimatedNumber className="summary-ring__number" value={formatPercentage(stats.percentage)} data-testid="stat-consistency" />
            </span>
          </div>
          <div className="summary-hero__text">
            <p className="summary-hero__title">
              Consistency <InfoHint about="consistency" text="Gym days you went, out of all gym days so far. Sundays don’t break a streak." />
            </p>
            <p className="summary-hero__sub">
              <span data-testid="stat-visits-of">{stats.visits}</span> of <span data-testid="stat-valid">{stats.validDays}</span> gym days{isCurrentMonth ? ' so far' : ''}
            </p>
            {stats.unmarked > 0 && <p className="summary-hero__sub summary-hero__sub--quiet">{stats.unmarked === 1 ? '1 day' : `${stats.unmarked} days`} not marked yet</p>}
          </div>
        </div>
        <dl className="summary-tiles" data-testid="stat-row-streaks">
          <div className="summary-tile summary-tile--visits">
            <dt>
              <Dumbbell size={16} aria-hidden="true" /> Attended
            </dt>
            <dd className="summary-tile__value" data-testid="stat-visits">
              <AnimatedNumber value={String(stats.visits)} />
            </dd>
            <dd className="summary-tile__unit">days</dd>
          </div>
          <div className="summary-tile summary-tile--missed">
            <dt>
              <XCircle size={16} aria-hidden="true" /> Missed
            </dt>
            <dd className="summary-tile__value" data-testid="stat-missed">
              <AnimatedNumber value={String(stats.missed)} />
            </dd>
            <dd className="summary-tile__unit">days</dd>
          </div>
          <div className="summary-tile summary-tile--streak">
            <dt>
              <Flame size={16} aria-hidden="true" /> Streak
            </dt>
            <dd className="summary-tile__value" data-testid="stat-streak">
              <AnimatedNumber value={String(streak)} />
            </dd>
            <dd className="summary-tile__unit">
              <Trophy size={16} aria-hidden="true" /> Best <span data-testid="stat-highest-streak">{highestStreak}</span>
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
