export interface OverviewFact {
  label: string;
  /** Without a value the column shows "Add". */
  value: string | null | false;
  /** Small text below the value. */
  note?: string | false;
  /** The BMI category, for its colour. */
  tone?: string;
  onAdd?: () => void;
  testId: string;
}

/** Short figures side by side in equal columns: a label, its value, a small note. */
export function OverviewFacts({ items }: { items: OverviewFact[] }) {
  return (
    <dl className="overview-facts" data-testid="overview-facts">
      {items.map(({ label, value, note, tone, onAdd, testId }) => (
        <div key={label} className="overview-facts__item" data-testid={testId}>
          <dt className="overview-facts__label">{label}</dt>
          <dd className="overview-facts__value">
            {value || (
              <button type="button" className="overview-facts__add" onClick={onAdd} aria-label={`Add ${label.toLowerCase()}`}>
                Add
              </button>
            )}
          </dd>
          {note && (
            <dd className="overview-facts__note" data-bmi={tone}>
              {note}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}
