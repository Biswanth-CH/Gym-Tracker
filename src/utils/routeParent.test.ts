import { describe, expect, it } from 'vitest';
import { isParentOf, parentRoute, routeChain } from './routeParent';

const p = 'p1';

describe('parentRoute (Back follows the page hierarchy)', () => {
  it('has no Back on Profiles and sends hub tabs to Profiles', () => {
    expect(parentRoute({ name: 'profiles' })).toBeNull();
    expect(parentRoute({ name: 'leaderboard' })).toEqual({ name: 'profiles' });
    expect(parentRoute({ name: 'shared-timer' })).toEqual({ name: 'profiles' });
    expect(parentRoute({ name: 'shared-exercise', exerciseId: 'x' })).toEqual({ name: 'shared-exercises' });
  });

  it('sends Plan to Profiles and the other profile tabs to Plan', () => {
    expect(parentRoute({ name: 'dashboard', profileId: p })).toEqual({ name: 'profiles' });
    for (const name of ['consistency', 'overview', 'library'] as const) {
      expect(parentRoute({ name, profileId: p })).toEqual({ name: 'dashboard', profileId: p });
    }
  });

  it('builds the chain from Profiles down', () => {
    expect(routeChain({ name: 'muscle', profileId: p, dayId: 'monday', muscleId: 'm' }).map((r) => r.name)).toEqual(['profiles', 'dashboard', 'day', 'muscle']);
    expect(routeChain({ name: 'consistency', profileId: p }).map((r) => r.name)).toEqual(['profiles', 'dashboard', 'consistency']);
    expect(routeChain({ name: 'shared-timer' }).map((r) => r.name)).toEqual(['profiles', 'shared-timer']);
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
