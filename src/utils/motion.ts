import type { MotionPreference } from '../types/gym';

/**
 * Animation intensity (Phase 9). A profile chooses System / Full / Reduced / Off; the device's
 * `prefers-reduced-motion` setting always wins over "Full" (it is an accessibility need), and
 * "System" simply follows it. The resolved level is written to `<html data-motion="…">`, where
 * CSS shortens or removes animations; components read it with `currentMotionLevel()`.
 */

export type MotionLevel = 'full' | 'reduced' | 'off';

export const MOTION_PREFERENCES: ReadonlyArray<{ value: MotionPreference; label: string; hint: string }> = [
  { value: 'system', label: 'System', hint: 'Follow this device’s motion setting' },
  { value: 'full', label: 'Full', hint: 'All animations' },
  { value: 'reduced', label: 'Reduced', hint: 'Short, subtle animations' },
  { value: 'off', label: 'Off', hint: 'No animations' },
];

export function isMotionPreference(value: unknown): value is MotionPreference {
  return value === 'system' || value === 'full' || value === 'reduced' || value === 'off';
}

/** Combines the profile's choice with the device's reduced-motion setting. */
export function resolveMotionLevel(preference: MotionPreference, systemPrefersReduced: boolean): MotionLevel {
  if (preference === 'off') return 'off';
  if (preference === 'reduced') return 'reduced';
  return systemPrefersReduced ? 'reduced' : 'full';
}

export function systemPrefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

let currentPreference: MotionPreference = 'system';

function apply(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.motion = resolveMotionLevel(currentPreference, systemPrefersReducedMotion());
}

/** Sets the active profile's preference (null on the Profiles page → follow the device). */
export function setMotionPreference(preference: MotionPreference | null): void {
  currentPreference = preference ?? 'system';
  apply();
}

/** The level in effect right now (for JS-driven animation such as the rest timer ring). */
export function currentMotionLevel(): MotionLevel {
  return resolveMotionLevel(currentPreference, systemPrefersReducedMotion());
}

if (typeof window !== 'undefined') {
  try {
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', apply);
  } catch {
    // Old browsers: the CSS media query still applies.
  }
  apply();
}
