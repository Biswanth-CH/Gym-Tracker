/** The point closest to a place on a chart. `xs` goes up. */
export function nearestIndex(xs: readonly number[], at: number): number {
  let best = 0;
  for (let index = 1; index < xs.length; index += 1) if (Math.abs(xs[index] - at) <= Math.abs(xs[best] - at)) best = index;
  return best;
}
