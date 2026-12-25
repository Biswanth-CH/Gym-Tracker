import { useEffect, useId, useState } from 'react';
import { CardArt } from '../art/CardArt';
import { CalendarDays, Pencil, Plus, Trash2, Trophy } from 'lucide-react';
import { errorMessage } from '../../services/cloud/cloudErrors';
import { findRecordProblem, type RecordField } from '../../services/cloud/trackingServices';
import type { LibraryExercise, PersonalRecord, PersonalRecordInput, WeightUnit } from '../../types/gym';
import { formatShortDate, toDateKey } from '../../utils/dateUtils';
import { convertWeight, formatNumber, parseNumberInput, unitLabel, weightFieldLabel } from '../../utils/workoutUtils';
import { ConfirmDialog } from '../ConfirmDialog';
import { Modal } from '../Modal';
import { useProblem } from '../../hooks/useProblem';
import { useSave } from '../../hooks/useSave';
import { EmptyState } from '../EmptyState';
import { DragSegmented } from '../ui/DragSegmented';
import { FieldError } from '../ui/FieldError';
import { NumberInput } from '../ui/NumberInput';
import { SaveButton } from '../ui/SaveButton';

interface PersonalRecordPanelProps {
  exercise: LibraryExercise;
  record: PersonalRecord | null;
  onSave: (input: PersonalRecordInput) => Promise<void>;
  onDelete: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  /** Hide the large summary card and keep only the editor modal. */
  hideSummary?: boolean;
  /** Increment to open the editor from an external button. */
  openRequest?: number;
}

const otherUnit = (unit: WeightUnit): WeightUnit => (unit === 'KG' ? 'LB' : 'KG');

/** Manual PR per profile + exercise variation, independent of the daily Set Tracker. */
export function PersonalRecordPanel({ exercise, record, onSave, onDelete, onToast, hideSummary = false, openRequest = 0 }: PersonalRecordPanelProps) {
  const [editing, setEditing] = useState(false);
  const [seenRequest, setSeenRequest] = useState(openRequest);
  if (openRequest !== seenRequest) {
    setSeenRequest(openRequest);
    if (openRequest > 0) setEditing(true);
  }
  const weightLabel = weightFieldLabel(exercise);
  const amountWord = exercise.measure === 'SECONDS' ? 'seconds' : 'reps';

  const modal = (
      <PersonalRecordModal
        isOpen={editing}
        exercise={exercise}
        record={record}
        onClose={() => setEditing(false)}
        onSave={onSave}
        onSaved={() => {
          setEditing(false);
          onToast(record ? 'Personal record updated' : 'Personal record saved');
        }}
        onDelete={async () => {
          await onDelete();
          setEditing(false);
          onToast('Personal record deleted', 'info');
        }}
      />
    );

  if (hideSummary) return modal;

  return (
    <section className="detail-card pr-panel thing thing--record" aria-labelledby="pr-heading" data-testid="pr-panel">
      <CardArt kind="medal" />
      <div className="pr-panel__header">
        <h2 id="pr-heading" className="detail-card__title pr-card__title">
          Personal Record
        </h2>
      </div>

      {record ? (
        <div className="pr-panel__body" data-testid="pr-value">
          <p className="pr-panel__main">
            {weightLabel && record.weight !== null ? (
              <>
                <strong>
                  {exercise.loadType === 'ASSISTED' ? 'Assist ' : exercise.loadType === 'BODYWEIGHT' ? 'BW + ' : ''}
                  {formatNumber(record.weight)} {unitLabel(record.unit)}
                </strong>
                <span className="pr-panel__times"> × </span>
              </>
            ) : null}
            <strong>
              {record.reps} {amountWord}
            </strong>
          </p>
          {weightLabel && record.weight !== null && (
            <p className="pr-panel__conversion">
              ≈ {formatNumber(convertWeight(record.weight, record.unit, otherUnit(record.unit)))} {unitLabel(otherUnit(record.unit))}
            </p>
          )}
          <dl className="pr-panel__meta">
            {record.sets !== null && (
              <div>
                <dt>Sets</dt>
                <dd>{record.sets}</dd>
              </div>
            )}
            <div>
              <dt>Achieved</dt>
              <dd>
                <CalendarDays size={16} aria-hidden="true" /> {formatShortDate(record.recordDate)}
              </dd>
            </div>
          </dl>
          {record.notes && <p className="pr-panel__notes">{record.notes}</p>}
        </div>
      ) : (
        <EmptyState
          size="line"
          title="No PR yet"
          action={
            <button type="button" className="button button--primary button--compact" onClick={() => setEditing(true)} data-testid="pr-add">
              <Plus size={16} aria-hidden="true" /> Add
            </button>
          }
        />
      )}

      {record && (
        <button type="button" className="button button--ghost button--compact card-bottom-action" onClick={() => setEditing(true)} data-testid="pr-edit">
          <Pencil size={16} aria-hidden="true" /> Edit
        </button>
      )}

      {modal}
    </section>
  );
}

interface PersonalRecordModalProps {
  isOpen: boolean;
  exercise: LibraryExercise;
  record: PersonalRecord | null;
  onClose: () => void;
  onSave: (input: PersonalRecordInput) => Promise<void>;
  /** Once saved: closes the dialog. */
  onSaved: () => void;
  onDelete: () => Promise<void>;
}

function PersonalRecordModal({ isOpen, exercise, record, onClose, onSave, onSaved, onDelete }: PersonalRecordModalProps) {
  const ids = { weight: useId(), reps: useId(), date: useId(), sets: useId(), notes: useId() };
  const weightLabel = weightFieldLabel(exercise);
  const today = toDateKey(new Date());
  const [unit, setUnit] = useState<WeightUnit>('KG');
  const [weightText, setWeightText] = useState('');
  const [weightSource, setWeightSource] = useState<{ value: number; unit: WeightUnit } | null>(null);
  const [repsText, setRepsText] = useState('');
  const [date, setDate] = useState(today);
  const [setsText, setSetsText] = useState('');
  const [notes, setNotes] = useState('');
  const problem = useProblem<RecordField | 'form'>();
  const { state: saveState, busy: saving, run } = useSave();
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setUnit(record?.unit ?? 'KG');
    setWeightText(record?.weight != null ? formatNumber(record.weight) : '');
    setWeightSource(record?.weight != null ? { value: record.weight, unit: record.unit } : null);
    setRepsText(record ? String(record.reps) : '');
    setDate(record?.recordDate ?? toDateKey(new Date()));
    setSetsText(record?.sets != null ? String(record.sets) : '');
    setNotes(record?.notes ?? '');
    problem.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, record]);

  const changeUnit = (next: WeightUnit) => {
    if (next === unit) return;
    setUnit(next);
    if (weightSource) setWeightText(formatNumber(convertWeight(weightSource.value, weightSource.unit, next)));
  };

  const submit = async () => {
    if (saving) return;
    const weight = weightLabel ? (weightSource ? convertWeight(weightSource.value, weightSource.unit, unit) : null) : null;
    const reps = parseNumberInput(repsText);
    const sets = setsText.trim() === '' ? null : parseNumberInput(setsText);
    const input: PersonalRecordInput = {
      recordDate: date,
      weight,
      unit,
      reps: reps ?? NaN,
      sets: sets === null ? null : sets,
      notes: notes.trim() ? notes.trim() : null,
    };
    const wrong = findRecordProblem(input, exercise.measure, exercise.loadType === 'WEIGHTED' || exercise.loadType === 'ASSISTED');
    if (wrong) return problem.show(wrong.at, wrong.message);
    problem.clear();
    try {
      await run(() => onSave(input), onSaved);
    } catch (saveError) {
      problem.show('form', errorMessage(saveError, 'Could not save the personal record.'));
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen && !confirmDelete}
        onClose={onClose}
        placement="top"
        title={record ? 'Edit personal record' : 'Add your new PR'}
        description={exercise.name}
        icon={<Trophy size={24} aria-hidden="true" />}
      >
        <form
          className="form pr-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          noValidate
        >
          {weightLabel && (
            <div className="pr-form__row">
              <div className="field">
                <label htmlFor={ids.weight} className="field__label" data-required={exercise.loadType === 'WEIGHTED' || exercise.loadType === 'ASSISTED' || undefined}>
                  {weightLabel === 'Assist' ? 'Assistance' : weightLabel === 'Added' ? 'Added weight' : 'Weight'}
                </label>
                <NumberInput
                  id={ids.weight}
                  decimals
                  data-autofocus
                  value={weightText}
                  {...problem.input('weight')}
                  onChange={(text) => {
                    setWeightText(text);
                    problem.clear();
                    const parsed = parseNumberInput(text);
                    setWeightSource(parsed === null ? null : { value: parsed, unit });
                  }}
                  data-testid="pr-weight"
                />
                <FieldError problem={problem} at="weight" />
              </div>
              <div className="field">
                <span className="field__label">Unit</span>
                <DragSegmented
                  label="PR weight unit"
                  options={[
                    { id: 'KG', label: unitLabel('KG') },
                    { id: 'LB', label: unitLabel('LB') },
                  ]}
                  value={unit}
                  onChange={changeUnit}
                />
              </div>
            </div>
          )}
          <div className="pr-form__row">
            <div className="field">
              <label htmlFor={ids.reps} className="field__label" data-required>
                {exercise.measure === 'SECONDS' ? 'Seconds' : 'Repetitions'}
              </label>
              <NumberInput
                id={ids.reps}
                value={repsText}
                {...problem.input('reps')}
                onChange={(text) => {
                  setRepsText(text);
                  problem.clear();
                }}
                data-testid="pr-reps"
              />
              <FieldError problem={problem} at="reps" />
            </div>
            <div className="field">
              <label htmlFor={ids.sets} className="field__label">
                Sets <span className="field__optional">optional</span>
              </label>
              <NumberInput
                id={ids.sets}
                value={setsText}
                {...problem.input('sets')}
                onChange={(text) => {
                  setSetsText(text);
                  problem.clear();
                }}
                data-testid="pr-sets"
              />
              <FieldError problem={problem} at="sets" />
            </div>
          </div>
          <div className="field">
            <label htmlFor={ids.date} className="field__label" data-required>
              Date achieved
            </label>
            <input id={ids.date} className="field__input" type="date" max={today} value={date} onChange={(event) => event.target.value && setDate(event.target.value)} {...problem.input('date')} data-testid="pr-date" />
            <FieldError problem={problem} at="date" />
          </div>
          <div className="field">
            <label htmlFor={ids.notes} className="field__label">
              Notes <span className="field__optional">optional</span>
            </label>
            <textarea id={ids.notes} className="field__input field__textarea" rows={3} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} {...problem.input('notes')} data-testid="pr-notes" />
            <FieldError problem={problem} at="notes" />
          </div>
          <FieldError problem={problem} at="form" />
          <div className="modal__actions">
            <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <SaveButton state={saveState} label="Save PR" testId="pr-save" />
          </div>
          {record && (
            <button type="button" className="button button--ghost button--compact button--danger-text pr-form__delete" onClick={() => setConfirmDelete(true)} disabled={saving} data-testid="pr-delete">
              <Trash2 size={16} aria-hidden="true" /> Delete PR
            </button>
          )}
        </form>
      </Modal>
      <ConfirmDialog
        isOpen={confirmDelete}
        title="Delete this personal record?"
        description={`Your PR for ${exercise.name} will be removed on all your devices.`}
        confirmLabel="Delete PR"
        destructive
        icon={<Trash2 size={24} aria-hidden="true" />}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          try {
            await onDelete();
          } catch (deleteError) {
            problem.show('form', errorMessage(deleteError, 'Could not delete the personal record.'));
          } finally {
            setConfirmDelete(false);
          }
        }}
      />
    </>
  );
}
