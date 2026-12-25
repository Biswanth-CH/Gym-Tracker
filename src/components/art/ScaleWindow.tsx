import { AnimatedNumber } from '../ui/AnimatedNumber';
import type { WeightUnit } from '../../types/gym';
import { convertWeight, formatNumber, unitLabel } from '../../utils/workoutUtils';

/** What the dial shows from its left to its right end. */
const SPAN: Record<WeightUnit, number> = { KG: 10, LB: 20 };
const HALF_TURN = 60;
const TICKS = Array.from({ length: 11 }, (_, index) => index);

/** The round window of a bathroom scale: ticks, a needle and the latest weight. A new weight turns the needle once. */
export function ScaleWindow({ weightKg, unit }: { weightKg: number | null; unit: WeightUnit }) {
  const weight = weightKg === null ? null : Math.round(convertWeight(weightKg, 'KG', unit) * 10) / 10;
  const span = SPAN[unit];
  const from = weight === null ? 0 : Math.floor(weight / span) * span;
  const turn = weight === null ? -HALF_TURN : ((weight - from) / span) * HALF_TURN * 2 - HALF_TURN;
  const at = (index: number) => (index / 10) * HALF_TURN * 2 - HALF_TURN;

  return (
    <div className="scale-window" role="img" aria-label={weight === null ? 'No weight yet' : `Latest weight ${formatNumber(weight)} ${unitLabel(unit)}`} data-testid="scale-window">
      <svg viewBox="0 0 200 92" aria-hidden="true" focusable="false">
        {TICKS.map((index) => (
          <path key={index} className={`scale-window__tick${index % 5 === 0 ? ' is-major' : ''}`} d={index % 5 === 0 ? 'M100 10v12' : 'M100 10v7'} transform={`rotate(${at(index)} 100 100)`} />
        ))}
        {weight !== null &&
          [0, 10].map((index) => (
            <text key={index} className="scale-window__mark" x={100 + Math.sin((at(index) * Math.PI) / 180) * 66} y={104 - Math.cos((at(index) * Math.PI) / 180) * 66} textAnchor="middle">
              {from + (span * index) / 10}
            </text>
          ))}
        <g className="scale-window__needle" style={{ transform: `rotate(${turn}deg)` }}>
          <path d="M100 14v26" />
        </g>
      </svg>
      <p className="scale-window__value" aria-hidden="true">
        {weight === null ? (
          <span className="scale-window__empty">No weight yet</span>
        ) : (
          <>
            <AnimatedNumber value={formatNumber(weight)} /> <small>{unitLabel(unit)}</small>
          </>
        )}
      </p>
    </div>
  );
}
