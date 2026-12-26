import type { HubRoute, Route } from '../types/gym';

/** Tabs of the shared Profiles section (no profile open). */
export const HUB_TABS = ['profiles', 'leaderboard', 'videos', 'shared-exercises', 'shared-timer'] as const;
export type HubTabId = (typeof HUB_TABS)[number];

const HUB_ROUTE_NAMES: ReadonlySet<Route['name']> = new Set(['profiles', 'profile-new', 'leaderboard', 'videos', 'shared-exercises', 'shared-exercise', 'shared-timer']);

export function isHubRoute(route: Route): route is HubRoute {
  return HUB_ROUTE_NAMES.has(route.name);
}

export function activeHubTab(route: HubRoute): HubTabId {
  if (route.name === 'shared-exercise') return 'shared-exercises';
  return route.name === 'profile-new' ? 'profiles' : route.name;
}

/** Bottom navigation tabs (Phase 10), left to right. Profile Settings is last. */
export const NAV_TABS = ['profiles', 'weekly', 'library', 'consistency', 'settings'] as const;
export type NavTabId = (typeof NAV_TABS)[number];

/** Which tab a route belongs to. */
export function activeNavTab(route: Route): NavTabId {
  if (isHubRoute(route)) return 'profiles';
  switch (route.name) {
    case 'consistency':
      return 'consistency';
    case 'overview':
    case 'profile-edit':
    case 'security':
    case 'feedback':
      return 'settings';
    case 'library':
    case 'library-favorites':
    case 'library-muscle':
    case 'library-region':
    case 'library-exercise':
      return 'library';
    case 'weight-data':
    case 'monthly-statistics':
      // These belong to the screen they were opened from.
      return route.from === 'consistency' ? 'consistency' : 'settings';
    default:
      return 'weekly';
  }
}

/** Tab index under a horizontal position inside the bar (for dragging the pill). */
export function tabIndexAt(x: number, barLeft: number, barWidth: number, count: number = NAV_TABS.length): number {
  if (barWidth <= 0) return 0;
  const relative = (x - barLeft) / barWidth;
  return Math.max(0, Math.min(count - 1, Math.floor(relative * count)));
}

/** A horizontal swipe on the bar moves one tab left / right (≥ 40 px, mostly horizontal). */
export function swipeTarget(currentIndex: number, dx: number, dy: number, count: number = NAV_TABS.length): number {
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return currentIndex;
  return Math.max(0, Math.min(count - 1, currentIndex + (dx < 0 ? 1 : -1)));
}

/**
 * Finger-following pill: where the pill's left edge sits (px from the track start) so its centre
 * is under the finger, kept inside the track.
 */
export function pillOffsetAt(fingerX: number, trackLeft: number, trackWidth: number, count: number = NAV_TABS.length): number {
  if (trackWidth <= 0) return 0;
  const slot = trackWidth / count;
  const offset = fingerX - trackLeft - slot / 2;
  return Math.max(0, Math.min(trackWidth - slot, offset));
}

/** The tab the pill settles on when the finger lifts: the one it covers most. */
export function nearestTabForOffset(offset: number, trackWidth: number, count: number = NAV_TABS.length): number {
  if (trackWidth <= 0) return 0;
  const slot = trackWidth / count;
  return Math.max(0, Math.min(count - 1, Math.round(offset / slot)));
}
