import { useCallback, useSyncExternalStore } from 'react';

/**
 * Haptic feedback (Phase 9) through the Vibration API. Supported on most Android browsers;
 * iOS Safari and desktop browsers have no vibration, so every call is a silent no-op there.
 * A per-device on/off switch lives in Profile Overview → This device (on by default).
 */

export type HapticKind = 'tap' | 'success' | 'warning' | 'complete';

export const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 8,
  success: [12, 40, 18],
  warning: [30, 50, 30],
  complete: [60, 80, 60, 80, 120],
};

const STORAGE_KEY = 'gymtrack-haptics';
const listeners = new Set<() => void>();

export function hapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function hapticsEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Not remembered in private mode.
  }
  listeners.forEach((listener) => listener());
}

/** Vibrates briefly when supported and enabled; never throws. */
export function haptic(kind: HapticKind = 'tap'): void {
  if (!hapticsSupported() || !hapticsEnabled()) return;
  try {
    navigator.vibrate(HAPTIC_PATTERNS[kind]);
  } catch {
    // Some browsers throw when vibration is blocked (e.g. no user gesture yet).
  }
}

export function useHapticsPreference(): [boolean, (enabled: boolean) => void] {
  const subscribe = useCallback((listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);
  const enabled = useSyncExternalStore(subscribe, hapticsEnabled, () => true);
  return [enabled, setHapticsEnabled];
}
