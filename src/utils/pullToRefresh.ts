/** Pull-to-refresh tuning (all in CSS px). */
export const PULL_TRIGGER = 72;
export const PULL_MAX = 120;

/**
 * Finger travel → indicator travel. Follows the finger closely at first, then resists more and more,
 * never passing PULL_MAX. Negative travel (pushing up) gives 0.
 */
export function pullDistance(fingerTravel: number): number {
  if (fingerTravel <= 0) return 0;
  const eased = PULL_MAX * (1 - Math.exp(-fingerTravel / (PULL_MAX * 1.1)));
  return Math.min(PULL_MAX, Math.round(eased * 10) / 10);
}

/** 0 → 1 progress towards a refresh, for the arrow's turn and opacity. */
export function pullProgress(distance: number): number {
  return Math.max(0, Math.min(1, distance / PULL_TRIGGER));
}
