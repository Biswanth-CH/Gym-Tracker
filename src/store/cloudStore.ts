import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/cloud/cloudErrors';
import { fetchAllRows, type RowFilter } from '../services/cloud/db';
import { fetchLockedProfileIds } from '../services/cloud/profileLockQueries';
import { signProfilePhotos } from '../services/cloud/profilePhotoService';
import {
  CLOUD_TABLES,
  type AttendanceRow,
  type CloudTable,
  type ProfileRow,
  type BodyWeightRow,
  type RecordRow,
  type SelectionRow,
  type SplitTemplateRow,
  type FormVideoRow,
  type CardBackgroundRow,
  type HiddenFormVideoRow,
  type AccountHiddenVideoRow,
  type SplitBackgroundRow,
  type BackgroundImageRow,
  type FavoriteExerciseRow,
  type TemplateRow,
  type TrackerRow,
  type WorkoutPlanRow,
} from '../services/cloud/tables';
import { addDays, toDateKey } from '../utils/dateUtils';
import { isKnownChange, keepRows } from './rowDiff';
import { historyOf, type HistoryTable } from './historyWindow';
import {
  SIGNED_URL_TTL_SECONDS,
  clearSignedUrlMaps,
  pathsNeedingSignature,
  pruneSignedUrlMap,
  readSignedUrlMap,
  writeSignedUrlMap,
  type SignedUrlMap,
} from '../utils/signedUrlCache';

/**
 * In-memory mirror of the signed-in account's cloud data.
 *
 * Supabase is the single source of truth:
 *  - after sign-in the first screen's tables load first, then the others (see `loaded`),
 *    and the videos only once a page shows them (ON_DEMAND),
 *  - long histories start with their newest part (historyWindow.ts),
 *  - every successful write is applied here immediately,
 *  - Realtime change events (any device) trigger a re-read of that table,
 *  - focus / reconnect trigger a full re-read to catch anything missed.
 * Nothing here is persisted locally, so two writable stores can never diverge.
 */

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline';

/** What has been read from the server: a table, or the whole of a long history. */
export type LoadKey = CloudTable | `${HistoryTable}:all`;

export interface CloudSnapshot {
  /**
   * 'ready' means the profiles AND their PIN locks are known. Without the locks nothing of any
   * profile is shown, so a failed lock request ends in 'error', never in 'ready'.
   */
  phase: 'signed-out' | 'loading' | 'ready' | 'error';
  error: string | null;
  connection: ConnectionState;
  syncing: boolean;
  lastSyncedAt: number | null;
  userId: string | null;
  /** Read at least once since sign-in. A slice that isn't in here is unknown, not empty. */
  loaded: ReadonlySet<LoadKey>;
  profiles: ProfileRow[];
  attendance: AttendanceRow[];
  selections: SelectionRow[];
  templates: TemplateRow[];
  trackers: TrackerRow[];
  records: RecordRow[];
  workoutPlans: WorkoutPlanRow[];
  bodyWeights: BodyWeightRow[];
  splitTemplates: SplitTemplateRow[];
  /** Phase 8: shared by every account (RLS: any signed-in user can read). */
  formVideos: FormVideoRow[];
  hiddenFormVideos: HiddenFormVideoRow[];
  /** Hidden by this account, in all its profiles. */
  accountHiddenVideos: AccountHiddenVideoRow[];
  cardBackgrounds: CardBackgroundRow[];
  splitBackgrounds: SplitBackgroundRow[];
  /** Phase 8b: the account's shared background gallery. */
  backgroundImages: BackgroundImageRow[];
  /** Phase 9: favourite exercises per profile. */
  favoriteExercises: FavoriteExerciseRow[];
  /** PIN-locked profile ids (from list_locked_profiles(); never hashes). */
  lockedProfileIds: string[];
  /** storage path → signed URL */
  photoUrls: Record<string, string>;
}

type RowsByTable = {
  gym_profiles: ProfileRow;
  attendance_records: AttendanceRow;
  daily_exercise_selections: SelectionRow;
  exercise_set_templates: TemplateRow;
  daily_set_tracker_states: TrackerRow;
  exercise_personal_records: RecordRow;
  profile_workout_plans: WorkoutPlanRow;
  body_weight_entries: BodyWeightRow;
  account_workout_split_templates: SplitTemplateRow;
  exercise_form_videos: FormVideoRow;
  profile_hidden_form_videos: HiddenFormVideoRow;
  account_hidden_form_videos: AccountHiddenVideoRow;
  profile_card_backgrounds: CardBackgroundRow;
  account_split_day_backgrounds: SplitBackgroundRow;
  account_background_images: BackgroundImageRow;
  profile_favorite_exercises: FavoriteExerciseRow;
};

const SLICE: { [T in CloudTable]: keyof CloudSnapshot } = {
  gym_profiles: 'profiles',
  attendance_records: 'attendance',
  daily_exercise_selections: 'selections',
  exercise_set_templates: 'templates',
  daily_set_tracker_states: 'trackers',
  exercise_personal_records: 'records',
  profile_workout_plans: 'workoutPlans',
  body_weight_entries: 'bodyWeights',
  account_workout_split_templates: 'splitTemplates',
  exercise_form_videos: 'formVideos',
  profile_hidden_form_videos: 'hiddenFormVideos',
  account_hidden_form_videos: 'accountHiddenVideos',
  profile_card_backgrounds: 'cardBackgrounds',
  account_split_day_backgrounds: 'splitBackgrounds',
  account_background_images: 'backgroundImages',
  profile_favorite_exercises: 'favoriteExercises',
};

const INITIAL: CloudSnapshot = {
  phase: 'signed-out',
  error: null,
  connection: 'connecting',
  syncing: false,
  lastSyncedAt: null,
  userId: null,
  loaded: new Set(),
  profiles: [],
  attendance: [],
  selections: [],
  templates: [],
  trackers: [],
  records: [],
  workoutPlans: [],
  bodyWeights: [],
  splitTemplates: [],
  formVideos: [],
  hiddenFormVideos: [],
  accountHiddenVideos: [],
  cardBackgrounds: [],
  splitBackgrounds: [],
  backgroundImages: [],
  favoriteExercises: [],
  lockedProfileIds: [],
  photoUrls: {},
};

type Row = { id: string };

let state: CloudSnapshot = INITIAL;
const listeners = new Set<() => void>();
let channel: RealtimeChannel | null = null;
let generation = 0;
let retryTimer: number | undefined;
let retryAttempt = 0;
let photoTimer: number | undefined;
let lastFullRefresh = 0;
const pendingTables = new Map<CloudTable, number>();
/** Requests under way, so two parts asking for the same rows share one. */
const underWay = new Map<LoadKey, Promise<void>>();
let refreshing: Promise<void> | null = null;
/** Local changes made while a table is being read. They are put on top of what the read returns. */
const journal = new Map<CloudTable, Array<(rows: Row[]) => Row[]>>();
const reading = new Map<CloudTable, number>();
/** The first screen: the profiles, their locks and their cards. */
const FIRST: readonly CloudTable[] = ['gym_profiles', 'profile_card_backgrounds'];
/** Read only when a page with videos opens, and kept in sync from then on. */
const ON_DEMAND = new Set<CloudTable>(['exercise_form_videos', 'profile_hidden_form_videos', 'account_hidden_form_videos']);
/** What a full read covers: everything but the videos nobody has opened yet. */
const inUse = (): CloudTable[] => CLOUD_TABLES.filter((table) => !ON_DEMAND.has(table) || state.loaded.has(table));
/** Signed URLs with their expiry (mirrors state.photoUrls; persisted per user for browser-cache reuse). */
let signedUrls: SignedUrlMap = {};
const IMAGE_TABLES = new Set<CloudTable>(['gym_profiles', 'profile_card_backgrounds', 'account_split_day_backgrounds', 'account_background_images']);

function setState(patch: Partial<CloudSnapshot>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export const cloudStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot(): CloudSnapshot {
    return state;
  },

  /** Begin syncing for a signed-in user (idempotent per user). */
  async start(userId: string): Promise<void> {
    if (state.userId === userId && state.phase !== 'signed-out') return;
    stopInternal();
    const myGeneration = ++generation;
    // Reuse this user's still-valid signed URLs, so cached images show instantly (same URL).
    signedUrls = readSignedUrlMap(userId, Date.now());
    setState({ ...INITIAL, phase: 'loading', userId, photoUrls: urlsOf(signedUrls) });
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    // Re-signs only URLs that are close to expiring (others keep their cache-friendly URL).
    photoTimer = window.setInterval(() => void refreshPhotoUrls(), 15 * 60 * 1000);
    subscribeRealtime(myGeneration);
    await cloudStore.refreshAll();
  },

  stop(): void {
    stopInternal();
    generation += 1;
    signedUrls = {};
    clearSignedUrlMaps();
    setState(INITIAL);
  },

  /** Re-reads everything (initial load, focus, reconnect, manual retry). Calls that overlap share one run. */
  refreshAll({ quick = false }: { quick?: boolean } = {}): Promise<void> {
    if (!state.userId) return Promise.resolve();
    if (refreshing) return refreshing;
    const run = refreshEverything(quick).finally(() => {
      if (refreshing === run) refreshing = null;
    });
    refreshing = run;
    return run;
  },

  /** Loads rows if they aren't there yet. Resolves false when they couldn't be read. */
  async ensure(keys: readonly LoadKey[]): Promise<boolean> {
    if (!state.userId) return false;
    const missing = keys.filter((key) => !state.loaded.has(key));
    if (missing.length === 0) return true;
    try {
      await Promise.all(missing.map((key) => load(key)));
    } catch (error) {
      setState({ error: errorMessage(error, 'Could not load your data.') });
    }
    return keys.every((key) => state.loaded.has(key));
  },

  /** Re-reads one table (debounced; used for Realtime events). */
  refreshTable(table: CloudTable): void {
    window.clearTimeout(pendingTables.get(table));
    pendingTables.set(
      table,
      window.setTimeout(() => {
        pendingTables.delete(table);
        const myGeneration = generation;
        // PIN set / removed bumps the profile row, so re-read locks with profiles.
        Promise.all([readTable(table), table === 'gym_profiles' ? cloudStore.refreshLockedProfiles() : undefined])
          .then(() => {
            if (myGeneration === generation) setState({ lastSyncedAt: Date.now() });
          })
          .catch((error) => {
            if (myGeneration === generation) setState({ error: errorMessage(error, 'Sync failed.') });
          });
      }, 150),
    );
  },

  /** Applies rows returned by a successful write (insert / update / upsert). */
  applyUpserts<T extends CloudTable>(table: T, rows: RowsByTable[T][]): void {
    change(table, (current) => {
      const byId = new Map(current.map((row) => [row.id, row]));
      rows.forEach((row) => byId.set(row.id, row));
      return [...byId.values()];
    });
    if (IMAGE_TABLES.has(table)) void refreshPhotoUrls();
  },

  /** Removes rows locally after a successful delete. */
  applyDeletes<T extends CloudTable>(table: T, predicate: (row: RowsByTable[T]) => boolean): void {
    change(table, (current) => current.filter((row) => !predicate(row as RowsByTable[T])));
  },

  /** Removes a profile and its children locally (the database cascades the real delete). */
  applyProfileDeleted(profileId: string): void {
    for (const table of CLOUD_TABLES) {
      if (table === 'gym_profiles') change(table, (rows) => rows.filter((row) => row.id !== profileId));
      // The database keeps the deleted profile's gallery images (uploader set to NULL).
      else if (table === 'account_background_images') {
        change(table, (rows) => (rows as BackgroundImageRow[]).map((row) => (row.uploader_profile_id === profileId ? { ...row, uploader_profile_id: null } : row)));
      } else change(table, (rows) => rows.filter((row) => (row as { profile_id?: string }).profile_id !== profileId));
    }
  },

  /** Re-reads which profiles are PIN locked. Keeps the last known list if the request fails. */
  async refreshLockedProfiles(): Promise<void> {
    if (!state.userId) return;
    try {
      await lockProfiles();
    } catch {
      // Offline or transient error: the next refresh retries.
    }
  },

  /**
   * A deleted image: drop every local row that used it (the database already removed them in
   * the same transaction) and forget its signed URL, so no card keeps showing it.
   */
  applyBackgroundImageDeleted(storagePath: string): void {
    delete signedUrls[storagePath];
    if (state.userId) writeSignedUrlMap(state.userId, signedUrls);
    const photoUrls = { ...state.photoUrls };
    delete photoUrls[storagePath];
    setState({ photoUrls });
    const unused = (rows: Row[]) => rows.filter((row) => (row as { storage_path?: string }).storage_path !== storagePath);
    for (const table of ['account_background_images', 'profile_card_backgrounds', 'account_split_day_backgrounds'] as const) change(table, unused);
  },

  clearError(): void {
    setState({ error: null });
  },
};

/** Changes a slice here and now, and again on top of any read of that table that is still under way. */
function change(table: CloudTable, apply: (rows: Row[]) => Row[]): void {
  if (reading.get(table)) journal.set(table, [...(journal.get(table) ?? []), apply]);
  setState({ [SLICE[table]]: apply(state[SLICE[table]] as unknown as Row[]) } as Partial<CloudSnapshot>);
}

/** The first run after sign-in, and every later re-read. */
async function refreshEverything(quick: boolean): Promise<void> {
  const myGeneration = generation;
  const first = state.phase !== 'ready';
  lastFullRefresh = Date.now();
  setState({ syncing: true, ...(state.phase === 'error' ? { phase: 'loading' as const } : {}) });
  try {
    if (first) {
      // Attendance (the streaks) starts together with the profiles, but doesn't hold the screen back.
      const streaks = load('attendance_records');
      streaks.catch(() => undefined); // reported below
      await Promise.all([lockProfiles(), ...FIRST.map((table) => load(table))]);
      if (myGeneration !== generation) return;
      setState({ phase: 'ready', error: null, lastSyncedAt: Date.now() });
      await Promise.all([streaks, ...inUse().map((table) => load(table)), load('attendance_records:all')]);
    } else {
      await Promise.all([lockProfiles(), ...inUse().map((table) => readTable(table, quick))]);
      await load('attendance_records:all');
    }
    if (myGeneration !== generation) return;
    setState({ error: null, syncing: false, lastSyncedAt: Date.now() });
  } catch (error) {
    if (myGeneration !== generation) return;
    setState({
      syncing: false,
      error: errorMessage(error, 'Could not load your data.'),
      phase: state.phase === 'ready' ? 'ready' : 'error',
    });
  }
}

/** Reads the PIN locks. Throws when they can't be read: unknown locks must never look like no locks. */
async function lockProfiles(): Promise<void> {
  const myGeneration = generation;
  const lockedProfileIds = await fetchLockedProfileIds();
  if (myGeneration === generation) setState({ lockedProfileIds: keepRows(state.lockedProfileIds, lockedProfileIds) });
}

/** One request per key at a time, and none for what is already here. */
function load(key: LoadKey): Promise<void> {
  if (state.loaded.has(key)) return Promise.resolve();
  const running = underWay.get(key);
  if (running) return running;
  const started = (key.endsWith(':all') ? readOlder(key.slice(0, -4) as HistoryTable) : readTable(key as CloudTable)).finally(() => {
    if (underWay.get(key) === started) underWay.delete(key);
  });
  underWay.set(key, started);
  return started;
}

/**
 * Reads a table and puts it in the store. A long history is read from its newest part, or as far as
 * it was already loaded (`quick`: only the newest part, the older rows stay as they are).
 */
async function readTable(table: CloudTable, quick = false): Promise<void> {
  const history = historyOf(table);
  const whole = !history || (!quick && state.loaded.has(`${table as HistoryTable}:all`));
  const filters: RowFilter[] = [];
  if (history && !whole) filters.push({ column: history.column, op: 'gte', value: history.since });
  // Daily tracker rows only matter for today; skip older days to keep loads small.
  if (table === 'daily_set_tracker_states') filters.push({ column: 'date', op: 'gte', value: toDateKey(addDays(new Date(), -1)) });
  await readInto(table, filters, (fetched, current) => {
    if (!history || whole) return fetched;
    // The older part arrived in the meantime, or belongs to an earlier window: keep it.
    const older = current.filter((row) => String((row as unknown as Record<string, unknown>)[history.column]) < history.since);
    return older.length > 0 ? [...older, ...fetched] : fetched;
  }, [table]);
  if (IMAGE_TABLES.has(table)) void refreshPhotoUrls();
  if (OWN_CHANNEL.has(table) && !ownChannels.has(table)) listenAlone(table);
}

/** Reads the part of a long history that comes before its window. */
async function readOlder(table: HistoryTable): Promise<void> {
  await load(table);
  const { column, since } = historyOf(table)!;
  await readInto(
    table,
    [{ column, op: 'lt', value: since }],
    (fetched, current) => {
      const byId = new Map(fetched.map((row) => [row.id, row]));
      current.forEach((row) => byId.set(row.id, row));
      return [...byId.values()];
    },
    [`${table}:all`],
  );
}

async function readInto(table: CloudTable, filters: RowFilter[], merge: (fetched: Row[], current: Row[]) => Row[], keys: LoadKey[]): Promise<void> {
  const myGeneration = generation;
  reading.set(table, (reading.get(table) ?? 0) + 1);
  const from = journal.get(table)?.length ?? 0;
  try {
    const fetched = (await rowsOrEmpty(table, filters)) as Row[];
    if (myGeneration !== generation) return;
    const current = state[SLICE[table]] as unknown as Row[];
    const next = (journal.get(table) ?? []).slice(from).reduce((rows, apply) => apply(rows), merge(fetched, current));
    setState({
      [SLICE[table]]: keepRows(current, next),
      ...(keys.every((key) => state.loaded.has(key)) ? {} : { loaded: new Set([...state.loaded, ...keys]) }),
    } as Partial<CloudSnapshot>);
  } finally {
    if (myGeneration === generation) {
      const left = (reading.get(table) ?? 1) - 1;
      reading.set(table, left);
      if (left === 0) journal.delete(table);
    }
  }
}

/** Tables the database turned out not to have yet. */
const missingTables = new Set<CloudTable>();
/** Not in every database yet. A channel that names a missing table gets no changes at all, so these have one of their own. */
const OWN_CHANNEL = new Set<CloudTable>(['account_hidden_form_videos']);

const OPTIONAL_TABLES = new Set<CloudTable>([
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
]);

/** Newer tables may not exist until the Phase 4 / 6 / 7 / 8 SQL migrations are applied. */
function isMissingOptionalTable(table: CloudTable, error: unknown): boolean {
  if (!OPTIONAL_TABLES.has(table) || typeof error !== 'object' || error === null) return false;
  const details = error as { code?: unknown; message?: unknown; status?: unknown };
  const code = typeof details.code === 'string' ? details.code : '';
  const message = typeof details.message === 'string' ? details.message : '';
  return code === 'PGRST205' || code === '42P01' || details.status === 404 || /schema cache|does not exist|could not find the table/i.test(message);
}

async function rowsOrEmpty(table: CloudTable, filters: RowFilter[]): Promise<unknown[]> {
  try {
    const rows = await fetchAllRows(table, filters);
    missingTables.delete(table);
    return rows;
  } catch (error) {
    if (isMissingOptionalTable(table, error)) {
      missingTables.add(table);
      return [];
    }
    throw error;
  }
}

const urlsOf = (map: SignedUrlMap): Record<string, string> => Object.fromEntries(Object.entries(map).map(([path, entry]) => [path, entry.url]));

/** Every private image path the app currently shows (avatars, profile-card and split backgrounds). */
function imagePaths(): string[] {
  return [
    ...state.profiles.map((row) => row.photo_path),
    ...state.cardBackgrounds.map((row) => row.storage_path),
    ...state.splitBackgrounds.map((row) => row.storage_path),
    ...state.backgroundImages.map((row) => row.storage_path),
  ].filter((path): path is string => Boolean(path));
}

/**
 * Signs only paths without a usable URL (new, or expiring soon). Valid URLs are kept
 * unchanged so the browser cache keeps serving them; unused paths are forgotten.
 */
async function refreshPhotoUrls(): Promise<void> {
  const userId = state.userId;
  if (!userId) return;
  const paths = imagePaths();
  const now = Date.now();
  const missing = pathsNeedingSignature(paths, signedUrls, now);
  if (missing.length > 0) {
    try {
      const signed = await signProfilePhotos(missing);
      if (state.userId !== userId) return;
      const expiresAt = now + SIGNED_URL_TTL_SECONDS * 1000;
      for (const [path, url] of Object.entries(signed)) signedUrls[path] = { url, expiresAt };
    } catch {
      // Photos fall back to initials; the next refresh will retry.
    }
  }
  // Only once every table with pictures is here: until then "unused" just means "not read yet".
  if ([...IMAGE_TABLES].every((table) => state.loaded.has(table))) signedUrls = pruneSignedUrlMap(signedUrls, imagePaths());
  writeSignedUrlMap(userId, signedUrls);
  const next = urlsOf(signedUrls);
  const current = state.photoUrls;
  const changed = Object.keys(next).length !== Object.keys(current).length || Object.entries(next).some(([path, url]) => current[path] !== url);
  if (changed) setState({ photoUrls: next });
}

const ownChannels = new Map<CloudTable, RealtimeChannel>();

function listenTo(target: RealtimeChannel, table: CloudTable): RealtimeChannel {
  return target.on('postgres_changes', { event: '*', schema: 'public', table }, (change) => {
    if (ON_DEMAND.has(table) && !state.loaded.has(table)) return; // nobody looks at it, and opening it reads it
    // The echo of this device's own save changes nothing here, so it isn't read again.
    if (reading.get(table) || !isKnownChange(change, state[SLICE[table]] as unknown as Row[])) cloudStore.refreshTable(table);
  });
}

/** Listens to one table that is known to exist. */
function listenAlone(table: CloudTable): void {
  if (!state.loaded.has(table) || missingTables.has(table)) return;
  const own = listenTo(getSupabase().channel(`gymtrack-${table}-${state.userId}-${generation}-${retryAttempt}`), table);
  ownChannels.set(table, own);
  own.subscribe();
}

function closeOwnChannels(): void {
  ownChannels.forEach((own) => void getSupabase().removeChannel(own));
  ownChannels.clear();
}

function subscribeRealtime(myGeneration: number): void {
  const supabase = getSupabase();
  if (channel) void supabase.removeChannel(channel);
  closeOwnChannels();
  OWN_CHANNEL.forEach(listenAlone);
  setState({ connection: retryAttempt > 0 ? 'reconnecting' : 'connecting' });

  let next = supabase.channel(`gymtrack-sync-${state.userId}-${myGeneration}-${retryAttempt}`);
  for (const table of CLOUD_TABLES) if (!OWN_CHANNEL.has(table)) next = listenTo(next, table);
  channel = next;
  channel.subscribe((status) => {
    if (myGeneration !== generation) return;
    if (status === 'SUBSCRIBED') {
      const wasDown = state.connection !== 'live' && retryAttempt > 0;
      retryAttempt = 0;
      setState({ connection: 'live' });
      if (wasDown) void cloudStore.refreshAll(); // catch up on anything missed while disconnected
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      scheduleResubscribe(myGeneration);
    }
  });
}

function scheduleResubscribe(myGeneration: number): void {
  window.clearTimeout(retryTimer);
  retryAttempt += 1;
  setState({ connection: navigator.onLine === false ? 'offline' : 'reconnecting' });
  const delay = Math.min(30_000, 1000 * 2 ** Math.min(retryAttempt, 5));
  retryTimer = window.setTimeout(() => {
    if (myGeneration === generation) subscribeRealtime(myGeneration);
  }, delay);
}

function onFocus(): void {
  if (document.visibilityState === 'hidden') return;
  // Realtime keeps every table in sync; this re-read is only a safety net (at most every 30 s).
  if (Date.now() - lastFullRefresh < 30_000) return;
  void cloudStore.refreshAll({ quick: true });
}

function onOnline(): void {
  const myGeneration = generation;
  // A run that started without a connection ends in an error, so wait for it and read again.
  void Promise.resolve(refreshing).then(() => {
    if (myGeneration === generation) return cloudStore.refreshAll();
  });
  if (state.connection !== 'live') subscribeRealtime(myGeneration);
}

function onOffline(): void {
  setState({ connection: 'offline' });
}

function stopInternal(): void {
  window.removeEventListener('focus', onFocus);
  document.removeEventListener('visibilitychange', onFocus);
  window.removeEventListener('online', onOnline);
  window.removeEventListener('offline', onOffline);
  window.clearTimeout(retryTimer);
  window.clearInterval(photoTimer);
  pendingTables.forEach((timer) => window.clearTimeout(timer));
  pendingTables.clear();
  underWay.clear();
  journal.clear();
  reading.clear();
  refreshing = null;
  retryAttempt = 0;
  missingTables.clear();
  if (channel) {
    try {
      closeOwnChannels();
      void getSupabase().removeChannel(channel);
    } catch {
      // Client unavailable — nothing to unsubscribe.
    }
    channel = null;
  }
}
