import { useCallback, useEffect, useRef, useState } from 'react';
import { isDayId } from '../constants/workoutSchedule';
import type { ExerciseCategory, Route } from '../types/gym';
import { rememberScroll, rememberedScroll } from '../utils/scroller';
import { parentRoute, routeChain, routeKey } from '../utils/routeParent';

/**
 * Minimal hash-based router. Hash URLs (#/profile/123) need no server
 * rewrites, so they work on GitHub Pages, survive refresh and support
 * the browser / phone back button.
 *
 *   #/
 *   #/new-profile                (Add profile)
 *   #/videos[/<muscle>[/<region>]]
 *   #/leaderboard | #/exercises[/<exercise>] | #/timer   (shared Profiles section)
 *   #/profile/<id>
 *   #/profile/<id>/today         (today's attendance + weight)
 *   #/profile/<id>/consistency
 *   #/profile/<id>/overview
 *   #/profile/<id>/overview/(edit[/look]|security|feedback)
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
  if (s[0] === 'new-profile') return { name: 'profile-new' };
  if (s[0] === 'timer') return { name: 'shared-timer' };
  if (s[0] === 'videos') return { name: 'videos', ...(s[1] ? { muscleId: s[1] } : {}), ...(s[1] && s[2] ? { regionId: s[2] } : {}) };
  if (s[0] === 'exercises') return s[1] ? { name: 'shared-exercise', exerciseId: s[1] } : { name: 'shared-exercises' };
  if (s[0] !== 'profile' || !s[1]) return { name: 'profiles' };
  const profileId = s[1];

  if (s[2] === 'today') return { name: 'today', profileId };
  if (s[2] === 'consistency' || s[2] === 'overview') {
    const from = s[2];
    if (s[3] === 'weight-data') return { name: 'weight-data', profileId, from };
    if (s[3] === 'monthly-statistics') return { name: 'monthly-statistics', profileId, from };
    if (s[3] === 'edit' && from === 'overview') return { name: 'profile-edit', profileId, ...(s[4] === 'look' || s[4] === 'body' ? { step: s[4] } : {}) };
    if (s[3] === 'security' && from === 'overview') return { name: 'security', profileId };
    if (s[3] === 'feedback' && from === 'overview') return { name: 'feedback', profileId };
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
    case 'profile-new':
      return '#/new-profile';
    case 'leaderboard':
      return '#/leaderboard';
    case 'videos':
      return ['#/videos', route.muscleId, route.muscleId && route.regionId].filter(Boolean).map((part, i) => (i === 0 ? part : enc(part as string))).join('/');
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
      return `#/profile/${enc(route.profileId)}/overview/edit${route.step ? `/${route.step}` : ''}`;
    case 'security':
      return `#/profile/${enc(route.profileId)}/overview/security`;
    case 'feedback':
      return `#/profile/${enc(route.profileId)}/overview/feedback`;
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
  /** Going back to a page that is already on screen (a finished swipe back): no entrance animation. */
  restore?: boolean;
}

/** How the current page was reached: a normal move, or a return the user already watched happen. */
export type Arrival = 'nav' | 'restore';

export interface HashRouteControls {
  /** The page beneath the current one (where Back goes), or null on Profiles. */
  below: () => Route | null;
  /** How the current page arrived. 'restore' = swipe back or the phone's Back: don't animate it in again. */
  arrival: Arrival;
  /** Where the page should be scrolled to: as it was left when going back, else the top. null keeps it as it is. */
  scrollTop: number | null;
}

/*
 * History mirrors the page hierarchy as a real stack: Profiles → Plan → Day → Muscle group …
 * Each entry stores the chain of pages beneath it, so the app always knows what the phone's Back
 * (or a swipe back) will land on.
 *
 *  - Opening a child page pushes one entry, while its parent is still on screen. The browser's
 *    back preview for that entry is therefore the real parent page.
 *  - Moving sideways or up (a tab, a Back button) steps back to the deepest page the two places
 *    share and replaces from there. Entries below are never rewritten, so a back preview never
 *    shows a screen from an earlier visit (the old "Muscle group behind Track" glitch).
 *  - On a tab's first page Back goes to the tab's parent: Plan for a profile's Track / Exercises /
 *    Profile tabs, Profiles for Plan and for Leaderboard / Exercises / Timer.
 */
type Entry = { gt: number; chain: string[] };

const urlFor = (hash: string) => `${window.location.pathname}${window.location.search}${hash}`;
const keyOf = (hash: string) => routeKey(parseHash(hash));
const readEntry = (): Entry | null => {
  const state = window.history.state as Partial<Entry> | null;
  return state && typeof state.gt === 'number' && Array.isArray(state.chain) && state.chain.length === state.gt + 1 ? (state as Entry) : null;
};

/** Hashes of every page from the top down to `route` (the route's own exact hash last). */
const chainFor = (route: Route): string[] => routeChain(route).map((r, i, all) => (i === all.length - 1 ? routeToHash(route) : routeToHash(r)));

export function useHashRoute(): [Route, (route: Route, options?: NavigateOptions) => void, HashRouteControls] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const current = useRef(route);
  /** The stack the app wants history to hold; history catches up after any step back. */
  const planned = useRef<string[]>([]);
  /** True while a history.go() of ours is on its way (its popstate is not the user's Back). */
  const travelling = useRef(false);
  const arrival = useRef<Arrival>('nav');

  const scrollTop = useRef<number | null>(null);

  const show = useCallback((next: Route, scroll: 'keep' | 'top' | 'back', how: Arrival = 'nav') => {
    rememberScroll(routeToHash(current.current));
    scrollTop.current = scroll === 'keep' ? null : scroll === 'back' ? rememberedScroll(routeToHash(next)) : 0;
    current.current = next;
    arrival.current = how;
    setRoute(next);
    window.dispatchEvent(new Event(PAGE_EVENT));
  }, []);

  /** Bring history in line with `planned`: step back to the shared page, then replace / push. */
  const sync = useCallback(() => {
    const target = planned.current;
    const actual = readEntry()?.chain ?? [];
    let shared = 0;
    while (shared < actual.length && shared < target.length && keyOf(actual[shared]) === keyOf(target[shared])) shared += 1;
    // Stand on the deepest page both stacks keep (or the first one that differs).
    const stand = Math.min(shared, target.length - 1);
    const depth = actual.length - 1;
    if (stand < depth) {
      travelling.current = true;
      window.history.go(stand - depth);
      return;
    }
    let from = depth + 1;
    if (stand === depth && depth >= 0) {
      window.history.replaceState({ gt: depth, chain: target.slice(0, depth + 1) } satisfies Entry, '', urlFor(target[depth]));
    } else if (depth < 0) {
      window.history.replaceState({ gt: 0, chain: target.slice(0, 1) } satisfies Entry, '', urlFor(target[0]));
      from = 1;
    }
    for (let i = from; i < target.length; i += 1) {
      window.history.pushState({ gt: i, chain: target.slice(0, i + 1) } satisfies Entry, '', urlFor(target[i]));
    }
  }, []);

  useEffect(() => {
    const entry = readEntry();
    if (entry && entry.chain[entry.gt] === routeToHash(current.current)) {
      planned.current = entry.chain; // a reload: history is already in shape
    } else {
      planned.current = chainFor(current.current);
      window.history.replaceState(null, '', window.location.href);
      sync();
    }

    const onPopState = () => {
      if (travelling.current) {
        travelling.current = false;
        sync();
        return;
      }
      const landed = parseHash(window.location.hash);
      const entry = readEntry();
      const back = entry !== null && entry.gt < planned.current.length - 1;
      if (entry) {
        planned.current = entry.chain;
      } else {
        // A typed URL or a link made an entry of its own: describe it, without rebuilding below.
        planned.current = chainFor(landed);
        window.history.replaceState({ gt: planned.current.length - 1, chain: planned.current } satisfies Entry, '', window.location.href);
      }
      // The phone's own Back already animated: the page just appears, without its entrance.
      if (routeToHash(landed) !== routeToHash(current.current)) show(landed, back ? 'back' : 'top', 'restore');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [show, sync]);

  const navigate = useCallback(
    (next: Route, options: NavigateOptions = {}) => {
      const hash = routeToHash(next);
      if (hash === routeToHash(current.current) && !options.replace) return;
      const wanted = chainFor(next);
      // Keep the exact pages already underneath (e.g. the Alternatives tab of a region).
      const kept = planned.current;
      for (let i = 0; i < wanted.length - 1 && i < kept.length && keyOf(kept[i]) === keyOf(wanted[i]); i += 1) wanted[i] = kept[i];
      const back = wanted.length < kept.length && keyOf(kept[wanted.length - 1]) === keyOf(hash);
      planned.current = wanted;
      if (!travelling.current) sync();
      show(next, options.replace ? 'keep' : back ? 'back' : 'top', options.restore ? 'restore' : 'nav');
    },
    [show, sync],
  );

  const below = useCallback((): Route | null => {
    const stack = planned.current;
    return stack.length > 1 ? parseHash(stack[stack.length - 2]) : parentRoute(current.current);
  }, []);

  // A finished swipe back: the page beneath is already on screen, so it is restored, not re-entered.
  useEffect(() => {
    const onBack = () => {
      const target = below();
      if (target) navigate(target, { restore: true });
    };
    window.addEventListener(BACK_EVENT, onBack);
    return () => window.removeEventListener(BACK_EVENT, onBack);
  }, [navigate, below]);

  return [route, navigate, { below, arrival: arrival.current, scrollTop: scrollTop.current }];
}

/** Dispatched on window to go to the page beneath the current one. */
export const BACK_EVENT = 'gymtrack:back';
/** Dispatched on window while a swipe back runs: detail 'start' draws the page beneath, 'end' drops it. */
export const PEEK_EVENT = 'gymtrack:peek';
/** Dispatched on window when another page opens. */
export const PAGE_EVENT = 'gymtrack:page';
