import { useEffect, useMemo, useState } from 'react';
import { ScaleWindow } from '../art/ScaleWindow';
import { useWeightUnitPreference } from '../../hooks/useWeightUnitPreference';
import { BarChart3, CalendarDays, Plus } from 'lucide-react';
import { useCloudSlice } from '../../hooks/useCloudStore';
import { cloudStore } from '../../store/cloudStore';
import { useBodyWeight } from '../../hooks/useBodyWeight';
import { errorMessage } from '../../services/cloud/cloudErrors';
import { validateBodyWeight } from '../../services/cloud/bodyWeightService';
import type { DateKey, Profile, WeightUnit } from '../../types/gym';
import {
  compareWeightPeriods,
  customWindow,
  formatAverage,
  formatWeightComparison,
  pointsInWindow,
  rollingWindow,
  type ComparisonPeriodLabel,
} from '../../utils/bodyWeightAnalytics';
import { convertWeight, formatNumber, parseNumberInput } from '../../utils/workoutUtils';
import { Modal } from '../Modal';
import { BodyWeightChart } from './BodyWeightChart';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { useProblem } from '../../hooks/useProblem';
import { useSave } from '../../hooks/useSave';
import { refuse } from '../../utils/refuse';
import { ChartFilter } from '../ui/ChartFilter';
import { DragSegmented } from '../ui/DragSegmented';
import { FieldError } from '../ui/FieldError';
import { NumberInput } from '../ui/NumberInput';
import { SaveButton } from '../ui/SaveButton';

interface BodyWeightSectionProps {
  profile: Profile;
  todayKey: DateKey;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  /** Phase 7: previous records live on their own pages instead of an inline list. */
  onOpenWeightData: () => void;
  /** Optional: on the Consistency page the button lives in the Consistency Track card instead. */
  onOpenMonthlyStatistics?: () => void;
}

type RangeMode = 'week' | 'month' | 'year' | 'custom';

const PERIOD_LABEL: Record<RangeMode, ComparisonPeriodLabel> = { week: 'week', month: 'month', year: 'period', custom: 'period' };

export function BodyWeightSection({ profile, todayKey, onToast, onOpenWeightData, onOpenMonthlyStatistics }: BodyWeightSectionProps) {
  const { entries, byDate, save } = useBodyWeight(profile.id);
  const [unit, setUnit] = useWeightUnitPreference();
  // Phase 10: the graph opens on the last month.
  const [mode, setMode] = useState<RangeMode>('month');
  const [customStart, setCustomStart] = useState(todayKey);
  const [customEnd, setCustomEnd] = useState(todayKey);
  const [appliedCustom, setAppliedCustom] = useState<{ start: DateKey; end: DateKey } | null>(null);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [logging, setLogging] = useState(false);
  // The needle turns once the dialog is gone, so it is seen.
  const latest = entries[entries.length - 1]?.weightKg ?? null;
  const [shownWeight, setShownWeight] = useState(latest);
  if (!logging && shownWeight !== latest) setShownWeight(latest);

  const window = useMemo(() => {
    if (mode === 'week') return rollingWindow(todayKey, 7);
    if (mode === 'month') return rollingWindow(todayKey, 30);
    if (mode === 'year') return rollingWindow(todayKey, 365);
    if (!appliedCustom) return null;
    const next = customWindow(appliedCustom.start, appliedCustom.end, todayKey);
    return typeof next === 'string' ? null : next;
  }, [mode, todayKey, appliedCustom]);

  // A year is compared with the year before, and a custom range can start anywhere: both need every weight.
  const needsAll = mode === 'year' || mode === 'custom';
  const hasAll = useCloudSlice((snapshot) => snapshot.loaded.has('body_weight_entries:all'));
  const incomplete = needsAll && !hasAll;
  useEffect(() => {
    if (incomplete) void cloudStore.ensure(['body_weight_entries:all']);
  }, [incomplete]);

  const points = useMemo(() => entries.map((entry) => ({ date: entry.date, weightKg: entry.weightKg })), [entries]);
  const comparison = window && !incomplete ? compareWeightPeriods(points, window) : null;
  const visible = window ? pointsInWindow(points, window.start, window.end) : [];
  const summary = comparison
    ? formatWeightComparison(comparison, unit, PERIOD_LABEL[mode])
    : window && incomplete
      ? 'Loading older weights…'
      : rangeError ?? 'Choose a start and end date, then tap Apply.';

  const applyCustom = () => {
    const next = customWindow(customStart, customEnd, todayKey);
    if (typeof next === 'string') {
      setRangeError(refuse(next));
      return;
    }
    setRangeError(null);
    setAppliedCustom({ start: customStart, end: customEnd });
    setMode('custom');
  };

  const resetRange = () => {
    setMode('month');
    setAppliedCustom(null);
    setCustomStart(todayKey);
    setCustomEnd(todayKey);
    setRangeError(null);
  };

  return (
    <section className="detail-card weight-card thing thing--scale" aria-labelledby="weight-heading">
      <div className="card-head">
        <h2 id="weight-heading" className="detail-card__title">
          Body Weight
        </h2>
        <ChartFilter
          label="Weight graph range"
          options={[
            { id: 'week', label: 'Week', testId: 'weight-range-week' },
            { id: 'month', label: 'Month', testId: 'weight-range-month' },
            { id: 'year', label: 'Year', testId: 'weight-range-year' },
            { id: 'custom', label: 'Custom', testId: 'weight-range-custom' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </div>

      <ScaleWindow weightKg={shownWeight} unit={unit} />

      {mode === 'custom' && (
        <div className="weight-card__custom">
          <label className="field">
            <span className="field__label" data-required>Start</span>
            <input className="field__input" type="date" max={todayKey} value={customStart} onChange={(event) => setCustomStart(event.target.value)} />
          </label>
          <label className="field">
            <span className="field__label" data-required>End</span>
            <input className="field__input" type="date" max={todayKey} value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} />
          </label>
          <div className="weight-card__custom-actions">
            <button type="button" className="button button--primary button--compact" onClick={applyCustom}>
              Apply
            </button>
            <button type="button" className="button button--ghost button--compact" onClick={resetRange}>
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Without any weight the dial already says so. */}
      {latest !== null && (
        <p className="weight-card__summary" data-testid="weight-summary">
          {summary}
        </p>
      )}
      {comparison && comparison.tone !== 'insufficient' && (
        <p className="weight-card__averages">
          Current average <AnimatedNumber value={formatAverage(comparison.currentAverageKg, unit)} /> · Previous average{' '}
          <AnimatedNumber value={formatAverage(comparison.previousAverageKg, unit)} />
        </p>
      )}
      {window && latest !== null && (
        // A new key per range replays the chart transition (Phase 10).
        <div className="chart-transition" key={`${mode}:${window.start}:${window.end}`} data-testid="weight-chart-transition">
          <BodyWeightChart points={visible} unit={unit} start={window.start} end={window.end} />
        </div>
      )}

      <div className="weight-card__views" data-testid="weight-view-buttons">
        <button type="button" className="button button--ghost" onClick={onOpenWeightData} data-testid="open-weight-data">
          <CalendarDays size={16} aria-hidden="true" /> History
        </button>
        {onOpenMonthlyStatistics && (
          <button type="button" className="button button--ghost" onClick={onOpenMonthlyStatistics} data-testid="open-monthly-statistics">
            <BarChart3 size={16} aria-hidden="true" /> Monthly statistics
          </button>
        )}
        <button type="button" className="button button--primary" onClick={() => setLogging(true)} aria-label="Log Today’s Weight" data-testid="weight-log-open">
          <Plus size={16} aria-hidden="true" /> Log
        </button>
      </div>

      <WeightLogModal
        isOpen={logging}
        todayKey={todayKey}
        unit={unit}
        onUnit={setUnit}
        existing={byDate}
        onClose={() => setLogging(false)}
        onSave={save}
        onSaved={() => {
          onToast('Body weight saved');
          setLogging(false);
        }}
      />
    </section>
  );
}

/** Log / edit one day's body weight. Reused by the Weight Data calendar (with a start date and Delete). */
export function WeightLogModal({
  isOpen,
  todayKey,
  initialDate,
  unit,
  onUnit,
  existing,
  onClose,
  onSave,
  onSaved,
  onDelete,
}: {
  isOpen: boolean;
  todayKey: DateKey;
  /** Date shown when the dialog opens (defaults to today). */
  initialDate?: DateKey;
  /** When provided and the date has an entry, a Delete action with a confirmation step is shown. */
  onDelete?: (date: DateKey) => Promise<void>;
  unit: WeightUnit;
  onUnit: (unit: WeightUnit) => void;
  existing: Map<DateKey, { weightKg: number }>;
  onClose: () => void;
  onSave: (date: DateKey, weight: number, unit: WeightUnit) => Promise<void>;
  /** Once saved: closes the dialog. */
  onSaved: () => void;
}) {
  const [date, setDate] = useState(todayKey);
  const [text, setText] = useState('');
  const problem = useProblem<'date' | 'weight' | 'form'>();
  const { state: saveState, busy, run } = useSave();
  const [deleting, setDeleting] = useState(false);
  const saving = busy || deleting;
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const openKey = isOpen ? 'open' : 'closed';
  const [seen, setSeen] = useState(openKey);
  if (openKey !== seen) {
    setSeen(openKey);
    if (isOpen) {
      const startDate = initialDate ?? todayKey;
      const current = existing.get(startDate);
      setDate(startDate);
      setConfirmingDelete(false);
      setText(current ? formatNumber(convertWeight(current.weightKg, 'KG', unit)) : '');
      problem.clear();
    }
  }

  const changeDate = (next: DateKey) => {
    setDate(next);
    const found = existing.get(next);
    setText(found ? formatNumber(convertWeight(found.weightKg, 'KG', unit)) : '');
    problem.clear();
  };

  const changeUnit = (next: WeightUnit) => {
    if (next === unit) return;
    const parsed = parseNumberInput(text);
    onUnit(next);
    if (parsed !== null) setText(formatNumber(convertWeight(parsed, unit, next)));
  };

  const submit = async () => {
    const parsed = parseNumberInput(text);
    if (saving) return;
    const wrongWeight = validateBodyWeight(todayKey, parsed, unit);
    if (wrongWeight || parsed === null) return problem.show('weight', wrongWeight ?? 'Enter a weight.');
    const wrongDate = validateBodyWeight(date, parsed, unit);
    if (wrongDate) return problem.show('date', wrongDate);
    problem.clear();
    try {
      await run(() => onSave(date, parsed, unit), onSaved);
    } catch (saveError) {
      problem.show('form', errorMessage(saveError, 'Could not save body weight.'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={existing.has(date) ? 'Edit body weight' : 'Log body weight'} placement="top">
      <form
        className="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label className="field">
          <span className="field__label" data-required>Date</span>
          <input className="field__input" type="date" max={todayKey} value={date} onChange={(event) => changeDate(event.target.value)} {...problem.input('date')} />
          <FieldError problem={problem} at="date" />
        </label>
        <label className="field">
          <span className="field__label" data-required>Weight</span>
          <NumberInput
            decimals
            value={text}
            onChange={(next) => {
              setText(next);
              problem.clear();
            }}
            {...problem.input('weight')}
            data-testid="weight-input"
          />
          <FieldError problem={problem} at="weight" />
        </label>
        <DragSegmented
          label="Weight unit"
          options={[
            { id: 'KG', label: 'kg' },
            { id: 'LB', label: 'lb' },
          ]}
          value={unit}
          onChange={changeUnit}
        />
        {existing.has(date) && <p className="photo-picker__hint">A weight is already saved for this date. Saving updates that entry only.</p>}
        <FieldError problem={problem} at="form" />
        {confirmingDelete ? (
          <div className="weight-delete-confirm" role="alert" data-testid="weight-delete-confirm">
            <p>Delete the weight saved for this date? This can’t be undone.</p>
            <div className="modal__actions">
              <button type="button" className="button button--ghost" onClick={() => setConfirmingDelete(false)} disabled={saving}>
                Keep it
              </button>
              <button
                type="button"
                className="button button--danger"
                disabled={saving}
                data-testid="weight-delete-confirm-button"
                onClick={async () => {
                  if (!onDelete) return;
                  setDeleting(true);
                  try {
                    await onDelete(date);
                  } catch (deleteError) {
                    problem.show('form', errorMessage(deleteError, 'Could not delete the body weight.'));
                  } finally {
                    setDeleting(false);
                    setConfirmingDelete(false);
                  }
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ) : (
          <div className="modal__actions">
            {onDelete && existing.has(date) && (
              <button type="button" className="button button--ghost button--danger-text" onClick={() => setConfirmingDelete(true)} disabled={saving} data-testid="weight-delete">
                Delete
              </button>
            )}
            <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <SaveButton state={saveState} testId="weight-save" />
          </div>
        )}
      </form>
    </Modal>
  );
}
