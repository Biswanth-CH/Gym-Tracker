import { useEffect, useId, useState } from 'react';
import { CheckCircle2, ChevronDown, Copy, Image as ImageIcon, Moon, Search } from 'lucide-react';
import { EXERCISES_BY_ID } from '../../constants/exerciseLibrary';
import { MUSCLE_GROUPS, MUSCLE_GROUPS_BY_ID } from '../../constants/muscleGroups';
import { WEEKLY_SCHEDULE } from '../../constants/workoutSchedule';
import { useProblem } from '../../hooks/useProblem';
import { useSave } from '../../hooks/useSave';
import { useSettled } from '../../hooks/useSettled';
import { errorMessage } from '../../services/cloud/cloudErrors';
import type { CustomDayPlan, DayId, MuscleGroupId } from '../../types/gym';
import { imageUrlOf, type DayBackgroundDraft, type SplitBackgroundDrafts } from '../../utils/splitBackgrounds';
import { CardBackgroundEditor } from '../cardBackground/CardBackgroundEditor';
import { DayCard } from '../DayCard';
import {
  SPLIT_NAME_MAX_LENGTH,
  cloneSchedule,
  copyDayWorkout,
  customDayToWorkoutDay,
  isDayConfigured,
  normalizeSchedule,
  findScheduleProblem,
} from '../../utils/workoutPlan';
import {
  exerciseIdsOfRegion,
  selectedExerciseIds,
  selectedRegionIds,
  setAllExercisesSelected,
  setAllRegionsSelected,
  setExerciseSelected,
  setMuscleGroupSelected,
  setRegionSelected,
  summarizeMuscleGroupSelection,
} from '../../utils/workoutSelection';
import { Modal } from '../Modal';
import { EmptyState } from '../EmptyState';
import { FieldError } from '../ui/FieldError';
import { SaveButton } from '../ui/SaveButton';

interface SplitEditorProps {
  isOpen: boolean;
  /** create: a new shared split; edit: rename / change an existing one. */
  mode: 'create' | 'edit';
  splitName: string;
  days: readonly CustomDayPlan[];
  /** Case-insensitive duplicate check against the account's other splits. */
  isNameTaken: (splitName: string) => boolean;
  /** Shown in edit mode: how many profiles use this shared split. */
  sharedProfileCount?: number;
  /** Phase 8: the split's weekly card backgrounds (gallery references; empty for a new split). */
  backgrounds?: SplitBackgroundDrafts;
  /** Profile using the editor: gallery uploads belong to it (Phase 8b). */
  actingProfileId: string;
  onClose: () => void;
  /** Saves the split, then its background drafts (gallery references only, nothing re-uploaded). */
  onSave: (splitName: string, days: CustomDayPlan[], backgrounds: SplitBackgroundDrafts) => Promise<void>;
  /** page: a full page with a back button (no pop-up); dialog: the old pop-up. */
  presentation?: 'dialog' | 'page';
}

const NO_BACKGROUNDS: SplitBackgroundDrafts = {};

const CATEGORY_TAG = { MACHINE: 'Machine', ALTERNATIVE: 'Alt' } as const;

/**
 * Seven collapsible days (all collapsed at first; one open at a time, drafts kept while
 * switching) × three levels: Muscle Group → Target Region → Exercise Variation. Groups and
 * regions are accordions too, so the full exercise library is never rendered at once. All selection rules live in utils/workoutSelection.ts.
 */
export function SplitEditor({ isOpen, mode, splitName, days, isNameTaken, sharedProfileCount = 0, backgrounds = NO_BACKGROUNDS, actingProfileId, onClose, onSave, presentation = 'dialog' }: SplitEditorProps) {
  const nameId = useId();
  const [name, setName] = useState(splitName);
  const [draft, setDraft] = useState<CustomDayPlan[]>(() => cloneSchedule(days));
  const problem = useProblem<'name' | 'form' | DayId>();
  const { state: saveState, busy: saving, run } = useSave();
  const [expandedKeys, setExpandedKeys] = useState<ReadonlySet<string>>(new Set());
  const [searchByGroupKey, setSearchByGroupKey] = useState<Record<string, string>>({});
  const settledSearch = useSettled(searchByGroupKey);
  /** "Copy Workouts" panel: which day is being filled, and from where. */
  const [copyDestinationDayId, setCopyDestinationDayId] = useState<DayId | null>(null);
  const [copySourceDayId, setCopySourceDayId] = useState<DayId | null>(null);
  const [copyNotice, setCopyNotice] = useState<{ dayId: DayId; message: string; tone: 'success' | 'error' } | null>(null);
  /** Phase 8 weekly card backgrounds: drafts until the split is saved. */
  const [backgroundDrafts, setBackgroundDrafts] = useState<SplitBackgroundDrafts>(backgrounds);
  const [backgroundEditDayId, setBackgroundEditDayId] = useState<DayId | null>(null);
  /** The one expanded day (all collapsed by default). Drafts of other days are kept. */
  const [expandedDayId, setExpandedDayId] = useState<DayId | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(splitName);
    setDraft(cloneSchedule(days));
    problem.clear();
    setExpandedKeys(new Set());
    setSearchByGroupKey({});
    setCopyDestinationDayId(null);
    setCopySourceDayId(null);
    setCopyNotice(null);
    setBackgroundDrafts(backgrounds);
    setBackgroundEditDayId(null);
    setExpandedDayId(null);
  }, [isOpen, splitName, days, backgrounds]);

  /** Uses a gallery image (by reference) for the day, with its settings. */
  const applyBackground = (dayId: DayId, image: { storagePath: string; imageUrl: string | null }, settings: DayBackgroundDraft['settings']) => {
    setBackgroundDrafts((drafts) => ({ ...drafts, [dayId]: { image: { kind: 'stored', storagePath: image.storagePath, imageUrl: image.imageUrl }, settings } }));
    setBackgroundEditDayId(null);
    setCopyNotice({ dayId, tone: 'success', message: `${dayName(dayId)}’s background is ready. Save the split to keep it.` });
  };

  const removeBackground = (dayId: DayId) => {
    setBackgroundDrafts((drafts) => {
      const next = { ...drafts };
      delete next[dayId];
      return next;
    });
    setBackgroundEditDayId(null);
    setCopyNotice({ dayId, tone: 'success', message: `${dayName(dayId)}’s background will be removed when you save the split.` });
  };

  const dayName = (dayId: DayId) => WEEKLY_SCHEDULE.find((meta) => meta.id === dayId)?.dayName ?? dayId;
  const describeDay = (day: CustomDayPlan) =>
    day.isRest || day.muscleGroupIds.length === 0
      ? `${day.workoutName.trim() || 'Rest'} (rest)`
      : `${day.workoutName.trim() || 'Workout'} (${day.muscleGroupIds.map((id) => MUSCLE_GROUPS_BY_ID[id].name).join(', ')})`;

  const openCopyPanel = (destinationDayId: DayId) => {
    setCopyDestinationDayId(destinationDayId);
    setCopySourceDayId(WEEKLY_SCHEDULE.find((meta) => meta.id !== destinationDayId)?.id ?? null);
    setCopyNotice(null);
  };

  /** Replaces the destination day with an exact copy of the source day (modes, empty selections, name, rest). */
  const confirmCopy = () => {
    if (!copyDestinationDayId || !copySourceDayId) return;
    const destinationDayId = copyDestinationDayId;
    const sourceDayId = copySourceDayId;
    try {
      setDraft((current) => copyDayWorkout(current, sourceDayId, destinationDayId));
      setExpandedKeys((current) => new Set([...current].filter((key) => !key.startsWith(`${destinationDayId}:`))));
      setCopyNotice({ dayId: destinationDayId, tone: 'success', message: `Copied ${dayName(sourceDayId)}’s workout to ${dayName(destinationDayId)}.` });
      problem.clear();
    } catch (copyError) {
      setCopyNotice({ dayId: destinationDayId, tone: 'error', message: errorMessage(copyError, 'Could not copy that day.') });
    }
    setCopyDestinationDayId(null);
  };

  const updateDay = (dayId: DayId, change: (day: CustomDayPlan) => CustomDayPlan) => {
    setDraft((current) => current.map((day) => (day.dayId === dayId ? change(day) : day)));
    problem.clear();
  };

  const toggleExpanded = (key: string) =>
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const save = async () => {
    const cleaned = normalizeSchedule(draft);
    if (saving) return;
    const wrong = findScheduleProblem(name, cleaned) ?? (isNameTaken(name) ? { at: 'name' as const, message: 'You already have a split with this name.' } : null);
    if (wrong) {
      // The day with the problem opens, so what is missing can be filled in right there.
      if (wrong.at !== 'name' && wrong.at !== 'form') setExpandedDayId(wrong.at);
      return problem.show(wrong.at, wrong.message);
    }
    problem.clear();
    try {
      await run(() => onSave(name.trim(), cleaned, backgroundDrafts), onClose);
    } catch (saveError) {
      problem.show('form', errorMessage(saveError, 'Could not save the split.'));
    }
  };

  const renderGroup = (day: CustomDayPlan, muscleGroupId: MuscleGroupId) => {
    const group = MUSCLE_GROUPS_BY_ID[muscleGroupId];
    const groupKey = `${day.dayId}:${muscleGroupId}`;
    const isGroupOpen = expandedKeys.has(groupKey);
    const summary = summarizeMuscleGroupSelection(day, muscleGroupId);
    const regionIds = selectedRegionIds(day, muscleGroupId);
    const search = (searchByGroupKey[groupKey] ? settledSearch[groupKey] ?? '' : '').trim().toLowerCase();
    const regionWord = muscleGroupId === 'triceps' ? 'heads' : 'regions';

    return (
      <div key={muscleGroupId} className={`split-group${isGroupOpen ? ' is-open' : ''}`} data-testid={`split-group-${day.dayId}-${muscleGroupId}`}>
        <button
          type="button"
          className="split-group__header"
          aria-expanded={isGroupOpen}
          onClick={() => toggleExpanded(groupKey)}
          data-testid={`split-group-toggle-${day.dayId}-${muscleGroupId}`}
        >
          <span className="split-group__name">{group.name}</span>
          <span className="split-group__count" data-testid={`split-group-count-${day.dayId}-${muscleGroupId}`}>
            {summary.selectedRegionCount}/{summary.totalRegionCount} {regionWord} · {summary.selectedExerciseCount}/{summary.totalExerciseCount} exercises
          </span>
          <ChevronDown size={16} className="split-group__chevron" aria-hidden="true" />
        </button>

        {isGroupOpen && (
          <div className="split-group__body">
            <div className="split-bulk" role="group" aria-label={`${group.name} ${regionWord}`}>
              <button type="button" className="chip-button" onClick={() => updateDay(day.dayId, (current) => setAllRegionsSelected(current, muscleGroupId, true))} data-testid={`select-all-regions-${day.dayId}-${muscleGroupId}`}>
                Select All {regionWord}
              </button>
              <button type="button" className="chip-button" onClick={() => updateDay(day.dayId, (current) => setAllRegionsSelected(current, muscleGroupId, false))} data-testid={`deselect-all-regions-${day.dayId}-${muscleGroupId}`}>
                Deselect All {regionWord}
              </button>
            </div>
            <label className="split-search">
              <Search size={16} aria-hidden="true" />
              <span className="visually-hidden">Search {group.name} exercises</span>
              <input
                type="search"
                placeholder={`Search ${group.name.toLowerCase()} exercises`}
                value={searchByGroupKey[groupKey] ?? ''}
                onChange={(event) => setSearchByGroupKey((current) => ({ ...current, [groupKey]: event.target.value }))}
                data-testid={`split-search-${day.dayId}-${muscleGroupId}`}
              />
            </label>

            <ul className="split-regions">
              {group.regions.map((region) => {
                const regionKey = `${groupKey}:${region.id}`;
                const isRegionChecked = regionIds.includes(region.id);
                const allExerciseIds = exerciseIdsOfRegion(region.id);
                const chosenExerciseIds = selectedExerciseIds(day, muscleGroupId, region.id);
                const visibleExerciseIds = search
                  ? allExerciseIds.filter((exerciseId) => EXERCISES_BY_ID.get(exerciseId)?.name.toLowerCase().includes(search))
                  : allExerciseIds;
                if (search && visibleExerciseIds.length === 0) return null;
                const isRegionOpen = search ? true : expandedKeys.has(regionKey);
                return (
                  <li key={region.id} className="split-region" data-testid={`split-region-${day.dayId}-${region.id}`}>
                    <div className="split-region__row">
                      <label className="check-row">
                        <input
                          type="checkbox"
                          checked={isRegionChecked}
                          onChange={(event) => updateDay(day.dayId, (current) => setRegionSelected(current, muscleGroupId, region.id, event.target.checked))}
                          data-testid={`region-check-${day.dayId}-${region.id}`}
                        />
                        <span className="check-row__label">{region.name}</span>
                      </label>
                      <button
                        type="button"
                        className="split-region__toggle"
                        aria-expanded={isRegionOpen}
                        aria-label={`${region.name} exercises`}
                        onClick={() => toggleExpanded(regionKey)}
                        data-testid={`region-toggle-${day.dayId}-${region.id}`}
                      >
                        <span className="split-region__count" data-testid={`region-count-${day.dayId}-${region.id}`}>
                          {chosenExerciseIds.length}/{allExerciseIds.length}
                        </span>
                        <ChevronDown size={16} className="split-group__chevron" aria-hidden="true" />
                      </button>
                    </div>

                    {isRegionOpen && (
                      <div className="split-region__body">
                        <div className="split-bulk" role="group" aria-label={`${region.name} exercises`}>
                          <button type="button" className="chip-button" onClick={() => updateDay(day.dayId, (current) => setAllExercisesSelected(current, muscleGroupId, region.id, true))} data-testid={`select-all-exercises-${day.dayId}-${region.id}`}>
                            Select All Exercises
                          </button>
                          <button type="button" className="chip-button" onClick={() => updateDay(day.dayId, (current) => setAllExercisesSelected(current, muscleGroupId, region.id, false))} data-testid={`deselect-all-exercises-${day.dayId}-${region.id}`}>
                            Deselect All Exercises
                          </button>
                        </div>
                        {allExerciseIds.length === 0 ? (
                          <EmptyState size="line" icon={<Search size={16} />} title="No exercises here" />
                        ) : (
                          <ul className="split-exercises">
                            {visibleExerciseIds.map((exerciseId) => {
                              const exercise = EXERCISES_BY_ID.get(exerciseId);
                              if (!exercise) return null;
                              return (
                                <li key={exerciseId}>
                                  <label className="check-row check-row--exercise">
                                    <input
                                      type="checkbox"
                                      checked={chosenExerciseIds.includes(exerciseId)}
                                      onChange={(event) =>
                                        updateDay(day.dayId, (current) => setExerciseSelected(current, muscleGroupId, region.id, exerciseId, event.target.checked))
                                      }
                                      data-testid={`exercise-check-${day.dayId}-${exerciseId}`}
                                    />
                                    <span className="check-row__label">{exercise.name}</span>
                                    <span className="check-row__tag">{CATEGORY_TAG[exercise.category]}</span>
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'create' ? 'Create split' : 'Edit split'}
      description={
        mode === 'edit' && sharedProfileCount > 1
          ? `Shared split: saving updates it for all ${sharedProfileCount} profiles using it. Duplicate it to make a separate version.`
          : 'Shared with every profile of your account. Everything starts selected.'
      }
      placement={presentation === 'page' ? 'page' : 'top'}
      backLabel="Plan"
    >
      <div className="form split-editor">
        <div className="field">
          <label className="field__label" htmlFor={nameId} data-required>
            Split name
          </label>
          <input
            id={nameId}
            className="field__input"
            value={name}
            maxLength={SPLIT_NAME_MAX_LENGTH}
            placeholder="e.g. Upper / Lower"
            onChange={(event) => {
              setName(event.target.value);
              problem.clear();
            }}
            data-autofocus
            {...problem.input('name')}
            data-testid="split-name"
          />
          <FieldError problem={problem} at="name" />
        </div>
        {WEEKLY_SCHEDULE.map((meta) => {
          const day = draft.find((candidate) => candidate.dayId === meta.id);
          if (!day) return null;
          const nameFieldId = `${nameId}-${meta.id}`;
          const isExpanded = expandedDayId === meta.id;
          return (
            <section key={meta.id} className={`split-day${isExpanded ? ' is-expanded' : ''}`} data-testid={`split-day-${meta.id}`}>
              <button
                type="button"
                className="split-day__header"
                aria-expanded={isExpanded}
                aria-controls={`${nameId}-${meta.id}-body`}
                onClick={() => {
                  setExpandedDayId(isExpanded ? null : meta.id);
                  setBackgroundEditDayId(null);
                  setCopyDestinationDayId(null);
                }}
                data-testid={`split-day-toggle-${meta.id}`}
              >
                <span className="split-day__title">{meta.dayName}</span>
                <span className="split-day__summary">{describeDay(day)}</span>
                <ChevronDown size={20} className="split-group__chevron" aria-hidden="true" />
              </button>
              <FieldError problem={problem} at={meta.id} />
              {isExpanded && (
              <div className="split-day__body" id={`${nameId}-${meta.id}-body`} data-testid={`split-day-body-${meta.id}`}>
              <div className="split-day__tools" role="group" aria-label={`${meta.dayName} options`}>
                <button
                  type="button"
                  className={`split-tool${day.isRest ? ' is-on' : ''}`}
                  aria-pressed={day.isRest}
                  onClick={() =>
                    updateDay(day.dayId, (current) =>
                      current.isRest ? { ...current, isRest: false } : { ...current, isRest: true, muscleGroupIds: [], muscleGroupSelections: undefined },
                    )
                  }
                  data-testid={`split-rest-${meta.id}`}
                >
                  <Moon size={20} aria-hidden="true" />
                  <span>Rest day</span>
                </button>
                <button
                  type="button"
                  className={`split-tool${copyDestinationDayId === meta.id ? ' is-on' : ''}`}
                  aria-expanded={copyDestinationDayId === meta.id}
                  onClick={() => {
                    setBackgroundEditDayId(null);
                    if (copyDestinationDayId === meta.id) setCopyDestinationDayId(null);
                    else openCopyPanel(meta.id);
                  }}
                  data-testid={`copy-day-${meta.id}`}
                >
                  <Copy size={20} aria-hidden="true" />
                  <span>Copy day</span>
                </button>
                <button
                  type="button"
                  className={`split-tool${backgroundEditDayId === meta.id ? ' is-on' : ''}${backgroundDrafts[meta.id] ? ' has-value' : ''}`}
                  aria-expanded={backgroundEditDayId === meta.id}
                  onClick={() => {
                    setBackgroundEditDayId(backgroundEditDayId === meta.id ? null : meta.id);
                    setCopyDestinationDayId(null);
                  }}
                  data-testid={`edit-background-${meta.id}`}
                >
                  <ImageIcon size={20} aria-hidden="true" />
                  <span>{backgroundDrafts[meta.id] ? 'Edit background' : 'Background'}</span>
                </button>
              </div>
              {backgroundEditDayId === meta.id && (
                <div className="split-day__background-editor" data-testid={`split-background-editor-${meta.id}`}>
                  <CardBackgroundEditor
                    actingProfileId={actingProfileId}
                    background={(() => {
                      const draft = backgroundDrafts[meta.id];
                      return draft ? { storagePath: draft.image.storagePath, imageUrl: imageUrlOf(draft), settings: draft.settings } : null;
                    })()}
                    saveLabel="Apply"
                    renderPreview={(preview) => {
                      const previewDay = customDayToWorkoutDay(day);
                      return previewDay ? <DayCard day={previewDay} isToday={false} onSelect={() => undefined} background={preview} isPreview /> : null;
                    }}
                    onSave={async (image, settings) => applyBackground(meta.id, image, settings)}
                    onRemove={async () => removeBackground(meta.id)}
                    onCancel={() => setBackgroundEditDayId(null)}
                    onImageDeleted={(storagePath) =>
                      setBackgroundDrafts((drafts) =>
                        Object.fromEntries(Object.entries(drafts).filter(([, draft]) => draft?.image.storagePath !== storagePath)),
                      )
                    }
                  />
                </div>
              )}
              {copyDestinationDayId === meta.id && copySourceDayId && (
                <div className="copy-day-panel" role="group" aria-label={`Copy a workout into ${meta.dayName}`} data-testid={`copy-day-panel-${meta.id}`}>
                  <div className="field">
                    <span className="field__label">Copy from</span>
                    <div className="copy-day-panel__days" role="radiogroup" aria-label="Copy from" data-testid={`copy-day-source-${meta.id}`}>
                      {draft
                        .filter((candidate) => candidate.dayId !== meta.id)
                        .map((candidate) => {
                          const picked = candidate.dayId === copySourceDayId;
                          return (
                            <button
                              key={candidate.dayId}
                              type="button"
                              role="radio"
                              aria-checked={picked}
                              className={`copy-day-chip${picked ? ' is-selected' : ''}`}
                              onClick={() => setCopySourceDayId(candidate.dayId)}
                              data-testid={`copy-day-source-${meta.id}-${candidate.dayId}`}
                            >
                              <span className="copy-day-chip__day">{dayName(candidate.dayId).slice(0, 3)}</span>
                              <span className="copy-day-chip__what">{candidate.isRest || candidate.muscleGroupIds.length === 0 ? 'Rest' : candidate.workoutName.trim() || 'Workout'}</span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                  <p className="copy-day-panel__summary" data-testid={`copy-day-summary-${meta.id}`}>
                    <strong>{dayName(copySourceDayId)}</strong> → <strong>{meta.dayName}</strong>: every muscle group, region and exercise choice is copied
                    exactly.
                  </p>
                  {isDayConfigured(day) && (
                    <p className="copy-day-panel__warning" role="alert">
                      This replaces {meta.dayName}’s current workout: {describeDay(day)}.
                    </p>
                  )}
                  <div className="split-bulk">
                    <button type="button" className="chip-button" onClick={() => setCopyDestinationDayId(null)}>
                      Cancel
                    </button>
                    <button type="button" className="button button--primary button--compact" onClick={confirmCopy} data-testid={`copy-day-confirm-${meta.id}`}>
                      {isDayConfigured(day) ? `Replace ${meta.dayName}` : `Copy to ${meta.dayName}`}
                    </button>
                  </div>
                </div>
              )}
              {copyNotice?.dayId === meta.id && (
                <p className={copyNotice.tone === 'success' ? 'inline-success' : 'field__error'} role="status" data-testid={`copy-day-notice-${meta.id}`}>
                  {copyNotice.tone === 'success' && <CheckCircle2 size={16} aria-hidden="true" />} {copyNotice.message}
                </p>
              )}
              <div className="field split-day__name">
              <label className="field__label" htmlFor={nameFieldId}>
                Workout name
              </label>
              <input
                id={nameFieldId}
                className="field__input"
                value={day.workoutName}
                maxLength={SPLIT_NAME_MAX_LENGTH}
                disabled={day.isRest}
                onChange={(event) => updateDay(day.dayId, (current) => ({ ...current, workoutName: event.target.value }))}
                data-testid={`split-workout-${meta.id}`}
              />
              </div>
              <div className="split-day__muscles" role="group" aria-label={`${meta.dayName} muscle groups`}>
                {MUSCLE_GROUPS.map((group) => {
                  const selected = day.muscleGroupIds.includes(group.id);
                  return (
                    <button
                      key={group.id}
                      type="button"
                      className={`split-chip${selected ? ' is-selected' : ''}`}
                      aria-pressed={selected}
                      disabled={day.isRest}
                      onClick={() => updateDay(day.dayId, (current) => setMuscleGroupSelected(current, group.id, !selected))}
                      data-testid={`split-chip-${meta.id}-${group.id}`}
                    >
                      {group.name}
                    </button>
                  );
                })}
              </div>
              {!day.isRest && day.muscleGroupIds.length > 0 && (
                <div className="split-groups">{MUSCLE_GROUPS.filter((group) => day.muscleGroupIds.includes(group.id)).map((group) => renderGroup(day, group.id))}</div>
              )}
              </div>
              )}
            </section>
          );
        })}
        <FieldError problem={problem} at="form" />
        <div className={`modal__actions${presentation === 'page' ? ' split-editor__actions' : ''}`}>
          <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <SaveButton type="button" state={saveState} label={mode === 'create' ? 'Create split' : 'Save split'} onClick={() => void save()} testId="split-save" />
        </div>
      </div>
    </Modal>
  );
}
