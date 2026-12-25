export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';

/** A GymTrack profile stored in Supabase (`gym_profiles`), owned by the signed-in account. */
export interface Profile {
  id: string;
  name: string;
  gender: Gender;
  /** Local calendar date attendance tracking starts from. */
  trackingStartDate: DateKey;
  /** Object path in the private `gym-profile-photos` bucket, or null. */
  photoPath: string | null;
  /** Short-lived signed URL for `photoPath` (resolved by the cloud store). */
  photoUrl: string | null;
  /** Optional age in whole years (null = not provided). */
  ageYears: number | null;
  /** Optional height in centimetres (null = not provided). */
  heightCm: number | null;
  /** Phase 6 colour theme (`gym_profiles.theme_key`). Defaults to lime. */
  themeKey: ProfileThemeKey;
  /** Phase 7: exact custom colour (#RRGGBB) that overrides the preset; null = use `themeKey`. */
  customThemeColor: string | null;
  /** Phase 8: show the picture on the Profiles page card (the photo itself is always kept). */
  showPhotoOnCard: boolean;
  /** Phase 9: animation intensity ('system' follows the device's reduced-motion setting). */
  motionPreference: MotionPreference;
  createdAt: string;
  updatedAt: string;
}

/** Stable theme ids stored in `gym_profiles.theme_key`. Colours live in index.css. */
export type ProfileThemeKey = 'lime' | 'blue' | 'purple' | 'crimson' | 'amber' | 'teal' | 'rose' | 'slate';

/** What happens to the profile photo when the form is saved. */
export type PhotoChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'replace'; dataUrl: string };

/** Values the Add/Edit Profile form produces. */
export interface ProfileInput {
  name: string;
  gender: Gender;
  trackingStartDate: DateKey;
  photo: PhotoChange;
  ageYears: number | null;
  heightCm: number | null;
  themeKey: ProfileThemeKey;
  customThemeColor: string | null;
  /** Phase 8: false hides the picture on the profile card only. */
  showPhotoOnCard: boolean;
  /** Phase 9: animation intensity for this profile. */
  motionPreference: MotionPreference;
}

/** Phase 9 animation intensity (`gym_profiles.motion_preference`). */
export type MotionPreference = 'system' | 'full' | 'reduced' | 'off';

/** Form-reference videos. Phase 8: shared by every account (`exercise_form_videos`). */
export type FormVideoPlatform = 'YOUTUBE' | 'INSTAGRAM' | 'OTHER';

export interface ExerciseFormVideo {
  id: string;
  /** Account that added the video (only it may edit / delete); null if that account was deleted. */
  createdBy: string | null;
  /** Where it belongs: exactly one of these ids is set (see VideoPlace). */
  exerciseId: string | null;
  regionId?: string | null;
  muscleId?: string | null;
  videoName: string;
  videoUrl: string;
  platform: FormVideoPlatform;
  createdAt: string;
  updatedAt?: string;
}

/** What a video shows: a whole muscle group, one target region, or one exercise variation. */
export interface VideoPlace {
  kind: 'muscle' | 'region' | 'exercise';
  id: string;
}

export interface ExerciseFormVideoInput {
  videoName: string;
  videoUrl: string;
  platform: FormVideoPlatform;
}

/**
 * Profile shape from the original LocalStorage version (Phases 1–2).
 * Only read for the one-time cloud migration — never written by the cloud app.
 */
export interface LocalProfile {
  id: string;
  name: string;
  gender: Gender;
  /** Resized, compressed avatar (~256×256) as a data URL. */
  photoDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

/** Local-version inputs, kept for the legacy services used by migration tests. */
export interface LocalProfileInput {
  name: string;
  gender: Gender;
  photoDataUrl: string | null;
}
export type ProfileUpdates = Partial<LocalProfileInput>;

export type DayId =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type WorkoutCategory = 'push' | 'pull' | 'legs' | 'rest' | 'mixed';

export interface CategoryMeta {
  label: string;
  tagline: string;
  description: string;
}

export interface WorkoutDay {
  id: DayId;
  dayName: string;
  shortName: string;
  category: WorkoutCategory;
  /** Trained muscle groups (empty on rest days). */
  muscleGroupIds: MuscleGroupId[];
  /** Custom split label. When omitted, the category label is shown. */
  title?: string;
  /** Region / exercise narrowing from the active custom split. Missing = everything. */
  muscleGroupSelections?: MuscleGroupSelection[];
}

export type WorkoutPlanType = 'PPL' | 'CUSTOM';

/**
 * Phase 6 selection modes. `ALL` = every current child (regions of a group, or
 * exercises mapped to a region). `CUSTOM` = only the stored ids; an empty list means NONE.
 * A missing selection always means ALL (legacy schedules keep working unchanged).
 */
export type SelectionMode = 'ALL' | 'CUSTOM';

/** Level 3: which exercise variations of one target region are in the workout. */
export interface RegionSelection {
  regionId: string;
  exerciseSelectionMode: SelectionMode;
  /** Used only when `exerciseSelectionMode` is CUSTOM. Stable library ids. */
  exerciseIds: string[];
}

/**
 * Level 2: which target regions of one muscle group are in the workout.
 * CUSTOM → `regions` lists exactly the selected regions (each with its exercise selection).
 * ALL    → every region is selected; `regions` only holds regions whose exercises
 *          were narrowed (CUSTOM exercise selections). Regions not listed use ALL.
 */
export interface MuscleGroupSelection {
  muscleGroupId: MuscleGroupId;
  regionSelectionMode: SelectionMode;
  regions: RegionSelection[];
}

/** One day inside a saved custom split. */
export interface CustomDayPlan {
  dayId: DayId;
  workoutName: string;
  /** Level 1: selected main muscle groups (kept for older app builds too). */
  muscleGroupIds: MuscleGroupId[];
  isRest: boolean;
  /** Levels 2–3 (Phase 6). Missing, or no entry for a group, means ALL regions + ALL exercises. */
  muscleGroupSelections?: MuscleGroupSelection[];
}

/**
 * Active-plan row for one profile (`profile_workout_plans`). The ACTIVE choice is per profile.
 * `splitName` / `days` mirror the active custom split for older builds (legacy columns).
 * `activeWorkoutSplitId` (active_account_split_id) names the active shared split when the
 * type is CUSTOM; with PPL it remembers the last custom split.
 */
export interface WorkoutPlan {
  id: string;
  profileId: string;
  planType: WorkoutPlanType;
  splitName: string;
  days: CustomDayPlan[];
  activeWorkoutSplitId: string | null;
  updatedAt?: string;
}

/**
 * One saved custom split in the ACCOUNT-wide library (`account_workout_split_templates`).
 * Every profile of the signed-in account can activate it; editing it affects all of them.
 */
export interface WorkoutSplitTemplate {
  id: string;
  ownerId?: string;
  /** Profile that created it (or that it was migrated from). Null if that profile was deleted. */
  sourceProfileId: string | null;
  splitName: string;
  days: CustomDayPlan[];
  createdAt: string;
  updatedAt?: string;
}

/** What the weekly plan currently shows. */
export type ActiveWorkoutSplit =
  | { kind: 'PPL' }
  | { kind: 'CUSTOM'; template: WorkoutSplitTemplate }
  /** A CUSTOM plan saved before saved splits existed (Phase 5 SQL not applied yet). */
  | { kind: 'LEGACY_CUSTOM'; splitName: string; days: CustomDayPlan[] };

/** One daily weigh-in (`body_weight_entries`). `weightKg` is the canonical stored value. */
export interface BodyWeightEntry {
  id: string;
  profileId: string;
  date: DateKey;
  weightKg: number;
  updatedAt?: string;
}

/* ---------- Muscle hierarchy ---------- */

export type MuscleGroupId =
  | 'chest'
  | 'shoulders'
  | 'triceps'
  | 'biceps'
  | 'back'
  | 'forearms'
  | 'legs'
  | 'abs';

export type AnatomyView = 'front' | 'back';

export interface MuscleRegion {
  id: string;
  muscleGroupId: MuscleGroupId;
  name: string;
  /** Anatomical name(s) shown under the friendly name. */
  anatomicalName: string;
  description: string;
}

export interface MuscleGroup {
  id: MuscleGroupId;
  name: string;
  description: string;
  /** Explains overlap between regions / heads. */
  emphasisNote: string;
  regions: MuscleRegion[];
}

/* ---------- Equipment & exercise library ---------- */

export type EquipmentKind = 'MACHINE' | 'CABLE' | 'BENCH' | 'FREE_WEIGHT' | 'BAND' | 'BODYWEIGHT' | 'CARDIO';

export interface Equipment {
  id: string;
  name: string;
  kind: EquipmentKind;
  /** What this (possibly combined) piece of equipment is used for. */
  supports: string[];
  /** Whether exercises using it may appear in the Alternatives section. */
  allowedInAlternatives: boolean;
  note?: string;
}

export type ExerciseCategory = 'MACHINE' | 'ALTERNATIVE';
export type Difficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

/**
 * How the "weight" field of a set is interpreted:
 * - WEIGHTED: load lifted (higher is better).
 * - BODYWEIGHT: optional added load on top of bodyweight.
 * - ASSISTED: machine assistance (lower is harder / better).
 * - BAND: resistance band, no numeric load.
 */
export type LoadType = 'WEIGHTED' | 'BODYWEIGHT' | 'ASSISTED' | 'BAND';

/** What the second number of a set measures. */
export type SetMeasure = 'REPS' | 'SECONDS';

export interface ExerciseTarget {
  muscleGroupId: MuscleGroupId;
  regionId: string;
}

export interface ExerciseMedia {
  /** RepDB free-tier exercise id; images are resolved from it. */
  repdbId?: string;
  /** Original GymTrack SVG illustration id (public/exercise-images/custom/<id>-start|peak|main.svg). */
  customId?: string;
  /** 2 = start + peak poses, 1 = single pose. */
  poseCount?: 1 | 2;
  /** Label for a single-pose image (default "Position"). */
  mainLabel?: string;
  /** Extra single-pose RepDB images shown as alternatives (e.g. cycle vs treadmill). */
  alternates?: Array<{ repdbId: string; label: string }>;
  /** Set when the illustration is a close variant rather than the exact exercise. */
  imageNote?: string;
  /** Optional licensed animation (GIF/WebP/MP4). None bundled yet. */
  animationUrl?: string;
  animationCredit?: string;
}

export interface LibraryExercise {
  id: string;
  name: string;
  /** Every region list this exercise appears in; the first is its main listing. */
  targets: ExerciseTarget[];
  category: ExerciseCategory;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  commonMistakes: string[];
  difficulty: Difficulty;
  recommendedSets: number;
  recommendedRepRange: { min: number; max: number };
  loadType: LoadType;
  measure: SetMeasure;
  setupNote?: string;
  media: ExerciseMedia;
}

/* ---------- Stretching ---------- */

export type StretchPhase = 'WARMUP' | 'COOLDOWN';
/** DYNAMIC = moving warm-up, STATIC = held cooldown stretch, CARDIO = light pulse raiser. */
export type StretchStyle = 'DYNAMIC' | 'STATIC' | 'CARDIO';

export interface Stretch {
  id: string;
  name: string;
  phase: StretchPhase;
  style: StretchStyle;
  /** Plain-language target muscles. */
  target: string;
  instructions: string[];
  /** Suggested duration or repetitions. */
  dose: string;
  media: ExerciseMedia;
  optional?: boolean;
}

/* ---------- Workout logging ---------- */

export type WeightUnit = 'KG' | 'LB';

export interface WorkoutSet {
  id: string;
  setNumber: number;
  /** Load in `weightUnit`; null when not entered (or not applicable, e.g. bands). */
  weight: number | null;
  weightUnit: WeightUnit;
  /** Repetitions, or seconds for timed exercises. Null when not entered. */
  repetitions: number | null;
  completed: boolean;
}

/** One exercise on one date for one profile (unique per profile + exercise + date). */
export interface WorkoutExerciseLog {
  id: string;
  profileId: string;
  exerciseId: string;
  date: DateKey;
  sets: WorkoutSet[];
  createdAt: string;
  updatedAt: string;
}

export interface ExercisePreference {
  /** Stored exactly as entered, in `workingWeightUnit` — never converted in place. */
  workingWeight: number | null;
  workingWeightUnit: WeightUnit;
  /** Unit the user prefers to log and view this exercise in. */
  weightUnit: WeightUnit;
  updatedAt: string | null;
}

/* ---------- Phase 3: cloud-backed set plans, daily tracker, PRs, selections ---------- */

export interface PlannedSet {
  /** Load in the plan's unit; null until entered (or for bands / bodyweight). */
  weight: number | null;
  /** Repetitions, or seconds for timed exercises. */
  reps: number;
}

/** Reusable set configuration per profile + exercise (`exercise_set_templates`). */
export interface SetPlan {
  unit: WeightUnit;
  sets: PlannedSet[];
}

export interface SetTemplate {
  id: string;
  profileId: string;
  exerciseId: string;
  plan: SetPlan;
  updatedAt: string;
}

/** Which planned sets were ticked on one local date (`daily_set_tracker_states`). */
export interface DailyTrackerState {
  id: string;
  profileId: string;
  exerciseId: string;
  date: DateKey;
  /** Zero-based indexes of completed sets. */
  completedSets: number[];
  updatedAt?: string;
}

/** Manually managed best result per profile + exercise (`exercise_personal_records`). */
export interface PersonalRecord {
  id: string;
  profileId: string;
  exerciseId: string;
  recordDate: DateKey;
  weight: number | null;
  unit: WeightUnit;
  reps: number;
  sets: number | null;
  notes: string | null;
  updatedAt?: string;
}

export type PersonalRecordInput = Omit<PersonalRecord, 'id' | 'profileId' | 'exerciseId' | 'updatedAt'>;

/** An exercise variation chosen for a date (`daily_exercise_selections`). */
export interface ExerciseSelection {
  id: string;
  profileId: string;
  exerciseId: string;
  date: DateKey;
}

export type ExercisePreferenceChanges = Partial<Pick<ExercisePreference, 'workingWeight' | 'workingWeightUnit' | 'weightUnit'>>;

/* ---------- Attendance ---------- */

export type AttendanceStatus = 'ATTENDED' | 'MISSED';

/** Local calendar date in `YYYY-MM-DD` form (never a UTC timestamp). */
export type DateKey = string;

export interface AttendanceRecord {
  profileId: string;
  date: DateKey;
  status: AttendanceStatus;
  updatedAt: string;
}

/** Fast lookup of one profile's attendance: date → status. Unmarked dates are absent. */
export type AttendanceMap = ReadonlyMap<DateKey, AttendanceStatus>;

/** Screens of the shared Profiles section (no profile open): its own bottom bar, nothing saved per profile. */
export type HubRoute =
  | { name: 'profiles' }
  /** Add profile as a full page, opened from Profiles. */
  | { name: 'profile-new' }
  | { name: 'leaderboard' }
  /** Every shared video, or only those of one muscle group or target region. */
  | { name: 'videos'; muscleId?: string; regionId?: string }
  | { name: 'shared-exercises' }
  | { name: 'shared-exercise'; exerciseId: string }
  | { name: 'shared-timer' };

export type Route =
  | HubRoute
  | { name: 'dashboard'; profileId: string }
  /** Phase 8: today's attendance + weight, opened from the weekly plan. */
  | { name: 'today'; profileId: string }
  | { name: 'day'; profileId: string; dayId: DayId }
  | { name: 'consistency'; profileId: string }
  | { name: 'overview'; profileId: string }
  /** Edit profile as a full page, opened from Profile settings. */
  | { name: 'profile-edit'; profileId: string; step?: 'body' | 'look' }
  /** The PIN and what it locks, opened from Profile settings. */
  | { name: 'security'; profileId: string }
  /** Rate the app and suggest something, opened from Profile settings. */
  | { name: 'feedback'; profileId: string }
  /** Full exercise library: browsable regardless of the active split's selections. */
  | { name: 'library'; profileId: string }
  | { name: 'library-favorites'; profileId: string }
  | { name: 'library-muscle'; profileId: string; muscleId: string }
  | { name: 'library-region'; profileId: string; muscleId: string; regionId: string; category: ExerciseCategory }
  | { name: 'library-exercise'; profileId: string; muscleId: string; regionId: string; exerciseId: string; view?: 'form' }
  /** Phase 7 body-weight views; `from` decides where Back goes. */
  | { name: 'weight-data'; profileId: string; from: 'overview' | 'consistency' }
  | { name: 'monthly-statistics'; profileId: string; from: 'overview' | 'consistency' }
  | { name: 'muscle'; profileId: string; dayId: DayId; muscleId: string }
  | {
      name: 'region';
      profileId: string;
      dayId: DayId;
      muscleId: string;
      regionId: string;
      category: ExerciseCategory;
    }
  | {
      name: 'exercise';
      profileId: string;
      dayId: DayId;
      muscleId: string;
      regionId: string;
      exerciseId: string;
      /** Phase 7: 'form' opens the variation's Form reference videos page. */
      view?: 'form';
    };

/* ---------- Phase 7: card background images ---------- */

/** Which card a background belongs to: the profile's tile on the Profiles page, or one weekday card. */
export type CardBackgroundKey = 'profile' | DayId;

/** Appearance of a background image (all values persisted in `profile_card_backgrounds`). */
export interface CardBackgroundSettings {
  /** Dark overlay strength above the image, 0–90 %. */
  dimPercent: number;
  /** Blur of the image layer only, 0–20 px. */
  blurPx: number;
  /** Zoom of the image layer, 100–300 % (100 % = the image just covers the card). */
  zoomPercent: number;
  /** Focal point (object-position) in %, 0–100. */
  focalX: number;
  focalY: number;
}

/** Phase 8b: an image in the account's shared background gallery (`account_background_images`). */
export interface BackgroundImage {
  id: string;
  /** Profile that uploaded it (only it may delete the image); null if that profile was deleted. */
  uploaderProfileId: string | null;
  storagePath: string;
  imageUrl: string | null;
  createdAt: string;
}

/** Phase 8: a weekday card background of a SHARED split (`account_split_day_backgrounds`). */
export interface SplitDayBackground extends CardBackgroundSettings {
  id: string;
  splitId: string;
  dayId: DayId;
  /** Private storage path; several days / splits may reference the same file. */
  storagePath: string;
  imageUrl: string | null;
  updatedAt?: string;
}

export interface CardBackground extends CardBackgroundSettings {
  id: string;
  profileId: string;
  cardKey: CardBackgroundKey;
  /** Private storage path `<user>/<profile>/backgrounds/<file>`. */
  storagePath: string;
  /** Short-lived signed URL (null while signing or if signing failed). */
  imageUrl: string | null;
  updatedAt?: string;
}
