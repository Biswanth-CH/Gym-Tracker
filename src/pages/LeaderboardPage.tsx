import { useMemo, useState } from 'react';
import { ChevronRight, Crown, Flame, Users } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { DragSegmented } from '../components/ui/DragSegmented';
import { TabHeader } from '../components/TabHeader';
import { useProfileStreaks, type ProfileStreaks } from '../hooks/useProfileStreaks';
import type { Profile } from '../types/gym';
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
      <TabHeader title="Leaderboard" />

      {profiles.length === 0 ? (
        <EmptyState icon={<Users size={28} aria-hidden="true" />} title="No profiles yet" message="Add a profile on the Profiles tab to start the board." />
      ) : (
        <>
          <DragSegmented
            className="leaderboard-page__metrics"
            label="Rank by"
            options={METRICS.map((option) => ({ id: option.id, label: option.label, testId: `leaderboard-metric-${option.id}` }))}
            value={metricId}
            onChange={setMetricId}
          />

          {!anyScore && <EmptyState size="line" icon={<Flame size={16} />} title="Mark a gym day to start" />}

          {podiumOrder.length > 0 && (
            <ol className={`podium podium--${podiumOrder.length}`} key={metricId} aria-label="Top three">
              {podiumOrder.map(({ profile, rank, stats: s }) => (
                <li key={profile.id} className={`podium__place podium__place--${rank === 1 && metric.read(s) > 0 ? 'first' : rank === 2 ? 'second' : 'third'}`}>
                  <button type="button" className="podium__who" onClick={() => onOpenProfile(profile)} aria-label={`${ordinal(rank)}: ${profile.name}, ${metric.show(s)} ${metric.unit}`}>
                    {rank === 1 && metric.read(s) > 0 && <Crown size={20} className="podium__crown" aria-hidden="true" />}
                    <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={rank === 1 ? 64 : 52} />
                    <span className="podium__name">{profile.name}</span>
                    <span className="podium__value">
                      <AnimatedNumber value={metric.show(s)} />
                      <small>days</small>
                    </span>
                  </button>
                  <span className="podium__block" aria-hidden="true">
                    <span className={`podium__medal podium__medal--${Math.min(rank, 3)}`}>{rank}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}

          {rest.length > 0 && (
            <ol className="rank-list" start={podium.length + 1} key={`list-${metricId}`} style={{ ['--lead' as string]: podium.length > 0 ? '90ms' : '0ms' }}>
              {rest.map(({ profile, rank, stats: s }, index) => (
                <li key={profile.id} style={{ ['--i' as string]: Math.min(index, 5) }}>
                  <button type="button" className="rank-row row-light" onClick={() => onOpenProfile(profile)} data-testid="rank-row">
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

        </>
      )}
    </div>
  );
}
