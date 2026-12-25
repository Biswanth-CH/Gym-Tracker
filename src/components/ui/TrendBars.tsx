import { useChartSlide } from '../../hooks/useChartSlide';
import { ChartTouch } from './ChartTouch';

export interface TrendBar {
  key: string;
  value: number;
  /** What was possible. Drawn as a faint bar behind the value. */
  of: number;
  /** Still to come: only its place and label. */
  isAhead: boolean;
  label: string;
  /** Read aloud, such as "Week 2 (Dec 7 to Dec 13): 4 of 6 gym days". */
  says: string;
}

interface TrendBarsProps {
  label: string;
  bars: readonly TrendBar[];
  /** The bar that is shown in detail. Slide, tap or use the arrow keys to pick another one. */
  picked: number;
  onPick: (index: number) => void;
  testId?: string;
}

/** Values over time as bars. A finger can slide over them, and the picked bar lights up. */
export function TrendBars({ label, bars, picked, onPick, testId }: TrendBarsProps) {
  const top = Math.max(1, ...bars.map((bar) => Math.max(bar.value, bar.of)));
  const { handlers } = useChartSlide<HTMLDivElement>({ xs: bars.map((_, i) => ((i + 0.5) / bars.length) * 100), width: 100, picked, onPick });
  const percent = (value: number) => `${(value / top) * 100}%`;
  return (
    <div className="trend-bars">
      <ol className="trend-bars__plot" aria-label={label} data-testid={testId}>
        {bars.map((bar, i) => (
          <li key={bar.key} className={`trend-bars__item${i === picked ? ' is-picked' : ''}${bar.isAhead ? ' is-ahead' : ''}`} aria-label={bar.says}>
            <span className="trend-bars__column" aria-hidden="true">
              <span className="trend-bars__possible" style={{ height: percent(bar.of) }} />
              <span className={`trend-bars__bar${bar.value === 0 ? ' is-empty' : ''}`} style={{ height: percent(bar.value) }}>
                {!bar.isAhead && <span className="trend-bars__value">{bar.value}</span>}
              </span>
            </span>
            <span className="trend-bars__label" aria-hidden="true">
              {bar.label}
            </span>
          </li>
        ))}
      </ol>
      <ChartTouch label={`${label}. Pick one`} says={bars.map((bar) => bar.says)} picked={picked} handlers={handlers} testId="trend-slide" />
    </div>
  );
}
