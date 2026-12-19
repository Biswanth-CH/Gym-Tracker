import { useMemo, useState } from 'react';
import { ChevronRight, Crown, Users } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { useProfileStreaks, type ProfileStreaks } from '../hooks/useProfileStreaks';
import type { Profile } from '../types/gym';
import { formatPercentage } from '../utils/consistencyUtils';
import { ordinal, rankByValue } from '../utils/leaderboard';

type Metric = 'streak' | 'best' | 'month' | 'year';

const METRICS: Array<{ id: Metric; label: string; read: (stats: ProfileStreaks) => number; show: (stats: ProfileStreaks) => string; unit: string }> = [
  { id: 'streak', label: 'Streak', read: (s) => s.currentStreak, show: (s) => String(s.currentStreak), unit: 'day streak' },
  { id: 'best', label: 'Best', read: (s) => s.bestStreak, show: (s) => String(s.bestStreak), unit: 'best streak' },
  { id: 'month', label: 'Month', read: (s) => s.monthVisits * 1000 + (s.monthPercentage ?? 0), show: (s) => String(s.monthVisits), unit: 'gym days' },
  { id: 'year', label: 'Year', read: (s) => s.yearVisits * 1000 + (s.yearPercentage ?? 0), show: (s) => String(s.yearVisits), unit: 'gym days' },
];

const EMPTY: ProfileStreaks = { currentStreak: 0, bestStreak: 0, monthVisits: 0, monthPercentage: null, yearVisits: 0, yearPercentage: null };

interface LeaderboardPageProps {
  profiles: Profile[];
  onOpenProfile: (profile: Profile) => void;
}

/** Compare every profile: a podium for the top three and a ranked list, by streak, best streak or this month. */
export function LeaderboardPage({ profiles, onOpenProfile }: LeaderboardPageProps) {
  const [metricId, setMetricId] = useState<Metric>('streak');
  const stats = useProfileStreaks(profiles);
  const metric = METRICS.find((candidate) => candidate.id === metricId) ?? METRICS[0];

  const ranked = useMemo(
    () => rankByValue(profiles, (profile) => metric.read(stats.get(profile.id) ?? EMPTY)).map(({ entry, rank }) => ({ profile: entry, rank, stats: stats.get(entry.id) ?? EMPTY })),
    [profiles, stats, metric],
  );
  const top = Math.max(1, ...ranked.map(({ stats: s }) => metric.read(s)));
  const anyScore = ranked.some(({ stats: s }) => metric.read(s) > 0);
  const podium = anyScore && ranked.length >= 2 ? ranked.slice(0, 3) : [];
  const rest = ranked.slice(podium.length);
  // Podium order on screen: 2nd, 1st, 3rd.
  const podiumOrder = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium.length === 2 ? [podium[1], podium[0]] : [];

  return (
    <div className="page leaderboard-page" data-testid="leaderboard-page">
      <header className="dashboard-header">
        <h1 className="page-title">Leaderboard</h1>
      </header>

      {profiles.length === 0 ? (
        <EmptyState icon={<Users size={28} aria-hidden="true" />} title="No profiles yet" message="Add a profile on the Profiles tab to start the board." />
      ) : (
        <>
          <div className="segmented leaderboard-page__metrics" role="group" aria-label="Rank by">
            {METRICS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`segmented__option${option.id === metricId ? ' is-active' : ''}`}
                aria-pressed={option.id === metricId}
                onClick={() => setMetricId(option.id)}
                data-testid={`leaderboard-metric-${option.id}`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {!anyScore && <p className="leaderboard-page__empty">Nobody is on the board yet. Mark a gym day to get going.</p>}

          {podiumOrder.length > 0 && (
            <ol className={`podium podium--${podiumOrder.length}`} key={metricId} aria-label="Top three">
              {podiumOrder.map(({ profile, rank, stats: s }) => (
                <li key={profile.id} className={`podium__place podium__place--${rank === 1 && metric.read(s) > 0 ? 'first' : rank === 2 ? 'second' : 'third'}`}>
                  <button type="button" className="podium__who" onClick={() => onOpenProfile(profile)} aria-label={`${ordinal(rank)}: ${profile.name}, ${metric.show(s)} ${metric.unit}`}>
                    {rank === 1 && metric.read(s) > 0 && <Crown size={18} className="podium__crown" aria-hidden="true" />}
                    <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={rank === 1 ? 64 : 52} />
                    <span className="podium__name">{profile.name}</span>
                    <span className="podium__value">
                      <AnimatedNumber value={metric.show(s)} />
                      <small>days</small>
                    </span>
                  </button>
                  <span className="podium__block" aria-hidden="true">
                    {ordinal(rank)}
                  </span>
                </li>
              ))}
            </ol>
          )}

          {rest.length > 0 && (
            <ol className="rank-list" start={podium.length + 1} key={`list-${metricId}`} style={{ ['--lead' as string]: podium.length > 0 ? '1500ms' : '150ms' }}>
              {rest.map(({ profile, rank, stats: s }, index) => (
                <li key={profile.id} style={{ ['--i' as string]: index }}>
                  <button type="button" className="rank-row" onClick={() => onOpenProfile(profile)} data-testid="rank-row">
                    <span className="rank-row__rank">{rank}</span>
                    <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={36} />
                    <span className="rank-row__main">
                      <span className="rank-row__name">{profile.name}</span>
                      <span className="rank-row__bar" aria-hidden="true">
                        <span style={{ width: `${(metric.read(s) / top) * 100}%` }} />
                      </span>
                    </span>
                    <span className="rank-row__value">
                      <AnimatedNumber value={metric.show(s)} />
                      <small> {metric.unit}</small>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" className="rank-row__chevron" />
                  </button>
                </li>
              ))}
            </ol>
          )}

          <dl className="board-totals" aria-label={metricId === 'year' ? 'Everyone this year' : 'Everyone this month'} key={`totals-${metricId}`} style={{ ['--after' as string]: rest.length, ['--lead' as string]: podium.length > 0 ? '1500ms' : '150ms' }}>
            <div>
              <dt>{metricId === 'year' ? 'Gym days this year' : 'Gym days this month'}</dt>
              <dd>{ranked.reduce((sum, { stats: s }) => sum + (metricId === 'year' ? s.yearVisits : s.monthVisits), 0)}</dd>
            </div>
            <div>
              <dt>Average consistency</dt>
              <dd>
                {formatPercentage(
                  (() => {
                    const values = ranked.map(({ stats: s }) => (metricId === 'year' ? s.yearPercentage : s.monthPercentage)).filter((value): value is number => value !== null);
                    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
                  })(),
                )}
              </dd>
            </div>
          </dl>
        </>
      )}
    </div>
  );
}
