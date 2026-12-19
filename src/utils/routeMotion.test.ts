import { describe, expect, it } from 'vitest';
import { confettiPlan, petalPlan } from './celebrate';
import { formatStopwatch, idleStopwatch, lapStopwatch, pauseStopwatch, startStopwatch, stopwatchElapsed } from './stopwatch';
import { FLOOD_TIMING, inkCoverage, inkLayout, seededRandom } from './inkIntro';
import { routeDepth, routeDirection } from './routeMotion';
import type { Route } from '../types/gym';

const dashboard: Route = { name: 'dashboard', profileId: 'p' };
const consistency: Route = { name: 'consistency', profileId: 'p' };
const day: Route = { name: 'day', profileId: 'p', dayId: 'monday' };

describe('route motion', () => {
  it('treats bottom-bar tabs as roots', () => {
    expect(routeDepth({ name: 'profiles' })).toBe(0);
    expect(routeDepth(dashboard)).toBe(0);
    expect(routeDepth({ name: 'library', profileId: 'p' })).toBe(0);
  });

  it('slides forward when drilling in and back when returning', () => {
    expect(routeDirection(dashboard, day)).toBe('forward');
    expect(routeDirection(day, dashboard)).toBe('back');
  });

  it('cross-fades between tabs and on first paint', () => {
    expect(routeDirection(dashboard, consistency)).toBe('tab');
    expect(routeDirection(null, dashboard)).toBe('tab');
  });
});

import { nearestTabForOffset, pillOffsetAt } from './navTabs';

describe('finger-following tab pill', () => {
  it('centres the pill under the finger and keeps it inside the bar', () => {
    expect(pillOffsetAt(250, 0, 500)).toBe(200); // slot 100 → centred
    expect(pillOffsetAt(-40, 0, 500)).toBe(0);
    expect(pillOffsetAt(900, 0, 500)).toBe(400);
  });

  it('settles on the tab the pill covers most', () => {
    expect(nearestTabForOffset(140, 500)).toBe(1);
    expect(nearestTabForOffset(160, 500)).toBe(2);
    expect(nearestTabForOffset(400, 500)).toBe(4);
  });
});

describe('celebration particles', () => {
  const seeded = () => {
    let seed = 7;
    return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  };
  it('fires confetti mostly upward from the button', () => {
    const plan = confettiPlan(70, seeded());
    expect(plan).toHaveLength(70);
    expect(plan.filter((p) => p.dy < 0).length).toBeGreaterThan(60);
  });
  it('starts petals across the screen and lets them fall slowly', () => {
    const plan = petalPlan(26, seeded());
    expect(plan.every((p) => p.startX >= 0 && p.startX <= 1)).toBe(true);
    expect(Math.min(...plan.map((p) => p.duration))).toBeGreaterThanOrEqual(2600);
  });
});

describe('stopwatch', () => {
  it('banks time across pause and records laps', () => {
    let s = startStopwatch(idleStopwatch(), 1000);
    s = lapStopwatch(s, 3500);
    s = pauseStopwatch(s, 5000);
    expect(stopwatchElapsed(s, 9000)).toBe(4000);
    expect(s.laps).toEqual([2500]);
    s = startStopwatch(s, 10_000);
    expect(stopwatchElapsed(s, 11_000)).toBe(5000);
  });
  it('formats minutes, seconds and hundredths', () => {
    expect(formatStopwatch(83_456)).toBe('1:23.45');
    expect(formatStopwatch(3_723_450)).toBe('1:02:03.45');
  });
});

describe('ink flood when opening a profile', () => {
  it('starts from the tapped point and reaches the far corner later', () => {
    const { seeds } = inkLayout(390, 844, seededRandom(3), { x: 100, y: 200 });
    expect(seeds[0]).toEqual({ x: 100, y: 200, delay: 0 });
    expect(seeds[1].x).toBeGreaterThan(300);
    expect(seeds[1].y).toBeGreaterThan(700);
    expect(seeds[1].delay).toBeGreaterThan(0);
  });
  it('covers the screen at the end of the spread and drains afterwards', () => {
    expect(inkCoverage(FLOOD_TIMING.spread, FLOOD_TIMING)).toBe(1);
    expect(inkCoverage(FLOOD_TIMING.spread + FLOOD_TIMING.hold + FLOOD_TIMING.retract / 2, FLOOD_TIMING)).toBeLessThan(1);
    expect(inkCoverage(FLOOD_TIMING.spread + FLOOD_TIMING.hold + FLOOD_TIMING.retract, FLOOD_TIMING)).toBe(0);
  });
});

describe('set stepper', () => {
  it('steps weight by unit and never goes below zero', async () => {
    const { stepDraftValue, stepSizeFor } = await import('./setPlanDraft');
    expect(stepSizeFor('weight', 'KG', 'REPS')).toBe(2.5);
    expect(stepSizeFor('weight', 'LB', 'REPS')).toBe(5);
    expect(stepSizeFor('reps', 'KG', 'SECONDS')).toBe(5);
    expect(stepDraftValue('20', 2.5, 'weight')).toBe('22.5');
    expect(stepDraftValue('', 2.5, 'weight')).toBe('2.5');
    expect(stepDraftValue('1', -2.5, 'weight')).toBe('0');
    expect(stepDraftValue('1', -1, 'reps')).toBe('1');
    expect(stepDraftValue('12,5', 1, 'reps')).toBe('13.5');
  });
});

describe('pull to refresh', () => {
  it('resists, caps and reports progress', async () => {
    const { pullDistance, pullProgress, PULL_MAX, PULL_TRIGGER } = await import('./pullToRefresh');
    expect(pullDistance(-20)).toBe(0);
    expect(pullDistance(40)).toBeLessThan(40);
    expect(pullDistance(160)).toBeGreaterThanOrEqual(PULL_TRIGGER);
    expect(pullDistance(5000)).toBeLessThanOrEqual(PULL_MAX);
    expect(pullDistance(100)).toBeGreaterThan(pullDistance(50));
    expect(pullProgress(0)).toBe(0);
    expect(pullProgress(PULL_TRIGGER * 2)).toBe(1);
  });
});

describe('leaderboard ranking', () => {
  it('two profiles on 2 days share 1st and everyone on 0 is 2nd', async () => {
    const { rankByValue } = await import('./leaderboard');
    const ranked = rankByValue([2, 2, 0, 0, 0, 0], (value) => value);
    expect(ranked.map((entry) => entry.rank)).toEqual([1, 1, 2, 2, 2, 2]);
    expect(rankByValue([5, 3, 3, 1], (value) => value).map((entry) => entry.rank)).toEqual([1, 2, 2, 3]);
  });
});

describe('leaderboard year', () => {
  it('counts gym days from 1 January to today only', async () => {
    const { calculateRangeStats } = await import('./consistencyUtils');
    const attendance = new Map([
      ['2025-12-30', 'ATTENDED'],
      ['2026-01-05', 'ATTENDED'],
      ['2026-06-10', 'ATTENDED'],
      ['2026-12-18', 'ATTENDED'],
      ['2026-12-21', 'ATTENDED'],
    ] as const);
    const stats = calculateRangeStats('2026-01-01', '2026-12-31', attendance as never, { todayKey: '2026-12-19', trackingStartKey: '2025-01-01' });
    expect(stats.visits).toBe(3);
  });
});

describe('colour wheel', () => {
  it('converts between hex, hsv and wheel points', async () => {
    const { hexToHsv, hsvToHex, hueSatToPoint, pointToHueSat } = await import('./colorWheel');
    expect(hsvToHex({ h: 0, s: 1, v: 1 })).toBe('#FF0000');
    expect(hsvToHex({ h: 120, s: 1, v: 1 })).toBe('#00FF00');
    expect(hsvToHex(hexToHsv('#4F46E5'))).toBe('#4F46E5');
    expect(pointToHueSat(0, -50, 50)).toEqual({ h: 0, s: 1 });
    expect(pointToHueSat(50, 0, 50).h).toBe(90);
    expect(pointToHueSat(0, 0, 50).s).toBe(0);
    const point = hueSatToPoint(90, 0.5, 100);
    expect(Math.round(point.x)).toBe(50);
    expect(Math.abs(Math.round(point.y))).toBe(0);
  });
});

describe('favourites page route', () => {
  it('parses and builds the favourites page and slides in like a sub-page', async () => {
    const { parseHash, routeToHash } = await import('../hooks/useHashRoute');
    const route = parseHash('#/profile/abc/library/favorites');
    expect(route).toEqual({ name: 'library-favorites', profileId: 'abc' });
    expect(routeToHash(route)).toBe('#/profile/abc/library/favorites');
    expect(routeDirection({ name: 'library', profileId: 'abc' }, route)).toBe('forward');
  });
});

describe('exercise equipment filter', () => {
  it('keeps only exercises that use the chosen equipment, and counts as filtering', async () => {
    const { EMPTY_LIBRARY_FILTERS, filterExercises, isFiltering } = await import('./libraryFilters');
    const { EXERCISE_LIBRARY } = await import('../constants/exerciseLibrary');
    const equipmentId = EXERCISE_LIBRARY[0].equipment[0];
    const filters = { ...EMPTY_LIBRARY_FILTERS, equipmentId };
    const results = filterExercises(EXERCISE_LIBRARY, filters, new Set());
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((exercise) => exercise.equipment.includes(equipmentId))).toBe(true);
    expect(isFiltering(filters)).toBe(true);
    expect(isFiltering(EMPTY_LIBRARY_FILTERS)).toBe(false);
  });
});
