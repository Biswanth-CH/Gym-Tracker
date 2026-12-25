import { Check, SlidersHorizontal } from 'lucide-react';
import { ActionMenu } from './ActionMenu';

interface ChartFilterProps<T extends string> {
  /** Read before the chosen option. */
  label: string;
  options: ReadonlyArray<{ id: T; label: string; testId?: string }>;
  value: T;
  onChange: (value: T) => void;
  testId?: string;
}

/** The options of a chart behind one button, at the top right of its card. */
export function ChartFilter<T extends string>({ label, options, value, onChange, testId }: ChartFilterProps<T>) {
  const chosen = options.find((option) => option.id === value);
  return (
    <ActionMenu
      label={`${label}: ${chosen?.label ?? ''}`}
      className="chart-filter"
      width={176}
      trigger={
        <>
          {chosen?.label}
          <SlidersHorizontal size={16} aria-hidden="true" />
        </>
      }
      actions={options.map((option) => ({
        id: option.id,
        label: option.label,
        testId: option.testId,
        checked: option.id === value,
        icon: option.id === value ? <Check size={20} aria-hidden="true" /> : <span className="action-menu__space" />,
        onSelect: () => onChange(option.id),
      }))}
      testId={testId}
    />
  );
}
