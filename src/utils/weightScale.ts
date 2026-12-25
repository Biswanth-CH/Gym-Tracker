const STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100];
/** More lines than this crowd the chart. */
const MAX_LINES = 7;

/**
 * The round values at the side of the weight chart, from low to high. They reach from just below the
 * lowest weight to just above the highest one, in the smallest even step that fits.
 */
export function buildWeightScale(min: number, max: number): number[] {
  for (const step of STEPS) {
    let low = Math.floor(min / step);
    let high = Math.ceil(max / step);
    // One weight, or equal ones: a line above and below.
    if (low === high) {
      low -= 1;
      high += 1;
    }
    if (high - low < MAX_LINES || step === STEPS[STEPS.length - 1]) return Array.from({ length: high - low + 1 }, (_, i) => (low + i) * step);
  }
  return [];
}
