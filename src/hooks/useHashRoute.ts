import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { runHeroTransition } from '../utils/heroTransition';
import { isDayId } from '../constants/workoutSchedule';
import type { ExerciseCategory, Route } from '../types/gym';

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

let preserveScrollOnNextChange = false;


export function useHashRoute(): [Route, (route: Route, options?: NavigateOptions) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      const apply = () => {
        setRoute(parseHash(window.location.hash));
        if (!preserveScrollOnNextChange) window.scrollTo({ top: 0 });
        preserveScrollOnNextChange = false;
      };
      // Liquid Glass: a tapped card grows into the page it opens (View Transitions, where supported).
      if (!runHeroTransition(() => flushSync(apply))) apply();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: Route, options: NavigateOptions = {}) => {
    const hash = routeToHash(next);
    if (options.replace) {
      preserveScrollOnNextChange = true;
      window.location.replace(`${window.location.pathname}${window.location.search}${hash}`);
    } else {
      window.location.hash = hash;
    }
  }, []);

  return [route, navigate];
}
