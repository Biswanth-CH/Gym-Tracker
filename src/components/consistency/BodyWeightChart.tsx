import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MoveHorizontal, Scale } from 'lucide-react';
import type { WeightUnit } from '../../types/gym';
import type { WeightPoint } from '../../utils/bodyWeightAnalytics';
import { formatShortDate } from '../../utils/dateUtils';
import { convertWeight, formatNumber, unitLabel } from '../../utils/workoutUtils';
import { nearestIndex } from '../../utils/chartSlide';
import { heightOnLine, smoothLine } from '../../utils/smoothLine';
import { buildWeightAxisTicks } from '../../utils/weightAxis';
import { EmptyState } from '../EmptyState';

interface BodyWeightChartProps {
  points: readonly WeightPoint[];
  unit: WeightUnit;
  start: string;
  end: string;
}

/** Sideways movement needed before a touch counts as sliding, so scrolling past doesn't pick a day (px). */
const SLIDE_AFTER = 6;

/**
 * SVG line chart. Points sit at their date and missing days are never filled in. A finger can slide
 * over it: the marker follows along the line and settles on the nearest day when it is let go.
 */
export function BodyWeightChart({ points, unit, start, end }: BodyWeightChartProps) {
  const [picked, setPicked] = useState<number | null>(null);
  /** Where the finger is, in chart units. null once it is let go. */
  const [finger, setFinger] = useState<number | null>(null);
  const touch = useRef<{ id: number; x: number; sliding: boolean } | null>(null);
  if (points.length === 0) return <EmptyState size="line" icon={<Scale size={16} />} title="No weights in these days" />;

  const width = 320;
  const height = 184;
  const pad = { left: 36, right: 14, top: 16, bottom: 40 };
  const values = points.map((point) => convertWeight(point.weightKg, 'KG', unit));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const startTime = new Date(`${start}T00:00:00`).getTime();
  const endTime = new Date(`${end}T00:00:00`).getTime();
  const timeSpan = Math.max(1, endTime - startTime);

  const plotWidth = width - pad.left - pad.right;
  const xForTick = (date: string) => pad.left + ((new Date(`${date}T00:00:00`).getTime() - startTime) / timeSpan) * plotWidth;
  const ticks = buildWeightAxisTicks(start, end);
  // Every point sits at its real date, so it lines up with the date ticks below.
  const xFor = xForTick;
  const yFor = (value: number) => pad.top + (1 - (value - min) / span) * (height - pad.top - pad.bottom);
  const coords = points.map((point, index) => ({ x: xFor(point.date), y: yFor(values[index]), point, value: values[index] }));
  const line = smoothLine(coords);
  const xs = coords.map((coord) => coord.x);
  const active = picked === null ? null : coords[Math.min(picked, coords.length - 1)];
  const x = finger ?? active?.x ?? 0;
  const marker = active && { x, y: finger === null ? active.y : heightOnLine(coords, finger) };
  const says = (coord: (typeof coords)[number]) => `${formatShortDate(coord.point.date)} · ${formatNumber(coord.value)} ${unitLabel(unit)}`;

  const slideTo = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * width;
    setFinger(Math.min(xs[xs.length - 1], Math.max(xs[0], at)));
    setPicked(nearestIndex(xs, at));
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    touch.current = { id: event.pointerId, x: event.clientX, sliding: false };
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const state = touch.current;
    if (!state) {
      if (event.pointerType === 'mouse') slideTo(event);
      return;
    }
    if (state.id !== event.pointerId) return;
    if (!state.sliding && Math.abs(event.clientX - state.x) < SLIDE_AFTER) return;
    if (!state.sliding) event.currentTarget.setPointerCapture(event.pointerId);
    state.sliding = true;
    slideTo(event);
  };
  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    // A tap picks a day too.
    if (touch.current && !touch.current.sliding) slideTo(event);
    touch.current = null;
    setFinger(null);
  };
  const letGo = () => {
    touch.current = null;
    setFinger(null);
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const last = coords.length - 1;
    const from = picked ?? last;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setPicked(Math.min(last, Math.max(0, next)));
  };

  return (
    <div className="weight-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`weight-chart__plot${finger === null ? '' : ' is-sliding'}`}
        role="slider"
        tabIndex={0}
        aria-label="Body weight chart. Pick a day"
        aria-valuemin={1}
        aria-valuemax={coords.length}
        aria-valuenow={(picked ?? coords.length - 1) + 1}
        aria-valuetext={says(active ?? coords[coords.length - 1])}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={letGo}
        onPointerLeave={letGo}
        onKeyDown={onKeyDown}
        data-testid="weight-chart"
      >
        <line x1={pad.left} y1={pad.top} x2={pad.left} y2={height - pad.bottom} className="weight-chart__axis" />
        <line x1={pad.left} y1={height - pad.bottom} x2={width - pad.right} y2={height - pad.bottom} className="weight-chart__axis" />
        <text x={4} y={pad.top + 4} className="weight-chart__tick">
          {formatNumber(max)}
        </text>
        <text x={4} y={height - pad.bottom} className="weight-chart__tick">
          {formatNumber(min)}
        </text>
        {ticks.map((tick) => {
          const x = xForTick(tick.dateKey);
          // Keep edge labels inside the chart instead of clipping them.
          const anchor = x < pad.left + 14 ? 'start' : x > width - pad.right - 14 ? 'end' : 'middle';
          return (
            <g key={tick.dateKey} className="weight-chart__x-tick" data-testid="weight-axis-tick">
              <line x1={x} y1={height - pad.bottom} x2={x} y2={height - pad.bottom + 4} className="weight-chart__axis" />
              <text x={x} y={height - pad.bottom + 15} textAnchor={anchor} className="weight-chart__tick">
                {tick.label}
              </text>
              {tick.sublabel && (
                <text x={x} y={height - pad.bottom + 27} textAnchor={anchor} className="weight-chart__tick weight-chart__tick--sub">
                  {tick.sublabel}
                </text>
              )}
            </g>
          );
        })}
        {coords.length > 1 && <path d={line} className="weight-chart__line" />}
        {coords.map((coord) => (
          <circle key={coord.point.date} cx={coord.x} cy={coord.y} r={4} className="weight-chart__dot weight-chart__dot--enter" />
        ))}
        {marker && (
          <>
            <g className="weight-chart__marker" style={{ transform: `translateX(${marker.x}px)` }}>
              <line x1={0} x2={0} y1={pad.top} y2={height - pad.bottom} className="weight-chart__guide" />
            </g>
            <circle r={6} className="weight-chart__marker-dot" style={{ transform: `translate(${marker.x}px, ${marker.y}px)` }} data-testid="weight-chart-marker" />
          </>
        )}
      </svg>
      <div className="weight-chart__caption">
        {active ? (
          <p className="weight-chart__tooltip" role="status">
            {says(active)}
          </p>
        ) : (
          coords.length > 1 && (
            <p className="gesture-hint" data-testid="weight-chart-hint">
              <MoveHorizontal size={16} aria-hidden="true" /> Slide to pick a day
            </p>
          )
        )}
      </div>
    </div>
  );
}
