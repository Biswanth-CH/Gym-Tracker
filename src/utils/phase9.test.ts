import { describe, expect, it } from 'vitest';
import { buildVersion, precacheList, serviceWorkerSource } from '../../pwa/serviceWorker';
import { durationWords, presetLabel } from '../components/restTimer/RestTimerPanel';
import { EXERCISES_BY_ID, EXERCISE_LIBRARY } from '../constants/exerciseLibrary';
import { isWriteRequest } from '../lib/pendingWrites';
import { toProfile, type ProfileRow } from '../services/cloud/rows';
import type { AttendanceStatus, DateKey } from '../types/gym';
import { calculateRangeStats } from './consistencyUtils';
import { EMPTY_LIBRARY_FILTERS, filterExercises, isFiltering } from './libraryFilters';
import { isMotionPreference, resolveMotionLevel } from './motion';
import { calendarRanges, summarizeCalendar } from './progressSummary';
import { MAX_RECENT_EXERCISES, parseRecentExercises, pushRecentExercise } from './recentExercises';
import {
  DEFAULT_REST_MS,
  MAX_REST_MS,
  MIN_REST_MS,
  adjustTimer,
  formatTimer,
  idleTimer,
  parseTimerState,
  pauseTimer,
  remainingMs,
  resetTimer,
  resumeTimer,
  setTimerDuration,
  settleTimer,
  startTimer,
  timerProgress,
} from './restTimer';

/* ---------- PWA ---------- */
describe('service worker build', () => {
  const built = ['index.html', 'assets/index-abc.js', 'assets/index-abc.css', 'assets/index-abc.js.map', 'assets/Page-1.js'];
  it('precaches the shell, static files and every built file except index.html and maps', () => {
    expect(precacheList(built, ['./manifest.webmanifest'])).toEqual(['./', './manifest.webmanifest', './assets/Page-1.js', './assets/index-abc.css', './assets/index-abc.js']);
  });
  it('a new build gets a new version; the same build the same version', () => {
    const a = precacheList(built, []);
    expect(buildVersion(a)).toBe(buildVersion([...a]));
    expect(buildVersion(a)).not.toBe(buildVersion(precacheList([...built, 'assets/index-def.js'], [])));
  });
  it('the worker only handles same-origin GETs and waits for SKIP_WAITING', () => {
    const source = serviceWorkerSource('v1', ['./']);
    expect(source).toContain("if (request.method !== 'GET') return;");
    expect(source).toContain('if (url.origin !== self.location.origin) return;');
    expect(source).toContain("event.data.type === 'SKIP_WAITING'");
    expect(source).not.toMatch(/self\.skipWaiting\(\);\s*\}\);\s*\n\s*self\.addEventListener\('install'/); // no skipWaiting on install
    expect(source.indexOf('skipWaiting')).toBeGreaterThan(source.indexOf("addEventListener('message'"));
  });
  it('only data-changing requests count as pending saves', () => {
    expect(['POST', 'PATCH', 'DELETE', 'put'].every((m) => isWriteRequest(m))).toBe(true);
    expect(['GET', 'HEAD', 'OPTIONS', undefined].some((m) => isWriteRequest(m))).toBe(false);
  });
});

/* ---------- Rest timer ---------- */
describe('rest timer', () => {
  const t0 = 1_000_000;
  it('counts down from an end time (exact after the tab was in the background)', () => {
    const running = startTimer(idleTimer(90_000), t0);
    expect(running.status).toBe('running');
    expect(remainingMs(running, t0 + 30_000)).toBe(60_000);
    expect(remainingMs(running, t0 + 89_999)).toBe(1);
    // e.g. the phone was locked for 5 minutes: settles to done, never negative
    const later = settleTimer(running, t0 + 300_000);
    expect(later.status).toBe('done');
    expect(remainingMs(later, t0 + 300_000)).toBe(0);
    expect(timerProgress(running, t0 + 45_000)).toBeCloseTo(0.5);
  });
  it('pause, resume and reset', () => {
    const paused = pauseTimer(startTimer(idleTimer(60_000), t0), t0 + 20_000);
    expect(paused).toMatchObject({ status: 'paused', remainingMs: 40_000, endsAt: null });
    expect(remainingMs(paused, t0 + 999_999)).toBe(40_000); // time stands still while paused
    const resumed = resumeTimer(paused, t0 + 100_000);
    expect(resumed.endsAt).toBe(t0 + 140_000);
    expect(resetTimer(resumed)).toEqual(idleTimer(60_000));
  });
  it('duration limits, presets and ±15 s', () => {
    expect(idleTimer(1000).durationMs).toBe(MIN_REST_MS);
    expect(idleTimer(10 * 3_600_000).durationMs).toBe(MAX_REST_MS);
    expect(setTimerDuration(idleTimer(), 120_000).durationMs).toBe(120_000);
    expect(setTimerDuration(startTimer(idleTimer(), t0), 30_000).durationMs).toBe(DEFAULT_REST_MS); // running keeps its time
    expect(adjustTimer(startTimer(idleTimer(60_000), t0), 15_000, t0).endsAt).toBe(t0 + 75_000);
    expect(adjustTimer(idleTimer(60_000), -15_000, t0).durationMs).toBe(45_000);
  });
  it('rest length in words', () => {
    expect([45, 60, 80, 125].map(durationWords)).toEqual(['45 sec', '1 min', '1 min 20 sec', '2 min 5 sec']);
  });
  it('preset labels', () => {
    expect([30, 60, 90, 120, 150, 180].map(presetLabel)).toEqual(['30s', '1 min', '1.5 min', '2 min', '2.5 min', '3 min']);
  });

  it('formats and restores defensively', () => {
    expect([formatTimer(90_000), formatTimer(5_001), formatTimer(0), formatTimer(600_000)]).toEqual(['1:30', '0:06', '0:00', '10:00']);
    expect(parseTimerState(null, t0)).toEqual(idleTimer());
    expect(parseTimerState('garbage', t0)).toEqual(idleTimer());
    expect(parseTimerState(JSON.stringify({ status: 'running', durationMs: 60_000, endsAt: t0 - 1 }), t0).status).toBe('done');
    expect(parseTimerState(JSON.stringify({ status: 'running', durationMs: 60_000, endsAt: t0 + 5_000 }), t0)).toMatchObject({ status: 'running', endsAt: t0 + 5_000 });
  });
});

/* ---------- Motion ---------- */
describe('animation intensity', () => {
  it('device reduced motion always wins over "full"; explicit choices apply', () => {
    expect(resolveMotionLevel('system', false)).toBe('full');
    expect(resolveMotionLevel('system', true)).toBe('reduced');
    expect(resolveMotionLevel('full', true)).toBe('reduced');
    expect(resolveMotionLevel('reduced', false)).toBe('reduced');
    expect(resolveMotionLevel('off', false)).toBe('off');
    expect(['system', 'full', 'reduced', 'off'].every(isMotionPreference)).toBe(true);
    expect(isMotionPreference('fast')).toBe(false);
  });
  it('profiles default to "system" before and after the migration', () => {
    const row: ProfileRow = { id: 'p', owner_id: 'u', name: 'A', gender: 'MALE', photo_path: null, tracking_start_date: '2026-01-01', created_at: 't', updated_at: 't' };
    expect(toProfile(row, null).motionPreference).toBe('system');
    expect(toProfile({ ...row, motion_preference: 'off' }, null).motionPreference).toBe('off');
    expect(toProfile({ ...row, motion_preference: 'weird' }, null).motionPreference).toBe('system');
  });
});

/* ---------- Library ---------- */
describe('exercise library filters, favourites and recent', () => {
  it('filters by muscle group, category, favourites and search (all combined)', () => {
    const chest = filterExercises(EXERCISE_LIBRARY, { ...EMPTY_LIBRARY_FILTERS, muscleGroupId: 'chest' }, new Set());
    expect(chest.length).toBeGreaterThan(0);
    expect(chest.every((e) => e.targets.some((t) => t.muscleGroupId === 'chest'))).toBe(true);
    const chestMachines = filterExercises(EXERCISE_LIBRARY, { ...EMPTY_LIBRARY_FILTERS, muscleGroupId: 'chest', category: 'MACHINE' }, new Set());
    expect(chestMachines.every((e) => e.category === 'MACHINE')).toBe(true);
    expect(chestMachines.length).toBeLessThan(chest.length);
    const first = EXERCISE_LIBRARY[0];
    expect(filterExercises(EXERCISE_LIBRARY, { ...EMPTY_LIBRARY_FILTERS, favoritesOnly: true }, new Set([first.id])).map((e) => e.id)).toEqual([first.id]);
    expect(filterExercises(EXERCISE_LIBRARY, { ...EMPTY_LIBRARY_FILTERS, query: 'roman chair' }, new Set()).map((e) => e.id)).toContain('roman-chair-back-extension');
    expect(filterExercises(EXERCISE_LIBRARY, { ...EMPTY_LIBRARY_FILTERS, query: 'zzzz' }, new Set())).toEqual([]);
    expect(isFiltering(EMPTY_LIBRARY_FILTERS)).toBe(false);
  });
  it('recently viewed: newest first, no duplicates, capped, unknown ids dropped', () => {
    let list: string[] = [];
    for (const id of ['a', 'b', 'c', 'a']) list = pushRecentExercise(list, id);
    expect(list).toEqual(['a', 'c', 'b']);
    const many = Array.from({ length: 20 }, (_, i) => `e${i}`).reduce<string[]>((acc, id) => pushRecentExercise(acc, id), []);
    expect(many).toHaveLength(MAX_RECENT_EXERCISES);
    expect(many[0]).toBe('e19');
    const known = (id: string) => EXERCISES_BY_ID.has(id);
    expect(parseRecentExercises(JSON.stringify(['roman-chair-back-extension', 'deleted-exercise', 'roman-chair-back-extension']), known)).toEqual(['roman-chair-back-extension']);
    expect(parseRecentExercises('nope', known)).toEqual([]);
  });
});

/* ---------- Summaries ---------- */
describe('weekly / monthly summaries', () => {
  const todayKey: DateKey = '2026-12-19'; // Saturday
  const context = { todayKey, trackingStartKey: '2026-10-01' };
  const attendance = new Map<DateKey, AttendanceStatus>([
    ['2026-12-14', 'ATTENDED'], ['2026-12-15', 'ATTENDED'], ['2026-12-16', 'MISSED'], ['2026-12-18', 'ATTENDED'], // this week
    ['2026-12-08', 'ATTENDED'], // last week
    ['2026-11-20', 'ATTENDED'],
  ]);
  const selections = new Map<DateKey, string[]>([['2026-12-14', ['a', 'b']], ['2026-12-15', ['a']], ['2026-12-01', ['c']]]);
  const weights = [{ date: '2026-12-08', weightKg: 80 }, { date: '2026-12-15', weightKg: 79 }];

  it('shows every week of this month, also the ones to come', () => {
    const { before, ranges } = calendarRanges(todayKey, 'week');
    expect(ranges.map((week) => [week.start, week.periodEnd])).toEqual([
      ['2026-11-30', '2026-12-06'],
      ['2026-12-07', '2026-12-13'],
      ['2026-12-14', '2026-12-20'],
      ['2026-12-21', '2026-12-27'],
      ['2026-12-28', '2027-01-03'],
    ]);
    expect(ranges[2].end).toBe(todayKey);
    expect(ranges.map((week) => week.shortLabel)).toEqual(['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5']);
    expect(ranges[1].label).toContain('Week 2 (');
    expect(before.start).toBe('2026-11-23');
    // Four weeks when February starts on a Monday, six when a month starts on a Sunday.
    expect(calendarRanges('2027-02-10', 'week').ranges).toHaveLength(4);
    expect(calendarRanges('2026-03-31', 'week').ranges).toHaveLength(6);
  });
  it('shows January to December of this year', () => {
    const { before, ranges } = calendarRanges(todayKey, 'month');
    expect(ranges).toHaveLength(12);
    expect([ranges[0].start, ranges[11].start, ranges[11].end]).toEqual(['2026-01-01', '2026-12-01', '2026-12-19']);
    expect(before.start).toBe('2025-12-01');
  });
  it('counts nothing for weeks to come', () => {
    const { periods, now } = summarizeCalendar(todayKey, 'week', attendance, context, selections, weights);
    expect(now).toBe(2);
    expect(periods.slice(3).map((week) => [week.attendance.validDays, week.attendance.visits, week.exercisesLogged])).toEqual([[0, 0, 0], [0, 0, 0]]);
  });
  it('uses the same attendance numbers as the Consistency page, plus exercises and weight', () => {
    const { periods, now } = summarizeCalendar(todayKey, 'week', attendance, context, selections, weights);
    const [previous, current] = [periods[now - 1], periods[now]];
    expect(current.attendance).toEqual(calculateRangeStats('2026-12-14', '2026-12-19', attendance, context));
    expect(current.attendance.visits).toBe(3);
    expect(previous.attendance.visits).toBe(1);
    expect(current.exercisesLogged).toBe(2);
    expect(current.workoutDays).toBe(2);
    expect(current.weight.differenceKg).toBe(-1);
    const month = summarizeCalendar(todayKey, 'month', attendance, context, selections, weights).periods[11];
    expect(month.attendance.visits).toBe(4);
    expect(month.exercisesLogged).toBe(3);
  });
});
