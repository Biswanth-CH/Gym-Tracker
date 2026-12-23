import { useMemo } from 'react';
import type { AttendanceStatus, DateKey, Profile } from '../types/gym';
import { calculateCurrentStreak, calculateLongestStreak, calculateMonthStats, calculateRangeStats, getTrackedMonths } from '../utils/consistencyUtils';
import { streakIsCertain } from '../store/historyWindow';
import { useCloudSlice } from './useCloudStore';
import { useToday } from './useToday';

/**
 * Current streak for every profile (Profiles page tiles and leaderboard). Uses the same calculation and
 * tracking-start context as the Consistency Tracker, and recomputes whenever attendance
 * changes on any device (Realtime) or the local date rolls over.
 */
export interface ProfileStreaks {
  /** Ongoing streak (calculateCurrentStreak) — shown on tiles and used to rank the leaderboard. */
  currentStreak: number;
  /** All-time longest streak. */
  bestStreak: number;
  /** This calendar month: gym visits and consistency % (null before any valid day). */
  monthVisits: number;
  monthPercentage: number | null;
  /** This calendar year (1 January to today): gym visits and consistency %. */
  yearVisits: number;
  yearPercentage: number | null;
}

export function useProfileStreaks(profiles: readonly Profile[]): ReadonlyMap<string, ProfileStreaks> {
  const attendanceRows = useCloudSlice((snapshot) => snapshot.attendance);
  const todayKey = useToday();
  return useMemo(() => {
    const attendanceByProfile = new Map<string, Map<DateKey, AttendanceStatus>>();
    for (const row of attendanceRows) {
      const attendance = attendanceByProfile.get(row.profile_id) ?? new Map<DateKey, AttendanceStatus>();
      attendance.set(row.date, row.status);
      attendanceByProfile.set(row.profile_id, attendance);
    }
    return new Map(
      profiles.map((profile) => {
        const attendance = attendanceByProfile.get(profile.id) ?? new Map<DateKey, AttendanceStatus>();
        const context = { todayKey, trackingStartKey: profile.trackingStartDate <= todayKey ? profile.trackingStartDate : todayKey };
        const month = calculateMonthStats(getTrackedMonths(todayKey, 1)[0], attendance, context);
        const year = todayKey.slice(0, 4);
        const yearStats = calculateRangeStats(`${year}-01-01` as DateKey, `${year}-12-31` as DateKey, attendance, context);
        return [
          profile.id,
          {
            currentStreak: calculateCurrentStreak(attendance, context),
            bestStreak: calculateLongestStreak(attendance, context),
            monthVisits: month.visits,
            monthPercentage: month.percentage,
            yearVisits: yearStats.visits,
            yearPercentage: yearStats.percentage,
          },
        ];
      }),
    );
  }, [attendanceRows, profiles, todayKey]);
}

/** Days a streak can count inside the newest part of the attendance (120 days without their Sundays). */
const CERTAIN_DAYS = 102;

/**
 * Whether the streaks can be shown yet. They come a moment after the profiles, and one that is as
 * long as what has been read so far may be longer: it waits for the rest.
 */
export function useKnownStreaks(streaks: ReadonlyMap<string, ProfileStreaks>): (profileId: string) => boolean {
  const some = useCloudSlice((snapshot) => snapshot.loaded.has('attendance_records'));
  const all = useCloudSlice((snapshot) => snapshot.loaded.has('attendance_records:all'));
  return (profileId) => all || (some && streakIsCertain(streaks.get(profileId)?.currentStreak ?? 0, CERTAIN_DAYS));
}
