import { smoothLine } from '../../utils/smoothLine';

export interface TrendPoint {
  key: string;
  value: number;
  label: string;
  /** Read aloud, such as "Week of 14 Dec: 4 of 6 gym days". */
  says: string;
}

interface TrendLineProps {
  label: string;
  points: readonly TrendPoint[];
  /** Top of the scale, which starts at 0. */
  max: number;
  testId?: string;
}

/** Values over time as one smooth line. The last point is the current one. */
export function TrendLine({ label, points, max, testId }: TrendLineProps) {
  const coords = points.map((point, i) => ({ x: ((i + 0.5) / points.length) * 100, y: (1 - point.value / Math.max(1, max)) * 100 }));
  const line = smoothLine(coords);
  /** On a slope the number stands on the free side of the line. */
  const slope = (i: number) => {
    const { value } = points[i];
    const before = points[i - 1]?.value ?? value;
    const after = points[i + 1]?.value ?? value;
    if (before === after) return '';
    if (before <= value && value <= after) return ' is-rising';
    return before >= value && value >= after ? ' is-falling' : '';
  };
  return (
    <div>
      <ol className="trend-line trend-line__plot" aria-label={label} data-testid={testId}>
        {coords.length > 1 && (
          <li role="presentation" aria-hidden="true">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <path className="trend-line__area" d={`${line}L${coords[coords.length - 1].x},100L${coords[0].x},100Z`} />
              <path className="trend-line__line" d={line} />
            </svg>
          </li>
        )}
        {points.map((point, i) => (
          <li
            key={point.key}
            className={`trend-line__point${i === points.length - 1 ? ' is-current' : ''}${slope(i)}`}
            style={{ left: `${coords[i].x}%`, top: `${coords[i].y}%` }}
            aria-label={point.says}
          >
            <span className="trend-line__value" aria-hidden="true">
              {point.value}
            </span>
          </li>
        ))}
      </ol>
      <div className={`trend-line__labels${points.length > 6 ? ' is-tight' : ''}`} aria-hidden="true">
        {points.map((point) => (
          <span key={point.key}>{point.label}</span>
        ))}
      </div>
    </div>
  );
}
