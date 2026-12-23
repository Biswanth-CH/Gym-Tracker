import { useEffect, useState } from 'react';
import { CalendarPlus, Check, ChevronDown, Copy, Loader2, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { errorMessage } from '../../services/cloud/cloudErrors';
import type { ActiveWorkoutSplit, CustomDayPlan, WorkoutSplitTemplate } from '../../types/gym';
import { BUILT_IN_PPL_NAME, activeSplitName, countTrainingDays, defaultCustomSchedule } from '../../utils/workoutPlan';
import { refuse } from '../../utils/refuse';
import { EmptyState } from '../EmptyState';
import { Modal } from '../Modal';
import { SwipeRow } from '../ui/SwipeRow';

interface WorkoutSplitSelectorProps {
  activeWorkoutSplit: ActiveWorkoutSplit;
  /** The account-wide shared library (every profile of this account sees the same list). */
  splitTemplates: readonly WorkoutSplitTemplate[];
  /** Profiles currently using each split (any profile of the account). */
  profileCountBySplitId: ReadonlyMap<string, number>;
  onActivateBuiltInPpl: () => Promise<void>;
  onActivateWorkoutSplit: (template: WorkoutSplitTemplate) => Promise<void>;
  onCreateWorkoutSplit: () => void;
  onEditWorkoutSplit: (template: WorkoutSplitTemplate) => void;
  /** Saves the legacy (pre-Phase 5) custom schedule as a proper saved split. */
  onSaveLegacySplit: (splitName: string, days: CustomDayPlan[]) => void;
  /** `sourceSplitId` is set for saved splits, so their weekly backgrounds are copied too. */
  onDuplicateWorkoutSplit: (sourceName: string, sourceDays: readonly CustomDayPlan[], sourceSplitId?: string) => Promise<void>;
  onDeleteWorkoutSplit: (template: WorkoutSplitTemplate) => Promise<void>;
}

const PPL_DAYS = defaultCustomSchedule();

const SWIPE_HINT_KEY = 'gymtrack.splitSwipeHintSeen';

function readSwipeHintSeen(): boolean {
  try {
    return window.localStorage.getItem(SWIPE_HINT_KEY) === '1';
  } catch {
    return true;
  }
}

function markSwipeHintSeen(): void {
  try {
    window.localStorage.setItem(SWIPE_HINT_KEY, '1');
  } catch {
    // Private mode: the hint simply plays again next time.
  }
}

function trainingDaysLabel(days: readonly CustomDayPlan[]): string {
  const count = countTrainingDays(days);
  return `${count} training ${count === 1 ? 'day' : 'days'}`;
}

/**
 * The split dropdown. The dialog lists the built-in PPL plan and every saved split with an
 * active indicator; Edit / Duplicate / Delete are hidden behind each row and revealed by
 * swiping it left (Phase 10b). Tapping a split activates it. Delete asks for confirmation inside the same dialog.
 */
export function WorkoutSplitSelector({
  activeWorkoutSplit,
  splitTemplates,
  profileCountBySplitId,
  onActivateBuiltInPpl,
  onActivateWorkoutSplit,
  onCreateWorkoutSplit,
  onEditWorkoutSplit,
  onSaveLegacySplit,
  onDuplicateWorkoutSplit,
  onDeleteWorkoutSplit,
}: WorkoutSplitSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [splitPendingDelete, setSplitPendingDelete] = useState<WorkoutSplitTemplate | null>(null);
  /** The split row swiped open to show its actions (one at a time). */
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  /** Row that plays the one-off swipe hint the first time the list is opened on this device. */
  const [peekRowId, setPeekRowId] = useState<string | null>(null);
  const activeTemplateId = activeWorkoutSplit.kind === 'CUSTOM' ? activeWorkoutSplit.template.id : null;

  useEffect(() => {
    if (isOpen) {
      if (!readSwipeHintSeen()) {
        setPeekRowId(splitTemplates[0]?.id ?? 'ppl');
        markSwipeHintSeen();
      }
      return;
    }
    setOpenRowId(null);
    setPeekRowId(null);
    setError(null);
    setSplitPendingDelete(null);
    setBusyKey(null);
  }, [isOpen]);

  const run = async (key: string, action: () => Promise<void>, closeAfter: boolean) => {
    if (busyKey) return;
    setBusyKey(key);
    setError(null);
    try {
      await action();
      if (closeAfter) setIsOpen(false);
    } catch (actionError) {
      setError(refuse(errorMessage(actionError, 'Something went wrong. Please try again.')));
    } finally {
      setBusyKey(null);
    }
  };

  const startCreate = () => {
    setIsOpen(false);
    onCreateWorkoutSplit();
  };

  const deleteWarning = (template: WorkoutSplitTemplate, isActiveHere: boolean): string => {
    const users = profileCountBySplitId.get(template.id) ?? 0;
    const usedBy = users > 0 ? ` It is active for ${users} ${users === 1 ? 'profile' : 'profiles'}, which will switch to PPL.` : '';
    return `This deletes the split for every profile of your account.${usedBy}${isActiveHere && users === 0 ? ' This profile switches to PPL.' : ''} Other splits are not affected.`;
  };

  const confirmDelete = async (template: WorkoutSplitTemplate) => {
    await run(`delete:${template.id}`, () => onDeleteWorkoutSplit(template), false);
    setSplitPendingDelete(null);
  };

  return (
    <>
      <div className="split-selector">
        <button
          type="button"
          className="split-selector__trigger"
          onClick={() => setIsOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Workout split: ${activeSplitName(activeWorkoutSplit)}. Change split`}
          data-testid="split-selector"
        >
          <span className="split-selector__text" data-testid="split-selector-label">
            <span className="split-selector__name">{activeSplitName(activeWorkoutSplit)}</span>
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>

      <Modal
        isOpen={isOpen}
        onClose={splitPendingDelete ? () => setSplitPendingDelete(null) : () => setIsOpen(false)}
        title={splitPendingDelete ? `Delete “${splitPendingDelete.splitName}”?` : 'Workout splits'}
        description={
          splitPendingDelete
            ? splitPendingDelete.id === activeTemplateId
              ? deleteWarning(splitPendingDelete, true)
              : deleteWarning(splitPendingDelete, false)
            : undefined
        }
        placement="top"
      >
        {splitPendingDelete ? (
          <div className="modal__actions" data-testid="split-delete-confirm">
            <button type="button" className="button button--ghost" onClick={() => setSplitPendingDelete(null)} disabled={busyKey !== null} data-autofocus>
              Cancel
            </button>
            <button
              type="button"
              className="button button--danger"
              onClick={() => void confirmDelete(splitPendingDelete)}
              disabled={busyKey !== null}
              data-testid="split-delete-confirm-button"
            >
              {busyKey ? 'Deleting…' : 'Delete split'}
            </button>
          </div>
        ) : (
          <>
            <p className="gesture-hint split-list__hint">Swipe left on the split for more actions</p>
            <ul className="split-list" data-testid="split-list">
              <SwipeRow
                rowId="ppl"
                openId={openRowId}
                onOpenChange={setOpenRowId}
                peek={peekRowId === 'ppl'}
                className={`split-option${activeWorkoutSplit.kind === 'PPL' ? ' is-active' : ''}`}
                testId="split-option-ppl"
                actions={[
                  {
                    id: 'duplicate',
                    label: `Duplicate ${BUILT_IN_PPL_NAME} as a custom split`,
                    text: 'Duplicate',
                    icon: <Copy size={20} aria-hidden="true" />,
                    tone: 'accent',
                    disabled: busyKey !== null,
                    onSelect: () => void run('duplicate:ppl', () => onDuplicateWorkoutSplit(BUILT_IN_PPL_NAME, PPL_DAYS), false),
                  },
                ]}
              >
                <button
                  type="button"
                  className="split-option__main"
                  onClick={() => void run('activate:ppl', onActivateBuiltInPpl, true)}
                  aria-pressed={activeWorkoutSplit.kind === 'PPL'}
                  disabled={busyKey !== null}
                >
                  <span className="split-option__name">{BUILT_IN_PPL_NAME}</span>
                  <span className="split-option__meta">
                    <Lock size={16} aria-hidden="true" /> {trainingDaysLabel(PPL_DAYS)}
                  </span>
                </button>
                <span className="split-option__status">
                  {busyKey === 'activate:ppl' || busyKey === 'duplicate:ppl' ? <Loader2 size={16} className="spin" aria-hidden="true" /> : activeWorkoutSplit.kind === 'PPL' ? <ActiveBadge /> : null}
                </span>
              </SwipeRow>

              {activeWorkoutSplit.kind === 'LEGACY_CUSTOM' && (
                <SwipeRow
                  rowId="legacy"
                  openId={openRowId}
                  onOpenChange={setOpenRowId}
                  className="split-option is-active"
                  testId="split-option-legacy"
                  actions={[
                    {
                      id: 'save',
                      label: `Save ${activeWorkoutSplit.splitName} as a split`,
                      text: 'Save',
                      icon: <Pencil size={20} aria-hidden="true" />,
                      tone: 'accent',
                      onSelect: () => {
                        setIsOpen(false);
                        onSaveLegacySplit(activeWorkoutSplit.splitName, activeWorkoutSplit.days);
                      },
                    },
                  ]}
                >
                  <span className="split-option__main">
                    <span className="split-option__name">{activeWorkoutSplit.splitName}</span>
                    <span className="split-option__meta">Not saved as a split yet</span>
                  </span>
                  <span className="split-option__status">
                    <ActiveBadge />
                  </span>
                </SwipeRow>
              )}

              {splitTemplates.map((template) => {
                const isActive = template.id === activeTemplateId;
                const busyHere = busyKey === `activate:${template.id}` || busyKey === `duplicate:${template.id}`;
                return (
                  <SwipeRow
                    key={template.id}
                    rowId={template.id}
                    openId={openRowId}
                    onOpenChange={setOpenRowId}
                    peek={peekRowId === template.id}
                    className={`split-option${isActive ? ' is-active' : ''}`}
                    testId="split-option"
                    actions={[
                      {
                        id: 'edit',
                        label: `Edit ${template.splitName}`,
                        text: 'Edit',
                        icon: <Pencil size={20} aria-hidden="true" />,
                        disabled: busyKey !== null,
                        testId: 'split-edit',
                        onSelect: () => {
                          setIsOpen(false);
                          onEditWorkoutSplit(template);
                        },
                      },
                      {
                        id: 'duplicate',
                        label: `Duplicate ${template.splitName}`,
                        text: 'Duplicate',
                        icon: <Copy size={20} aria-hidden="true" />,
                        tone: 'accent',
                        disabled: busyKey !== null,
                        testId: 'split-duplicate',
                        onSelect: () => void run(`duplicate:${template.id}`, () => onDuplicateWorkoutSplit(template.splitName, template.days, template.id), false),
                      },
                      {
                        id: 'delete',
                        label: `Delete ${template.splitName}`,
                        text: 'Delete',
                        icon: <Trash2 size={20} aria-hidden="true" />,
                        tone: 'danger',
                        disabled: busyKey !== null,
                        testId: 'split-delete',
                        onSelect: () => setSplitPendingDelete(template),
                      },
                    ]}
                  >
                    <button
                      type="button"
                      className="split-option__main"
                      onClick={() => void run(`activate:${template.id}`, () => onActivateWorkoutSplit(template), true)}
                      aria-pressed={isActive}
                      disabled={busyKey !== null}
                    >
                      <span className="split-option__name">{template.splitName}</span>
                      <span className="split-option__meta">
                        {trainingDaysLabel(template.days)}
                        {(profileCountBySplitId.get(template.id) ?? 0) > 0 && ` · used by ${profileCountBySplitId.get(template.id)}`}
                      </span>
                    </button>
                    <span className="split-option__status">
                      {busyHere ? <Loader2 size={16} className="spin" aria-hidden="true" /> : isActive ? <ActiveBadge /> : null}
                    </span>
                  </SwipeRow>
                );
              })}
            </ul>
            {splitTemplates.length === 0 && activeWorkoutSplit.kind !== 'LEGACY_CUSTOM' && (
              <EmptyState
                size="line"
                icon={<CalendarPlus size={16} />}
                title="No splits yet"
                action={
                  <button type="button" className="button button--ghost button--compact" onClick={startCreate}>
                    <Plus size={16} aria-hidden="true" /> Add
                  </button>
                }
              />
            )}
            {error && (
              <p className="field__error" role="alert">
                {error}
              </p>
            )}
            <div className="split-list__create">
              <button
                type="button"
                className="button button--primary split-list__create-button"
                onClick={startCreate}
                data-testid="split-create"
              >
                <Plus size={16} aria-hidden="true" /> Create Split
              </button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}

function ActiveBadge() {
  return (
    <span className="split-option__active">
      <Check size={16} aria-hidden="true" /> Active
    </span>
  );
}
