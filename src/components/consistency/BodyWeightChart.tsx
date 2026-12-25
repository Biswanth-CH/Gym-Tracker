import { useMemo, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import type { WeightUnit } from '../../types/gym';
import type { WeightPoint } from '../../utils/bodyWeightAnalytics';
import { formatShortDate } from '../../utils/dateUtils';
import { buildWeightAxisTicks } from '../../utils/weightAxis';
import { buildWeightScale } from '../../utils/weightScale';
import { convertWeight, formatNumber, unitLabel } from '../../utils/workoutUtils';
import { EmptyState } from '../EmptyState';
import { TrendLine } from '../ui/TrendLine';

interface BodyWeightChartProps {
  points: readonly WeightPoint[];
  unit: WeightUnit;
  start: string;
  end: string;
}

/** Room at the sides, and above and below the line for the numbers, in % of the chart. */
const SIDE = 5;
const TOP = 6;
const BOTTOM = 88;

const timeOf = (date: string) => new Date(`${date}T00:00:00`).getTime();

/** Body weight as one smooth line. Points sit at their date and missing days are never filled in. */
export function BodyWeightChart({ points, unit, start, end }: BodyWeightChartProps) {
  /** The day picked with a finger. null: the newest one. */
  const [picked, setPicked] = useState<number | null>(null);
  // Kept while a finger slides, so the numbers are placed only once.
  const chart = useMemo(() => {
    if (points.length === 0) return null;
    const values = points.map((point) => convertWeight(point.weightKg, 'KG', unit));
    const scale = buildWeightScale(Math.min(...values), Math.max(...values));
    const low = scale[0];
    const span = scale[scale.length - 1] - low;
    const from = timeOf(start);
    const days = Math.max(1, timeOf(end) - from);
    const xFor = (date: string) => SIDE + ((timeOf(date) - from) / days) * (100 - 2 * SIDE);
    const yFor = (value: number) => BOTTOM - ((value - low) / span) * (BOTTOM - TOP);
    return {
      shown: points.map((point, i) => ({
        key: point.date,
        x: xFor(point.date),
        y: yFor(values[i]),
        text: formatNumber(values[i]),
        says: `${formatShortDate(point.date)} · ${formatNumber(values[i])} ${unitLabel(unit)}`,
      })),
      scale: scale.map((value) => ({ key: String(value), y: yFor(value), label: formatNumber(value) })),
      ticks: buildWeightAxisTicks(start, end).map((tick) => ({ key: tick.dateKey, x: xFor(tick.dateKey), label: tick.label, sublabel: tick.sublabel })),
    };
  }, [points, unit, start, end]);
  if (!chart) return <EmptyState size="line" title="No weights in these days" />;

  const { shown, scale, ticks } = chart;
  const at = picked === null ? null : Math.min(picked, shown.length - 1);

  return (
    <div className="weight-chart">
      <TrendLine
        label="Body weight"
        testId="weight-chart"
        points={shown}
        scale={scale}
        ticks={ticks}
        picked={at}
        onPick={setPicked}
      />
      <div className="weight-chart__caption">
        {at !== null ? (
          <p className="weight-chart__tooltip" role="status">
            {shown[at].says}
          </p>
        ) : (
          shown.length > 1 && (
            <p className="gesture-hint" data-testid="weight-chart-hint">
              <MoveHorizontal size={16} aria-hidden="true" /> Slide to pick a day
            </p>
          )
        )}
      </div>
    </div>
  );
}
