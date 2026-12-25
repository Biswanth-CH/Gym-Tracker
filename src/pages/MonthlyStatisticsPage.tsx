import { useMemo, useState } from 'react';
import { PageArt } from '../components/art/CardArt';
import { BackButton } from '../components/BackButton';
import { Toast } from '../components/Toast';
import { MonthlyStatistics } from '../components/consistency/MonthlyStatistics';
import { useAttendanceTracker } from '../hooks/useAttendanceTracker';
import { useToast } from '../hooks/useToast';
import type { Profile } from '../types/gym';
import { calculateMonthStats, calculateRangeStats, getTrackedMonths, formatPercentage } from '../utils/consistencyUtils';

interface MonthlyStatisticsPageProps {
  profile: Profile;
  backLabel: string;
  onBack: () => void;
}

const TRACKED_MONTH_COUNT = 12;

/**
 * The existing Monthly Statistics (last 12 months), now on its own page instead of a
 * modal. Same component and the same calculateMonthStats / calculateRangeStats maths.
 */
export function MonthlyStatisticsPage({ profile, backLabel, onBack }: MonthlyStatisticsPageProps) {
  const { toast, showToast } = useToast();
  const { todayKey, attendance, context } = useAttendanceTracker(profile, showToast);
  const months = useMemo(() => getTrackedMonths(todayKey, TRACKED_MONTH_COUNT), [todayKey]);
  const [selectedMonthKey, setSelectedMonthKey] = useState(months[months.length - 1].key);
  const monthlyRows = useMemo(
    () => months.map((month) => ({ month, stats: calculateMonthStats(month, attendance, context) })),
    [months, attendance, context],
  );
  const yearStats = useMemo(
    () => calculateRangeStats(months[0].firstDayKey, months[months.length - 1].lastDayKey, attendance, context),
    [months, attendance, context],
  );

  return (
    <div className="page page--wide" data-testid="monthly-statistics-page">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label={backLabel} onClick={onBack} />
      </nav>
      <header className="dashboard-header">
        <PageArt kind="clipboard" />
        <h1 className="page-title">Monthly statistics</h1>
        <p className="page-subtitle" data-testid="year-summary">
          Last 12 months: {yearStats.visits} of {yearStats.validDays} gym days · <strong>{formatPercentage(yearStats.percentage)}</strong>
        </p>
      </header>
      <MonthlyStatistics rows={[...monthlyRows].reverse()} selectedMonthKey={selectedMonthKey} onSelectMonth={setSelectedMonthKey} />
      <Toast toast={toast} />
    </div>
  );
}
