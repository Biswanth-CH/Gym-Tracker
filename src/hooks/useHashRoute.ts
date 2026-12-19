import { useCallback, useEffect, useRef, useState } from 'react';
import { isDayId } from '../constants/workoutSchedule';
import type { ExerciseCategory, Route } from '../types/gym';
import { isParentOf, parentRoute } from '../utils/routeParent';

/**
 * Minimal hash-based router. Hash URLs (#/profile/123) need no server
 * rewrites, so they work on GitHub Pages, survive refresh and support
 * the browser / phone back button.
 *
 *   #/
 *   #/leaderboard | #/exercises[/<exercise>] | #/timer   (shared Profiles section)
 *   #/profile/<id>
 *   #/profile/<id>/today         (today's attendance + weight)
 *   #/profile/<id>/consistency
 *   #/profile/<id>/overview
 *   #/profile/<id>/(overview|consistency)/(weight-data|monthly-statistics)
 *   …/exercise/<exercise>/form   (form reference videos; day and library routes)
 *   #/profile/<id>/library/favorites   (favourite exercises, full page)
 *   #/profile/<id>/library[/muscle/<muscle>[/region/<region>[/alternatives | /exercise/<exercise>]]]
 *   #/profile/<id>/day/<day>
 *   #/profile/<id>/day/<day>/muscle/<muscle>
 *   #/profile/<id>/day/<day>/muscle/<muscle>/region/<region>[/alternatives]
 *   #/profile/<id>/day/<day>/muscle/<muscle>/region/<region>/exercise/<exercise>
 */

const CATEGORY_SEGMENT: Record<ExerciseCategory, string> = { MACHINE: 'machines', ALTERNATIVE: 'alternatives' };

export function parseHash(hash: string): Route {
  const s = hash
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });

  if (s[0] === 'leaderboard') return { name: 'leaderboard' };
  if (s[0] === 'timer') return { name: 'shared-timer' };
  if (s[0] === 'exercises') return s[1] ? { name: 'shared-exercise', exerciseId: s[1] } : { name: 'shared-exercises' };
  if (s[0] !== 'profile' || !s[1]) return { name: 'profiles' };
  const profileId = s[1];

  if (s[2] === 'today') return { name: 'today', profileId };
  if (s[2] === 'consistency' || s[2] === 'overview') {
    const from = s[2];
    if (s[3] === 'weight-data') return { name: 'weight-data', profileId, from };
    if (s[3] === 'monthly-statistics') return { name: 'monthly-statistics', profileId, from };
    if (s[3] === 'edit' && from === 'overview') return { name: 'profile-edit', profileId };
    return from === 'consistency' ? { name: 'consistency', profileId } : { name: 'overview', profileId };
  }
  if (s[2] === 'library') {
    if (s[3] === 'favorites') return { name: 'library-favorites', profileId };
    if (s[3] !== 'muscle' || !s[4]) return { name: 'library', profileId };
    const libraryMuscleId = s[4];
    if (s[5] !== 'region' || !s[6]) return { name: 'library-muscle', profileId, muscleId: libraryMuscleId };
    if (s[7] === 'exercise' && s[8]) {
      return { name: 'library-exercise', profileId, muscleId: libraryMuscleId, regionId: s[6], exerciseId: s[8], ...(s[9] === 'form' ? { view: 'form' as const } : {}) };
    }
    return {
      name: 'library-region',
      profileId,
      muscleId: libraryMuscleId,
      regionId: s[6],
      category: s[7] === CATEGORY_SEGMENT.ALTERNATIVE ? 'ALTERNATIVE' : 'MACHINE',
    };
  }
  if (s[2] !== 'day' || !s[3] || !isDayId(s[3])) return { name: 'dashboard', profileId };
  const dayId = s[3];

  if (s[4] !== 'muscle' || !s[5]) return { name: 'day', profileId, dayId };
  const muscleId = s[5];

  if (s[6] !== 'region' || !s[7]) return { name: 'muscle', profileId, dayId, muscleId };
  const regionId = s[7];

  if (s[8] === 'exercise' && s[9]) {
    return { name: 'exercise', profileId, dayId, muscleId, regionId, exerciseId: s[9], ...(s[10] === 'form' ? { view: 'form' as const } : {}) };
  }
  return {
    name: 'region',
    profileId,
    dayId,
    muscleId,
    regionId,
    category: s[8] === CATEGORY_SEGMENT.ALTERNATIVE ? 'ALTERNATIVE' : 'MACHINE',
  };
}

const enc = encodeURIComponent;

export function routeToHash(route: Route): string {
  switch (route.name) {
    case 'profiles':
      return '#/';
    case 'leaderboard':
      return '#/leaderboard';
    case 'shared-timer':
      return '#/timer';
    case 'shared-exercises':
      return '#/exercises';
    case 'shared-exercise':
      return `#/exercises/${enc(route.exerciseId)}`;
    case 'dashboard':
      return `#/profile/${enc(route.profileId)}`;
    case 'today':
      return `#/profile/${enc(route.profileId)}/today`;
    case 'consistency':
      return `#/profile/${enc(route.profileId)}/consistency`;
    case 'overview':
      return `#/profile/${enc(route.profileId)}/overview`;
    case 'profile-edit':
      return `#/profile/${enc(route.profileId)}/overview/edit`;
    case 'library':
      return `#/profile/${enc(route.profileId)}/library`;
    case 'library-favorites':
      return `#/profile/${enc(route.profileId)}/library/favorites`;
    case 'library-muscle':
      return `#/profile/${enc(route.profileId)}/library/muscle/${enc(route.muscleId)}`;
    case 'library-region': {
      const base = `#/profile/${enc(route.profileId)}/library/muscle/${enc(route.muscleId)}/region/${enc(route.regionId)}`;
      return route.category === 'ALTERNATIVE' ? `${base}/${CATEGORY_SEGMENT.ALTERNATIVE}` : base;
    }
    case 'library-exercise':
      return `#/profile/${enc(route.profileId)}/library/muscle/${enc(route.muscleId)}/region/${enc(route.regionId)}/exercise/${enc(route.exerciseId)}${route.view === 'form' ? '/form' : ''}`;
    case 'weight-data':
      return `#/profile/${enc(route.profileId)}/${route.from}/weight-data`;
    case 'monthly-statistics':
      return `#/profile/${enc(route.profileId)}/${route.from}/monthly-statistics`;
    case 'day':
      return `#/profile/${enc(route.profileId)}/day/${route.dayId}`;
    case 'muscle':
      return `#/profile/${enc(route.profileId)}/day/${route.dayId}/muscle/${enc(route.muscleId)}`;
    case 'region': {
      const base = `#/profile/${enc(route.profileId)}/day/${route.dayId}/muscle/${enc(route.muscleId)}/region/${enc(route.regionId)}`;
      return route.category === 'ALTERNATIVE' ? `${base}/${CATEGORY_SEGMENT.ALTERNATIVE}` : base;
    }
    case 'exercise':
      return `#/profile/${enc(route.profileId)}/day/${route.dayId}/muscle/${enc(route.muscleId)}/region/${enc(
        route.regionId,
      )}/exercise/${enc(route.exerciseId)}${route.view === 'form' ? '/form' : ''}`;
  }
}

export interface NavigateOptions {
  /** Replace the current history entry (e.g. switching tabs) instead of pushing a new one. */
  replace?: boolean;
}

/*
 * History follows the page hierarchy, not the order pages were visited. The app keeps two
 * entries: the parent page underneath, the current page on top. The phone's Back (or a swipe
 * back) therefore always lands on the parent page, and the stack is rebuilt for it.
 */
type Seat = { gt: 0 | 1 };

const urlFor = (hash: string) => `${window.location.pathname}${window.location.search}${hash}`;
const seatIndex = (): number | null => {
  const state = window.history.state as Seat | null;
  return state && typeof state.gt === 'number' ? state.gt : null;
};

/** From the bottom entry: parent underneath, `current` on top (or just `current` at the top level). */
function seat(current: Route, parent: Route | null = parentRoute(current)): void {
  if (parent) {
    window.history.replaceState({ gt: 0 } satisfies Seat, '', urlFor(routeToHash(parent)));
    window.history.pushState({ gt: 1 } satisfies Seat, '', urlFor(routeToHash(current)));
  } else {
    window.history.replaceState({ gt: 0 } satisfies Seat, '', urlFor(routeToHash(current)));
  }
}

export function useHashRoute(): [Route, (route: Route, options?: NavigateOptions) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const current = useRef(route);
  /** A navigation waiting for history.back() to reach the bottom entry. */
  const pending = useRef<{ route: Route; parent: Route | null } | null>(null);

  const show = useCallback((next: Route, keepScroll: boolean) => {
    current.current = next;
    setRoute(next);
    if (!keepScroll) window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    // First load (or a reload on the bottom entry): put the parent underneath.
    if (seatIndex() !== 1) seat(current.current);

    const onPopState = () => {
      const waiting = pending.current;
      if (waiting) {
        pending.current = null;
        seat(waiting.route, waiting.parent);
        return;
      }
      const landed = parseHash(window.location.hash);
      const index = seatIndex();
      // Back reached the parent entry (or a link / typed URL made a fresh one): rebuild under it.
      if (index !== 1) seat(landed);
      if (routeToHash(landed) !== routeToHash(current.current)) {
        // The phone's own Back: dissolve the parent in instead of replaying its entrance.
        const root = document.documentElement;
        root.dataset.enter = 'dissolve';
        window.setTimeout(() => {
          if (root.dataset.enter === 'dissolve') delete root.dataset.enter;
        }, 420);
        show(landed, false);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [show]);

  const navigate = useCallback(
    (next: Route, options: NavigateOptions = {}) => {
      const from = current.current;
      const hash = routeToHash(next);
      if (hash === routeToHash(from) && !options.replace) return;
      // Keep the exact page underneath when it is the parent (e.g. Alternatives tab of a region).
      const parent = isParentOf(from, next) ? from : parentRoute(next);
      const sameParent = (() => {
        const a = parentRoute(from);
        return a && parent ? routeToHash(a) === routeToHash(parent) : a === parent;
      })();
      if (options.replace && sameParent) {
        window.history.replaceState(window.history.state, '', urlFor(hash));
      } else if (seatIndex() === 1) {
        pending.current = { route: next, parent };
        window.history.back();
      } else {
        seat(next, parent);
      }
      show(next, Boolean(options.replace));
    },
    [show],
  );

  return [route, navigate];
}
