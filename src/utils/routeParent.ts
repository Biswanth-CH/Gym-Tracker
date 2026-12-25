import type { Route } from '../types/gym';

/**
 * Where Back goes from a route: up the page hierarchy, never "the last page you saw".
 *
 *  Profiles                         → nothing (the top)
 *  Videos of a region → of its muscle group → all videos
 *  Leaderboard / Videos / Exercises / Timer  → Profiles (tabs of the shared section)
 *  Plan, Add profile                → Profiles
 *  Track, Exercises, Profile        → Plan (a profile's other tabs sit on its Plan tab)
 *  Today, Day                       → Plan
 *  Muscle group → Day, Target region → Muscle group, Variation → Target region, Form videos → Variation
 *  Edit profile, Security, Feedback → Profile; Weight data / Monthly stats → the tab they were opened from
 *  Library: Favourites / Muscle → Exercises, Region → Muscle, Variation → Region
 */
export function parentRoute(route: Route): Route | null {
  switch (route.name) {
    case 'profiles':
      return null;
    case 'profile-new':
    case 'leaderboard':
    case 'shared-exercises':
    case 'shared-timer':
    case 'dashboard':
      return { name: 'profiles' };
    case 'consistency':
    case 'overview':
    case 'library':
      return { name: 'dashboard', profileId: route.profileId };
    case 'videos':
      if (route.regionId) return { name: 'videos', muscleId: route.muscleId };
      return route.muscleId ? { name: 'videos' } : { name: 'profiles' };
    case 'shared-exercise':
      return { name: 'shared-exercises' };
    case 'today':
    case 'day':
      return { name: 'dashboard', profileId: route.profileId };
    case 'profile-edit':
    case 'security':
    case 'feedback':
      return { name: 'overview', profileId: route.profileId };
    case 'weight-data':
    case 'monthly-statistics':
      return route.from === 'consistency' ? { name: 'consistency', profileId: route.profileId } : { name: 'overview', profileId: route.profileId };
    case 'library-favorites':
    case 'library-muscle':
      return { name: 'library', profileId: route.profileId };
    case 'library-region':
      return { name: 'library-muscle', profileId: route.profileId, muscleId: route.muscleId };
    case 'library-exercise': {
      const { view, exerciseId, ...rest } = route;
      if (view === 'form') return { ...rest, name: 'library-exercise', exerciseId };
      return { name: 'library-region', profileId: rest.profileId, muscleId: rest.muscleId, regionId: rest.regionId, category: 'MACHINE' };
    }
    case 'muscle':
      return { name: 'day', profileId: route.profileId, dayId: route.dayId };
    case 'region':
      return { name: 'muscle', profileId: route.profileId, dayId: route.dayId, muscleId: route.muscleId };
    case 'exercise': {
      const { view, ...rest } = route;
      if (view === 'form') return { ...rest, name: 'exercise' };
      return { name: 'region', profileId: rest.profileId, dayId: rest.dayId, muscleId: rest.muscleId, regionId: rest.regionId, category: 'MACHINE' };
    }
  }
}

/** True when `candidate` is `route`'s parent page, ignoring the Machines / Alternatives tab it showed. */
export function isParentOf(candidate: Route, route: Route): boolean {
  const parent = parentRoute(route);
  if (!parent) return false;
  const strip = (r: Route) => JSON.stringify({ ...r, category: undefined });
  return strip(parent) === strip(candidate);
}

/** The route and every page above it, top first: Profiles → … → `route`. */
export function routeChain(route: Route): Route[] {
  const chain: Route[] = [route];
  for (let parent = parentRoute(route); parent; parent = parentRoute(parent)) chain.unshift(parent);
  return chain;
}

/** Identity of a page for history purposes: the Machines / Alternatives tab it shows does not count. */
export function routeKey(route: Route): string {
  return JSON.stringify({ ...route, category: undefined });
}
