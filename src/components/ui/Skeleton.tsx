import type { Route } from '../../types/gym';

/** One row of grey shapes: how high, how many side by side, how wide (1 is the full width) and the space above it. */
interface Shape {
  height: number;
  columns?: number;
  width?: number;
  gap?: number;
  round?: boolean;
}

const row = (height: number, gap = 12, columns = 1): Shape => ({ height, gap, columns });
const title = (gap = 0, width = 0.4): Shape => ({ height: 32, gap, width, round: true });
/** The title row of a tab (TabHeader). What follows starts 18 px below. */
const tab: Shape = { height: 32, gap: 6, width: 0.4, round: true };
const back: Shape = { height: 20, gap: 12, width: 0.25, round: true };
const times = (count: number, shape: Shape): Shape[] => Array.from({ length: count }, () => shape);

/** Measured on the real pages at 390 px, so little moves when the page takes over. */
const LIBRARY: readonly Shape[] = [tab, row(52, 18, 3), title(12, 0.6), ...times(4, row(116, 12, 2))];
const FORM: readonly Shape[] = [back, title(28), row(44, 40), row(88), row(76), row(76)];
const TILES: readonly Shape[] = [title(), row(52, 32), title(20), ...times(2, row(168, 16, 2))];
const SHAPES: Partial<Record<Route['name'], readonly Shape[]>> = {
  profiles: TILES,
  leaderboard: [tab, row(44, 18), row(220, 20), row(60, 16)],
  videos: [tab, row(116, 18, 2), ...times(3, row(116, 12, 2))],
  'shared-exercises': LIBRARY,
  'shared-timer': [tab, row(44, 18), row(480, 20)],
  'profile-new': FORM,
  dashboard: [tab, row(52, 18), row(44, 16), row(134, 20, 2), ...times(2, row(134, 12, 2)), row(134)],
  today: [back, title(32, 0.5), row(124, 44), row(124)],
  consistency: [tab, row(54, 18), row(256), row(368), row(420)],
  'weight-data': [back, title(28, 0.6), row(460, 48)],
  'monthly-statistics': [back, title(28, 0.6), ...times(6, row(64, 12))],
  library: LIBRARY,
  overview: [tab, row(180, 18), row(196), row(100), row(200), row(100)],
  'profile-edit': FORM,
  security: [back, title(28), row(124, 20), row(320)],
  feedback: [back, title(28), row(360, 20)],
  day: [back, title(28, 0.5), row(44, 72, 2), title(24, 0.6), ...times(2, row(116, 12, 2))],
};
const PAGE: readonly Shape[] = [back, title(28, 0.5), ...times(4, row(116, 16))];

/** While a page loads: grey shapes in the size of what is coming. Screen readers hear "Loading" once. */
export function SkeletonScreen({ page, label = 'Loading…' }: { page: Route['name']; label?: string }) {
  return (
    <div className="page skeleton-page" role="status" aria-live="polite" aria-busy="true" data-testid={`skeleton-${page}`}>
      <span className="visually-hidden">{label}</span>
      {(SHAPES[page] ?? PAGE).map((shape, index) => (
        <div key={index} className="skeleton-row" style={{ marginTop: shape.gap, width: shape.width ? `${shape.width * 100}%` : undefined }} aria-hidden="true">
          {Array.from({ length: shape.columns ?? 1 }, (_, column) => (
            <span key={column} className={`skeleton${shape.round ? ' skeleton--line' : ''}`} style={{ height: shape.height }} />
          ))}
        </div>
      ))}
    </div>
  );
}
