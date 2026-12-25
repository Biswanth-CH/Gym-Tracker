import type { useChartSlide } from '../../hooks/useChartSlide';

interface ChartTouchProps {
  label: string;
  /** What each point says aloud, from left to right. */
  says: readonly string[];
  picked: number;
  handlers: ReturnType<typeof useChartSlide<HTMLDivElement>>['handlers'];
  testId: string;
}

/** Lies over a chart and takes the finger and the arrow keys. */
export function ChartTouch({ label, says, picked, handlers, testId }: ChartTouchProps) {
  return (
    <div
      className="chart-touch"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={says.length}
      aria-valuenow={picked + 1}
      aria-valuetext={says[picked]}
      {...handlers}
      data-testid={testId}
    />
  );
}
