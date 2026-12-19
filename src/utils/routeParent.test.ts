import { describe, expect, it } from 'vitest';
import { isParentOf, parentRoute } from './routeParent';

const p = 'p1';

describe('parentRoute (Back follows the page hierarchy)', () => {
  it('has no Back on Profiles and sends hub tabs to Profiles', () => {
    expect(parentRoute({ name: 'profiles' })).toBeNull();
    expect(parentRoute({ name: 'leaderboard' })).toEqual({ name: 'profiles' });
    expect(parentRoute({ name: 'shared-timer' })).toEqual({ name: 'profiles' });
    expect(parentRoute({ name: 'shared-exercise', exerciseId: 'x' })).toEqual({ name: 'shared-exercises' });
  });

  it('sends profile tabs straight to Profiles', () => {
    for (const name of ['dashboard', 'consistency', 'overview', 'library'] as const) {
      expect(parentRoute({ name, profileId: p })).toEqual({ name: 'profiles' });
    }
  });

  it('walks up Day → Muscle → Region → Variation', () => {
    expect(parentRoute({ name: 'day', profileId: p, dayId: 'monday' })).toEqual({ name: 'dashboard', profileId: p });
    expect(parentRoute({ name: 'muscle', profileId: p, dayId: 'monday', muscleId: 'm' })).toEqual({ name: 'day', profileId: p, dayId: 'monday' });
    expect(parentRoute({ name: 'region', profileId: p, dayId: 'monday', muscleId: 'm', regionId: 'r', category: 'ALTERNATIVE' })).toEqual({
      name: 'muscle',
      profileId: p,
      dayId: 'monday',
      muscleId: 'm',
    });
    const exercise = { name: 'exercise', profileId: p, dayId: 'monday', muscleId: 'm', regionId: 'r', exerciseId: 'e' } as const;
    expect(parentRoute(exercise)).toMatchObject({ name: 'region', regionId: 'r' });
    expect(parentRoute({ ...exercise, view: 'form' })).toEqual(exercise);
  });

  it('sends Edit profile to Profile and detail views to the tab they came from', () => {
    expect(parentRoute({ name: 'profile-edit', profileId: p })).toEqual({ name: 'overview', profileId: p });
    expect(parentRoute({ name: 'weight-data', profileId: p, from: 'consistency' })).toEqual({ name: 'consistency', profileId: p });
  });

  it('matches a parent whatever Machines / Alternatives tab it showed', () => {
    const region = { name: 'region', profileId: p, dayId: 'monday', muscleId: 'm', regionId: 'r', category: 'ALTERNATIVE' } as const;
    expect(isParentOf(region, { name: 'exercise', profileId: p, dayId: 'monday', muscleId: 'm', regionId: 'r', exerciseId: 'e' })).toBe(true);
    expect(isParentOf({ name: 'profiles' }, { name: 'day', profileId: p, dayId: 'monday' })).toBe(false);
  });
});
