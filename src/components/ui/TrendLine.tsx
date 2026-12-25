import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useChartSlide } from '../../hooks/useChartSlide';
import { placeOne, placeValues } from '../../utils/chartValues';
import { heightOnLine, smoothLine } from '../../utils/smoothLine';
import { ChartTouch } from './ChartTouch';

export interface TrendPoint {
  key: string;
  /** Its place in the chart, in % from the left and from the top. */
  x: number;
  y: number;
  /** The number at the point. */
  text: string;
  /** Read aloud, such as "14 Dec · 72 kg". */
  says: string;
}

export interface TrendTick {
  key: string;
  x: number;
  label: string;
  sublabel?: string;
}

/** A round value at the side with its line. */
export interface TrendScaleLine {
  key: string;
  y: number;
  label: string;
}

interface TrendLineProps {
  label: string;
  points: readonly TrendPoint[];
  ticks: readonly TrendTick[];
  scale: readonly TrendScaleLine[];
  /** The point someone picked by sliding, tapping or with the arrow keys. null: the marker is on the newest one. */
  picked: number | null;
  onPick: (index: number) => void;
  testId: string;
}

/** With this many points the dots get smaller. */
const DENSE = 16;
/** The chart before it is measured, on the narrowest phone. The height is also in the style sheet. */
const NARROW = { width: 222, height: 176 };

/** Values over time as one smooth line. A finger can slide over it, the marker follows and settles on the nearest point. */
export function TrendLine({ label, points, ticks, scale, picked: chosen, onPick, testId }: TrendLineProps) {
  const picked = chosen ?? points.length - 1;
  const line = smoothLine(points);
  const { finger, handlers } = useChartSlide<HTMLDivElement>({ xs: points.map((point) => point.x), width: 100, picked, onPick });
  const marker = { x: finger ?? points[picked].x, y: finger === null ? points[picked].y : heightOnLine(points, finger) };

  const plot = useRef<HTMLOListElement>(null);
  const [size, setSize] = useState(NARROW);
  useLayoutEffect(() => {
    const element = plot.current;
    if (!element) return;
    const measure = () => setSize((before) => (before.width === element.clientWidth || element.clientWidth === 0 ? before : { width: element.clientWidth, height: element.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const texts = useMemo(() => points.map((point) => point.text), [points]);
  const placed = useMemo(() => placeValues(points, texts, size), [points, texts, size]);
  const shown = placed.length === 0 && chosen !== null ? [placeOne(points, texts, size, chosen)] : placed;
  const values = new Map(shown.map((label) => [label.index, `is-${label.row} is-${label.side}`]));
  return (
    <div className="trend-line">
      <ol ref={plot} className={`trend-line__plot${points.length > DENSE ? ' is-dense' : ''}`} aria-label={label}>
        {scale.map((step) => (
          <li key={`scale-${step.key}`} role="presentation" aria-hidden="true" className="trend-line__scale" style={{ top: `${step.y}%` }} data-testid="trend-scale">
            <span>{step.label}</span>
          </li>
        ))}
        {points.length > 1 && (
          <li role="presentation" aria-hidden="true">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <path className="trend-line__area" d={`${line}L${points[points.length - 1].x},100L${points[0].x},100Z`} />
              <path className="trend-line__line" d={line} />
            </svg>
          </li>
        )}
        {points.map((point, i) => (
          <li key={point.key} className={`trend-line__point${i === picked ? ' is-picked' : ''}`} style={{ left: `${point.x}%`, top: `${point.y}%` }} aria-label={point.says}>
            {values.has(i) && (
              <span className={`trend-line__value ${values.get(i)}`} aria-hidden="true">
                {point.text}
              </span>
            )}
          </li>
        ))}
        <li role="presentation" aria-hidden="true" className={`trend-line__marker${finger === null ? '' : ' is-sliding'}`} style={{ left: `${marker.x}%` }}>
          <span style={{ top: `${marker.y}%` }} data-testid="trend-marker" />
        </li>
      </ol>
      <div className="trend-line__ticks" aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick.key} style={{ left: `${tick.x}%` }} data-testid="trend-tick">
            {tick.label}
            {tick.sublabel && <small>{tick.sublabel}</small>}
          </span>
        ))}
      </div>
      <ChartTouch label={`${label}. Pick a day`} says={points.map((point) => point.says)} picked={picked} handlers={handlers} testId={testId} />
    </div>
  );
}
