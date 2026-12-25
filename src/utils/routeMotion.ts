import type { Route } from '../types/gym';

/**
 * Liquid Glass motion: which way a page change should move.
 *  - `forward`: drilling into a screen (Weekly Plan → Day → Muscle → …) slides in from the right.
 *  - `back`: returning up the stack slides in from the left.
 *  - `tab`: switching between bottom-bar tabs cross-fades with a gentle zoom (no sideways travel).
 */
export type RouteDirection = 'forward' | 'back' | 'tab';

/** How deep a screen sits in its stack. Tab roots are 0. */
const DEPTH: Record<Route['name'], number> = {
  profiles: 0,
  'profile-new': 1,
  leaderboard: 0,
  videos: 0,
  'shared-exercises': 0,
  'shared-timer': 0,
  'shared-exercise': 1,
  dashboard: 0,
  consistency: 0,
  library: 0,
  overview: 0,
  today: 1,
  'profile-edit': 1,
  security: 1,
  feedback: 1,
  day: 1,
  'weight-data': 1,
  'monthly-statistics': 1,
  'library-favorites': 1,
  'library-muscle': 1,
  muscle: 2,
  'library-region': 2,
  region: 3,
  'library-exercise': 3,
  exercise: 4,
};

export function routeDepth(route: Route): number {
  if (route.name === 'videos') return route.regionId ? 2 : route.muscleId ? 1 : 0;
  return DEPTH[route.name] ?? 0;
}

export function routeDirection(previous: Route | null, next: Route): RouteDirection {
  if (!previous) return 'tab';
  const from = routeDepth(previous);
  const to = routeDepth(next);
  if (to > from) return 'forward';
  if (to < from) return 'back';
  // Same depth: two tab roots (or a sibling swap) — no sideways travel.
  return 'tab';
}
