import type { AttendanceStatus } from '../../types/gym';

/*
 * Table names, row shapes and the columns the app reads. No other imports, so the cloud store can
 * use it without pulling in the exercise library.
 */

/** Database row shapes (snake_case, as stored in Supabase). Optional: not read by the app, or added by a later migration. */

export interface ProfileRow {
  id: string;
  owner_id?: string;
  name: string;
  gender: string;
  photo_path: string | null;
  tracking_start_date: string;
  /** Phase 5 columns: absent until the Phase 5 migration runs. */
  age_years?: number | null;
  height_cm?: number | string | null;
  /** Phase 6 column: absent until the Phase 6 migration runs (then defaults to lime). */
  theme_key?: string | null;
  /** Phase 7 column: absent until the Phase 7 migration runs. */
  custom_theme_color?: string | null;
  /** Phase 8 column: absent until the Phase 8 migration runs (then defaults to true). */
  show_photo_on_card?: boolean | null;
  /** Phase 9 column: absent until the Phase 9 migration runs (then defaults to system). */
  motion_preference?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRow {
  id: string;
  profile_id: string;
  date: string;
  status: AttendanceStatus;
  updated_at?: string;
}

export interface SelectionRow {
  id: string;
  profile_id: string;
  exercise_id: string;
  date: string;
  created_at?: string;
}

export interface TemplateRow {
  id: string;
  profile_id: string;
  exercise_id: string;
  set_configuration: unknown;
  updated_at: string;
}

export interface TrackerRow {
  id: string;
  profile_id: string;
  exercise_id: string;
  date: string;
  completed_sets: number[] | null;
  updated_at?: string;
}

export interface RecordRow {
  id: string;
  profile_id: string;
  exercise_id: string;
  record_date: string;
  best_session: unknown;
  notes: string | null;
  updated_at?: string;
}

export interface WorkoutPlanRow {
  id: string;
  profile_id: string;
  plan_type: string;
  split_name: string;
  weekly_schedule: unknown;
  /** Phase 5 column: absent until the Phase 5 migration runs. */
  active_split_template_id?: string | null;
  /** Phase 6 column: the active (or remembered) shared split of this profile. */
  active_account_split_id?: string | null;
  updated_at?: string;
}

/** Phase 6 account-wide shared split (`account_workout_split_templates`). */
export interface SplitTemplateRow {
  id: string;
  owner_id?: string;
  source_profile_id: string | null;
  split_name: string;
  weekly_schedule: unknown;
  created_at: string;
  updated_at?: string;
}

/** Phase 8 shared form-reference video (`exercise_form_videos`). */
export interface FormVideoRow {
  id: string;
  created_by: string | null;
  /** Exactly one of these three is set. */
  exercise_id: string | null;
  /** Absent until 20261225_videos_for_groups_and_regions.sql runs. */
  region_id?: string | null;
  muscle_id?: string | null;
  video_name: string;
  video_url: string;
  platform: string;
  created_at: string;
  updated_at?: string;
}

/** Phase 7 card background (`profile_card_backgrounds`). */
export interface CardBackgroundRow {
  id: string;
  profile_id: string;
  card_key: string;
  storage_path: string;
  dim_percent: number;
  blur_px: number;
  /** Phase 8 column: absent until the Phase 8 migration runs. */
  zoom_percent?: number | null;
  focal_x: number;
  focal_y: number;
  updated_at?: string;
}

/** Phase 8 weekday background of a shared split (`account_split_day_backgrounds`). */
export interface SplitBackgroundRow {
  id: string;
  split_id: string;
  day_id: string;
  storage_path: string;
  dim_percent: number;
  blur_px: number;
  zoom_percent: number;
  focal_x: number;
  focal_y: number;
  updated_at?: string;
}

/** Phase 8b gallery image (`account_background_images`). */
export interface BackgroundImageRow {
  id: string;
  owner_id?: string;
  uploader_profile_id: string | null;
  storage_path: string;
  created_at: string;
}

/** Phase 9 favourite exercise of a profile (`profile_favorite_exercises`). */
export interface FavoriteExerciseRow {
  id: string;
  profile_id: string;
  exercise_id: string;
  created_at: string;
}

/** Phase 8 per-profile hidden shared video (`profile_hidden_form_videos`). */
export interface HiddenFormVideoRow {
  id: string;
  profile_id: string;
  video_id: string;
  created_at?: string;
}

/** A shared video this account has hidden for itself (`account_hidden_form_videos`). `id` is the video's id. */
export interface AccountHiddenVideoRow {
  id: string;
  video_id: string;
}

export interface BodyWeightRow {
  id: string;
  profile_id: string;
  recorded_date: string;
  weight_kg: number | string;
  updated_at?: string;
}

export type CloudTable =
  | 'gym_profiles'
  | 'attendance_records'
  | 'daily_exercise_selections'
  | 'exercise_set_templates'
  | 'daily_set_tracker_states'
  | 'exercise_personal_records'
  | 'profile_workout_plans'
  | 'body_weight_entries'
  | 'account_workout_split_templates'
  | 'exercise_form_videos'
  | 'profile_hidden_form_videos'
  | 'account_hidden_form_videos'
  | 'profile_card_backgrounds'
  | 'account_split_day_backgrounds'
  | 'account_background_images'
  | 'profile_favorite_exercises';

export const CLOUD_TABLES: readonly CloudTable[] = [
  'gym_profiles',
  'attendance_records',
  'daily_exercise_selections',
  'exercise_set_templates',
  'daily_set_tracker_states',
  'exercise_personal_records',
  'profile_workout_plans',
  'body_weight_entries',
  'account_workout_split_templates',
  'exercise_form_videos',
  'profile_hidden_form_videos',
  'account_hidden_form_videos',
  'profile_card_backgrounds',
  'account_split_day_backgrounds',
  'account_background_images',
  'profile_favorite_exercises',
];

/**
 * The columns each table is read with. `newer` columns came with later migrations: if the database
 * doesn't have one yet, the table is read with every column it does have.
 */
const COLUMNS: Record<CloudTable, { base: string; newer?: string }> = {
  gym_profiles: {
    base: 'id,name,gender,photo_path,tracking_start_date,created_at,updated_at',
    newer: 'age_years,height_cm,theme_key,custom_theme_color,show_photo_on_card,motion_preference',
  },
  attendance_records: { base: 'id,profile_id,date,status' },
  daily_exercise_selections: { base: 'id,profile_id,exercise_id,date' },
  exercise_set_templates: { base: 'id,profile_id,exercise_id,set_configuration,updated_at' },
  daily_set_tracker_states: { base: 'id,profile_id,exercise_id,date,completed_sets' },
  exercise_personal_records: { base: 'id,profile_id,exercise_id,record_date,best_session,notes' },
  profile_workout_plans: { base: 'id,profile_id,plan_type,split_name,weekly_schedule', newer: 'active_account_split_id' },
  body_weight_entries: { base: 'id,profile_id,recorded_date,weight_kg' },
  account_workout_split_templates: { base: 'id,source_profile_id,split_name,weekly_schedule,created_at' },
  exercise_form_videos: { base: 'id,created_by,exercise_id,video_name,video_url,platform,created_at', newer: 'region_id,muscle_id' },
  profile_hidden_form_videos: { base: 'id,profile_id,video_id' },
  // No id of its own: one row per account and video.
  account_hidden_form_videos: { base: 'id:video_id,video_id' },
  profile_card_backgrounds: { base: 'id,profile_id,card_key,storage_path,dim_percent,blur_px,focal_x,focal_y', newer: 'zoom_percent' },
  account_split_day_backgrounds: { base: 'id,split_id,day_id,storage_path,dim_percent,blur_px,zoom_percent,focal_x,focal_y' },
  account_background_images: { base: 'id,uploader_profile_id,storage_path,created_at' },
  profile_favorite_exercises: { base: 'id,profile_id,exercise_id,created_at' },
};

const withoutNewer = new Set<CloudTable>();

/** The column that puts a table's rows in a fixed order, so its pages never overlap. */
export const orderOf = (table: CloudTable): string => (table === 'account_hidden_form_videos' ? 'video_id' : 'id');

/** True once a read showed that the database lacks this table's newer columns. */
export const lacksNewerColumns = (table: CloudTable): boolean => withoutNewer.has(table);

/** The `select` list of a table. */
export function columnsOf(table: CloudTable): string {
  const { base, newer } = COLUMNS[table];
  return withoutNewer.has(table) ? '*' : newer ? `${base},${newer}` : base;
}

/** The database is missing a newer column: read this table with whatever it has from now on. Returns false if that was already so. */
export function dropNewerColumns(table: CloudTable): boolean {
  if (!COLUMNS[table].newer || withoutNewer.has(table)) return false;
  withoutNewer.add(table);
  return true;
}
