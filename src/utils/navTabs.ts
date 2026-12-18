import type { Route } from '../types/gym';

/** Bottom navigation tabs (Phase 10), left to right. Profile Settings is last. */
export const NAV_TABS = ['profiles', 'weekly', 'consistency', 'library', 'settings'] as const;
export type NavTabId = (typeof NAV_TABS)[number];

/** Which tab a route belongs to. */
export function activeNavTab(route: Route): NavTabId {
  switch (route.name) {
    case 'profiles':
      return 'profiles';
    case 'consistency':
      return 'consistency';
    case 'overview':
      return 'settings';
    case 'library':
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
export function tabIndexAt(x: number, barLeft: number, barWidth: number, count = NAV_TABS.length): number {
  if (barWidth <= 0) return 0;
  const relative = (x - barLeft) / barWidth;
  return Math.max(0, Math.min(count - 1, Math.floor(relative * count)));
}

/** A horizontal swipe on the bar moves one tab left / right (≥ 40 px, mostly horizontal). */
export function swipeTarget(currentIndex: number, dx: number, dy: number, count = NAV_TABS.length): number {
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return currentIndex;
  return Math.max(0, Math.min(count - 1, currentIndex + (dx < 0 ? 1 : -1)));
}
