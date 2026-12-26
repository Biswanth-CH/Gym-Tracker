import { describe, expect, it } from 'vitest';
import { odometerParts } from '../components/ui/AnimatedNumber';
import { NAV_TABS, activeNavTab, swipeTarget, tabIndexAt } from './navTabs';
import { monthWeeks } from '../components/consistency/AttendanceMonthGrid';
import { weekDateKeys } from './progressSummary';

describe('bottom navigation tabs', () => {
  it('five tabs with Profile Settings last', () => {
    expect(NAV_TABS).toEqual(['profiles', 'weekly', 'library', 'consistency', 'settings']);
  });
  it('maps every route to its tab', () => {
    expect(activeNavTab({ name: 'profiles' })).toBe('profiles');
    expect(activeNavTab({ name: 'dashboard', profileId: 'p' })).toBe('weekly');
    expect(activeNavTab({ name: 'today', profileId: 'p' })).toBe('weekly');
    expect(activeNavTab({ name: 'day', profileId: 'p', dayId: 'monday' })).toBe('weekly');
    expect(activeNavTab({ name: 'consistency', profileId: 'p' })).toBe('consistency');
    expect(activeNavTab({ name: 'library', profileId: 'p' })).toBe('library');
    expect(activeNavTab({ name: 'library-exercise', profileId: 'p', muscleId: 'back', regionId: 'lats', exerciseId: 'x' })).toBe('library');
    expect(activeNavTab({ name: 'overview', profileId: 'p' })).toBe('settings');
    expect(activeNavTab({ name: 'weight-data', profileId: 'p', from: 'consistency' })).toBe('consistency');
    expect(activeNavTab({ name: 'monthly-statistics', profileId: 'p', from: 'overview' })).toBe('settings');
  });
  it('dragging the pill: tab under the finger (clamped to the bar)', () => {
    expect(tabIndexAt(0, 0, 500)).toBe(0);
    expect(tabIndexAt(250, 0, 500)).toBe(2);
    expect(tabIndexAt(499, 0, 500)).toBe(4);
    expect(tabIndexAt(900, 0, 500)).toBe(4);
    expect(tabIndexAt(-30, 0, 500)).toBe(0);
  });
  it('swiping: one tab per clearly horizontal swipe, ignoring small / vertical moves', () => {
    expect(swipeTarget(2, -80, 5)).toBe(3); // swipe left → next tab
    expect(swipeTarget(2, 80, 5)).toBe(1);
    expect(swipeTarget(4, -80, 0)).toBe(4); // clamped
    expect(swipeTarget(2, -20, 0)).toBe(2); // too short
    expect(swipeTarget(2, -60, 80)).toBe(2); // mostly vertical (scrolling)
  });
});

describe('odometer numbers', () => {
  it('splits text into rolling digits and static characters with stable keys', () => {
    const parts = odometerParts('79.5 kg');
    expect(parts.map((p) => p.kind).join(',')).toBe('digit,digit,text,digit,text,text,text');
    expect(parts.filter((p) => p.kind === 'digit').map((p) => p.value).join('')).toBe('795');
    // Keys count from the right, so "9" → "10" keeps the ones digit in place.
    expect(odometerParts('9').at(-1)?.key).toBe(odometerParts('10').at(-1)?.key);
    expect(odometerParts('8 🔥').some((p) => p.value === '🔥')).toBe(true);
  });
});

describe('attendance week view', () => {
  it('Monday → Sunday of the current week', () => {
    expect(weekDateKeys('2026-12-19')).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
    expect(weekDateKeys('2026-12-14')[0]).toBe('2026-12-14');
    expect(weekDateKeys('2026-12-20')[6]).toBe('2026-12-20');
  });
});

describe('attendance month calendar', () => {
  it('lays a month out in Monday-first weeks with padding', () => {
    // December 2026 starts on a Tuesday and has 31 days.
    const weeks = monthWeeks({ firstDayKey: '2026-12-01', lastDayKey: '2026-12-31' });
    expect(weeks).toHaveLength(5);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]).toBe('2026-12-01');
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks[4][3]).toBe('2026-12-31');
  });

  it('handles a month that starts on Monday', () => {
    const weeks = monthWeeks({ firstDayKey: '2027-02-01', lastDayKey: '2027-02-28' });
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]).toBe('2027-02-01');
  });
});
