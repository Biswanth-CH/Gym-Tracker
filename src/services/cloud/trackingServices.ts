import { getSupabase } from '../../lib/supabaseClient';
import { cloudStore } from '../../store/cloudStore';
import type { AttendanceStatus, DateKey, PersonalRecordInput, SetPlan } from '../../types/gym';
import { isSunday, isValidDateKey, parseDateKey, toDateKey } from '../../utils/dateUtils';
import { MAX_REPS, MAX_SECONDS, MAX_SETS_PER_SESSION, MAX_WEIGHT } from '../../utils/workoutUtils';
import { CloudError, ensureOk } from './cloudErrors';
import { upsertRow } from './db';
import type { AttendanceRow, RecordRow, SelectionRow, TemplateRow, TrackerRow } from './rows';

/*
 * attendanceService · exerciseSelectionService · setTemplateService ·
 * dailySetTrackerService · personalRecordService
 *
 * Every write is an upsert on the table's natural unique key, so retries and
 * double-taps never create duplicates. Successful results are applied to the
 * cloud store immediately; Realtime then updates other devices.
 */

const today = () => toDateKey(new Date());

function assertPastOrToday(date: DateKey, what: string): void {
  if (!isValidDateKey(date)) throw new CloudError('That is not a valid date.', 'validation');
  if (date > today()) throw new CloudError(`${what} can’t be set for a future date.`, 'validation');
}

/* ---------------- attendanceService ---------------- */

export const attendanceService = {
  async setStatus(profileId: string, date: DateKey, status: AttendanceStatus): Promise<void> {
    assertPastOrToday(date, 'Attendance');
    if (isSunday(parseDateKey(date))) throw new CloudError('Sundays are rest days and can’t be marked.', 'validation');
    // Optimistic (Phase 10): show the mark at once; undo it if the save fails.
    const previous = cloudStore.getSnapshot().attendance.find((row) => row.profile_id === profileId && row.date === date) ?? null;
    const optimistic: AttendanceRow = previous ? { ...previous, status } : { id: `optimistic-${profileId}-${date}`, profile_id: profileId, date, status, updated_at: new Date().toISOString() };
    cloudStore.applyUpserts('attendance_records', [optimistic]);
    try {
      const row = await upsertRow<AttendanceRow>('attendance_records', { profile_id: profileId, date, status }, 'profile_id,date', 'Could not save attendance.');
      cloudStore.applyDeletes('attendance_records', (candidate) => candidate.id === optimistic.id && candidate.id !== row.id);
      cloudStore.applyUpserts('attendance_records', [row]);
    } catch (error) {
      cloudStore.applyDeletes('attendance_records', (candidate) => candidate.id === optimistic.id);
      if (previous) cloudStore.applyUpserts('attendance_records', [previous]);
      throw error;
    }
  },

  async clear(profileId: string, date: DateKey): Promise<void> {
    const previous = cloudStore.getSnapshot().attendance.filter((row) => row.profile_id === profileId && row.date === date);
    cloudStore.applyDeletes('attendance_records', (row) => row.profile_id === profileId && row.date === date);
    try {
      ensureOk(await getSupabase().from('attendance_records').delete().eq('profile_id', profileId).eq('date', date), 'Could not clear attendance.');
    } catch (error) {
      if (previous.length > 0) cloudStore.applyUpserts('attendance_records', previous);
      throw error;
    }
  },
};

/* ---------------- exerciseSelectionService ---------------- */

export const exerciseSelectionService = {
  /** Shown at once, and taken back if it can't be saved. */
  async select(profileId: string, exerciseId: string, date: DateKey): Promise<void> {
    assertPastOrToday(date, 'An exercise selection');
    const key = { profile_id: profileId, exercise_id: exerciseId, date };
    const optimisticId = `optimistic-${profileId}-${exerciseId}-${date}`;
    cloudStore.applyUpserts('daily_exercise_selections', [{ id: optimisticId, ...key }]);
    try {
      const row = await upsertRow<SelectionRow>('daily_exercise_selections', key, 'profile_id,exercise_id,date', 'Could not add this variation to today’s workout.');
      cloudStore.applyUpserts('daily_exercise_selections', [row]);
    } finally {
      cloudStore.applyDeletes('daily_exercise_selections', (row) => row.id === optimisticId);
    }
  },

  /** Removes one variation from one date only. Other dates are never touched. */
  async deselect(profileId: string, exerciseId: string, date: DateKey): Promise<void> {
    const isIt = (row: SelectionRow) => row.profile_id === profileId && row.exercise_id === exerciseId && row.date === date;
    const previous = cloudStore.getSnapshot().selections.filter(isIt);
    cloudStore.applyDeletes('daily_exercise_selections', isIt);
    try {
      ensureOk(
        await getSupabase().from('daily_exercise_selections').delete().eq('profile_id', profileId).eq('exercise_id', exerciseId).eq('date', date),
        'Could not remove this variation from today’s workout.',
      );
    } catch (error) {
      cloudStore.applyUpserts('daily_exercise_selections', previous);
      throw error;
    }
  },
};

/* ---------------- setTemplateService ---------------- */

/** The first thing wrong with a set plan. `set` is its position, null when it is about the whole plan. */
export function findSetPlanProblem(plan: SetPlan, measure: 'REPS' | 'SECONDS'): { set: number | null; field: 'weight' | 'reps'; message: string } | null {
  if (plan.sets.length === 0) return { set: null, field: 'reps', message: 'Add at least one set.' };
  if (plan.sets.length > MAX_SETS_PER_SESSION) return { set: null, field: 'reps', message: `A plan can have at most ${MAX_SETS_PER_SESSION} sets.` };
  const maxAmount = measure === 'SECONDS' ? MAX_SECONDS : MAX_REPS;
  for (const [index, set] of plan.sets.entries()) {
    if (set.weight !== null && (!Number.isFinite(set.weight) || set.weight < 0 || set.weight > MAX_WEIGHT)) {
      return { set: index, field: 'weight', message: `Set ${index + 1}: weight must be 0 to ${MAX_WEIGHT}.` };
    }
    if (!Number.isInteger(set.reps) || set.reps < 1 || set.reps > maxAmount) {
      return { set: index, field: 'reps', message: `Set ${index + 1}: ${measure === 'SECONDS' ? 'seconds' : 'reps'} must be 1 to ${maxAmount}.` };
    }
  }
  return null;
}

export function validateSetPlan(plan: SetPlan, measure: 'REPS' | 'SECONDS'): string | null {
  return findSetPlanProblem(plan, measure)?.message ?? null;
}

export const setTemplateService = {
  async save(profileId: string, exerciseId: string, plan: SetPlan, measure: 'REPS' | 'SECONDS'): Promise<void> {
    const problem = validateSetPlan(plan, measure);
    if (problem) throw new CloudError(problem, 'validation');
    const row = await upsertRow<TemplateRow>(
      'exercise_set_templates',
      { profile_id: profileId, exercise_id: exerciseId, set_configuration: plan },
      'profile_id,exercise_id',
      'Could not save the set plan.',
    );
    cloudStore.applyUpserts('exercise_set_templates', [row]);
  },
};

/* ---------------- dailySetTrackerService ---------------- */

/** The newest save per tracker. Sets are ticked quickly, and an older answer must not undo a newer tick. */
const latestTick = new Map<string, number>();

export const dailySetTrackerService = {
  /** Saves which sets are ticked for one local date, shown at once. Not a workout history record. */
  async setCompleted(profileId: string, exerciseId: string, date: DateKey, completed: number[]): Promise<void> {
    assertPastOrToday(date, 'Set progress');
    const clean = [...new Set(completed.filter((n) => Number.isInteger(n) && n >= 0 && n < MAX_SETS_PER_SESSION))].sort((a, b) => a - b);
    const key = { profile_id: profileId, exercise_id: exerciseId, date };
    const isIt = (row: TrackerRow) => row.profile_id === profileId && row.exercise_id === exerciseId && row.date === date;
    const previous = cloudStore.getSnapshot().trackers.filter(isIt);
    const tracker = `${profileId}:${exerciseId}:${date}`;
    const tick = (latestTick.get(tracker) ?? 0) + 1;
    latestTick.set(tracker, tick);
    const show = (rows: TrackerRow[]) => {
      if (latestTick.get(tracker) !== tick) return;
      cloudStore.applyDeletes('daily_set_tracker_states', isIt);
      cloudStore.applyUpserts('daily_set_tracker_states', rows);
    };
    show([{ id: previous[0]?.id ?? `optimistic-${tracker}`, ...key, completed_sets: clean }]);
    try {
      show([await upsertRow<TrackerRow>('daily_set_tracker_states', { ...key, completed_sets: clean }, 'profile_id,exercise_id,date', 'Could not save your set progress.')]);
    } catch (error) {
      show(previous);
      throw error;
    }
  },
};

/* ---------------- personalRecordService ---------------- */

export type RecordField = 'date' | 'weight' | 'reps' | 'sets' | 'notes';

/** The first thing wrong with a personal record, and at which field. */
export function findRecordProblem(input: PersonalRecordInput, measure: 'REPS' | 'SECONDS', needsWeight: boolean): { at: RecordField; message: string } | null {
  if (needsWeight && input.weight === null) return { at: 'weight', message: 'Enter the weight.' };
  if (input.weight !== null && (!Number.isFinite(input.weight) || input.weight < 0 || input.weight > MAX_WEIGHT)) return { at: 'weight', message: `Weight must be 0 to ${MAX_WEIGHT}.` };
  const maxAmount = measure === 'SECONDS' ? MAX_SECONDS : MAX_REPS;
  if (!Number.isInteger(input.reps) || input.reps < 1 || input.reps > maxAmount) {
    return { at: 'reps', message: `${measure === 'SECONDS' ? 'Seconds' : 'Reps'} must be 1 to ${maxAmount}.` };
  }
  if (input.sets !== null && (!Number.isInteger(input.sets) || input.sets < 1 || input.sets > MAX_SETS_PER_SESSION)) {
    return { at: 'sets', message: `Sets must be 1 to ${MAX_SETS_PER_SESSION}.` };
  }
  if (!isValidDateKey(input.recordDate)) return { at: 'date', message: 'Choose the date you achieved it.' };
  if (input.recordDate > today()) return { at: 'date', message: 'The date can’t be in the future.' };
  if (input.notes !== null && input.notes.length > 500) return { at: 'notes', message: 'Notes can be at most 500 characters.' };
  return null;
}

export function validatePersonalRecord(input: PersonalRecordInput, measure: 'REPS' | 'SECONDS', needsWeight: boolean): string | null {
  return findRecordProblem(input, measure, needsWeight)?.message ?? null;
}

export const personalRecordService = {
  async save(profileId: string, exerciseId: string, input: PersonalRecordInput, measure: 'REPS' | 'SECONDS', needsWeight: boolean): Promise<void> {
    const problem = validatePersonalRecord(input, measure, needsWeight);
    if (problem) throw new CloudError(problem, 'validation');
    const row = await upsertRow<RecordRow>(
      'exercise_personal_records',
      {
        profile_id: profileId,
        exercise_id: exerciseId,
        record_date: input.recordDate,
        best_session: { weight: input.weight, unit: input.unit, reps: input.reps, sets: input.sets },
        notes: input.notes?.trim() ? input.notes.trim() : null,
      },
      'profile_id,exercise_id',
      'Could not save the personal record.',
    );
    cloudStore.applyUpserts('exercise_personal_records', [row]);
  },

  async remove(recordId: string): Promise<void> {
    ensureOk(await getSupabase().from('exercise_personal_records').delete().eq('id', recordId), 'Could not delete the personal record.');
    cloudStore.applyDeletes('exercise_personal_records', (row) => row.id === recordId);
  },
};
