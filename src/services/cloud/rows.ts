import { isFormVideoPlatform } from '../../utils/formVideoLinks';
import type {
  BodyWeightEntry,
  DailyTrackerState,
  ExerciseSelection,
  PersonalRecord,
  SetPlan,
  SetTemplate,
  WeightUnit,
  WorkoutPlan,
  WorkoutSplitTemplate,
  ExerciseFormVideo,
} from '../../types/gym';
import type { BodyWeightRow, FormVideoRow, RecordRow, SelectionRow, SplitTemplateRow, TemplateRow, TrackerRow, WorkoutPlanRow } from './tables';
import { isPlanType, parseCustomSchedule } from '../../utils/workoutPlan';

export * from './tables';
export * from './profileRows';

/* ---------- JSON column parsing (defensive: rows are external data) ---------- */

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isUnit = (value: unknown): value is WeightUnit => value === 'KG' || value === 'LB';
const finiteOrNull = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;

export function parseSetPlan(value: unknown): SetPlan | null {
  if (!isObject(value) || !Array.isArray(value.sets)) return null;
  const sets = value.sets
    .filter(isObject)
    .map((set) => ({ weight: finiteOrNull(set.weight), reps: Math.max(0, Math.round(finiteOrNull(set.reps) ?? 0)) }))
    .slice(0, 30);
  return { unit: isUnit(value.unit) ? value.unit : 'KG', sets };
}

export interface BestSession {
  weight: number | null;
  unit: WeightUnit;
  reps: number;
  sets: number | null;
}

export function parseBestSession(value: unknown): BestSession | null {
  if (!isObject(value)) return null;
  const reps = finiteOrNull(value.reps);
  if (reps === null) return null;
  const sets = finiteOrNull(value.sets);
  return {
    weight: finiteOrNull(value.weight),
    unit: isUnit(value.unit) ? value.unit : 'KG',
    reps: Math.round(reps),
    sets: sets === null ? null : Math.round(sets),
  };
}

/* ---------- Row → domain mappers ---------- */

export function toSelection(row: SelectionRow): ExerciseSelection {
  return { id: row.id, profileId: row.profile_id, exerciseId: row.exercise_id, date: row.date };
}

export function toTemplate(row: TemplateRow): SetTemplate | null {
  const plan = parseSetPlan(row.set_configuration);
  return plan ? { id: row.id, profileId: row.profile_id, exerciseId: row.exercise_id, plan, updatedAt: row.updated_at } : null;
}

export function toTrackerState(row: TrackerRow): DailyTrackerState {
  return {
    id: row.id,
    profileId: row.profile_id,
    exerciseId: row.exercise_id,
    date: row.date,
    completedSets: (row.completed_sets ?? []).filter((n) => Number.isInteger(n) && n >= 0),
    updatedAt: row.updated_at,
  };
}

export function toWorkoutPlan(row: WorkoutPlanRow): WorkoutPlan | null {
  if (!isPlanType(row.plan_type)) return null;
  const days = parseCustomSchedule(row.weekly_schedule);
  if (!days) return null;
  const splitName = row.split_name.trim();
  if (!splitName) return null;
  return {
    id: row.id,
    profileId: row.profile_id,
    planType: row.plan_type,
    splitName,
    days,
    activeWorkoutSplitId: row.active_account_split_id ?? null,
    updatedAt: row.updated_at,
  };
}

export function toSplitTemplate(row: SplitTemplateRow): WorkoutSplitTemplate | null {
  const days = parseCustomSchedule(row.weekly_schedule);
  const splitName = row.split_name.trim();
  if (!days || !splitName) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    sourceProfileId: row.source_profile_id ?? null,
    splitName,
    days,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toBodyWeight(row: BodyWeightRow): BodyWeightEntry | null {
  const weightKg = typeof row.weight_kg === 'number' ? row.weight_kg : Number(row.weight_kg);
  if (!Number.isFinite(weightKg) || weightKg <= 0) return null;
  return { id: row.id, profileId: row.profile_id, date: row.recorded_date, weightKg, updatedAt: row.updated_at };
}

export function toPersonalRecord(row: RecordRow): PersonalRecord | null {
  const best = parseBestSession(row.best_session);
  if (!best) return null;
  return {
    id: row.id,
    profileId: row.profile_id,
    exerciseId: row.exercise_id,
    recordDate: row.record_date,
    weight: best.weight,
    unit: best.unit,
    reps: best.reps,
    sets: best.sets,
    notes: row.notes,
    updatedAt: row.updated_at,
  };
}

export function toFormVideo(row: FormVideoRow): ExerciseFormVideo | null {
  if (!isFormVideoPlatform(row.platform) || !row.video_name?.trim() || !/^https?:\/\//i.test(row.video_url ?? '')) return null;
  if (!row.exercise_id && !row.region_id && !row.muscle_id) return null;
  return {
    id: row.id,
    createdBy: row.created_by ?? null,
    exerciseId: row.exercise_id,
    regionId: row.region_id ?? null,
    muscleId: row.muscle_id ?? null,
    videoName: row.video_name.trim(),
    videoUrl: row.video_url,
    platform: row.platform,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

