import { useCallback, useSyncExternalStore } from 'react';

/**
 * Recently viewed exercises (Phase 9): a short per-profile list kept in this browser only
 * (it is a convenience, not workout data, so it is not synced). Newest first, no duplicates.
 */

export const MAX_RECENT_EXERCISES = 8;
const KEY_PREFIX = 'gymtrack-recent-exercises:';

/** Pure: moves `exerciseId` to the front, drops duplicates and anything beyond the limit. */
export function pushRecentExercise(list: readonly string[], exerciseId: string, max = MAX_RECENT_EXERCISES): string[] {
  return [exerciseId, ...list.filter((id) => id !== exerciseId)].slice(0, max);
}

export function parseRecentExercises(raw: string | null, isKnown: (id: string) => boolean): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((id): id is string => typeof id === 'string' && isKnown(id)))].slice(0, MAX_RECENT_EXERCISES);
  } catch {
    return [];
  }
}

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; list: string[] }>();

function read(profileId: string, isKnown: (id: string) => boolean): string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY_PREFIX + profileId);
  } catch {
    raw = null;
  }
  const cached = cache.get(profileId);
  if (cached && cached.raw === raw) return cached.list; // stable reference for useSyncExternalStore
  const list = parseRecentExercises(raw, isKnown);
  cache.set(profileId, { raw, list });
  return list;
}

export function recordRecentExercise(profileId: string, exerciseId: string, isKnown: (id: string) => boolean): void {
  const next = pushRecentExercise(read(profileId, isKnown), exerciseId);
  try {
    window.localStorage.setItem(KEY_PREFIX + profileId, JSON.stringify(next));
  } catch {
    // Storage blocked (private mode): the list simply isn't remembered.
  }
  listeners.forEach((listener) => listener());
}

/** For a deleted account: nothing of it stays on this phone. */
export function forgetRecentExercises(profileId: string): void {
  try {
    window.localStorage.removeItem(KEY_PREFIX + profileId);
  } catch {
    // Storage blocked: there is nothing to remove.
  }
  listeners.forEach((listener) => listener());
}

/** The profile's recently viewed exercise ids (re-renders when one is recorded). */
export function useRecentExercises(profileId: string, isKnown: (id: string) => boolean): string[] {
  const subscribe = useCallback((listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);
  return useSyncExternalStore(subscribe, () => read(profileId, isKnown), () => []);
}
