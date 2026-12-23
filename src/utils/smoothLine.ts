export interface Point {
  x: number;
  y: number;
}

/** The slope of the curve at every point: flat at a peak, a dip or a flat stretch, so it never overshoots. */
function slopes(points: readonly Point[]): number[] {
  const parts = points.slice(1).map((to, i) => {
    const width = to.x - points[i].x || 1e-6;
    return { width, slope: (to.y - points[i].y) / width };
  });
  return points.map((_, i) => {
    const before = parts[i - 1];
    const after = parts[i];
    if (!before || !after) return (before ?? after)?.slope ?? 0;
    if (before.slope * after.slope <= 0) return 0;
    const middle = (before.slope * after.width + after.slope * before.width) / (before.width + after.width);
    return Math.sign(middle) * Math.min(Math.abs(middle), 3 * Math.abs(before.slope), 3 * Math.abs(after.slope));
  });
}

/**
 * An SVG path through every point that never leaves the range between two neighbours (monotone cubic),
 * so it can't show a number that isn't there. `x` goes up.
 */
export function smoothLine(points: readonly Point[]): string {
  const first = points[0];
  if (!first) return '';
  const lean = slopes(points);
  return points.slice(1).reduce((path, to, i) => {
    const from = points[i];
    const third = (to.x - from.x) / 3;
    return `${path}C${from.x + third},${from.y + lean[i] * third} ${to.x - third},${to.y - lean[i + 1] * third} ${to.x},${to.y}`;
  }, `M${first.x},${first.y}`);
}

/** How high the curve of `smoothLine` is at `x`. Outside the points it keeps the height of the nearest one. */
export function heightOnLine(points: readonly Point[], x: number): number {
  const after = points.findIndex((point) => point.x >= x);
  if (after <= 0) return points[after === 0 ? 0 : points.length - 1].y;
  const [a, b] = [points[after - 1], points[after]];
  const width = b.x - a.x;
  if (width === 0) return b.y;
  const lean = slopes(points);
  const t = (x - a.x) / width;
  const u = 1 - t;
  const [c, d] = [a.y + (lean[after - 1] * width) / 3, b.y - (lean[after] * width) / 3];
  return u * u * u * a.y + 3 * u * u * t * c + 3 * u * t * t * d + t * t * t * b.y;
}
