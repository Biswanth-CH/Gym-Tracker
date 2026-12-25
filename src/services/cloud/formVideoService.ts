import { getSupabase } from '../../lib/supabaseClient';
import { cloudStore } from '../../store/cloudStore';
import type { ExerciseFormVideo, ExerciseFormVideoInput, VideoPlace } from '../../types/gym';
import { isFormVideoPlatform, parseVideoUrl, validateVideoName } from '../../utils/formVideoLinks';
import { CloudError, ensureOk, isMissingColumnError, toCloudError } from './cloudErrors';
import { withColumns } from './db';
import type { FormVideoRow, HiddenFormVideoRow } from './rows';
import { columnsOf } from './tables';

/**
 * Videos SHARED by every signed-in account, for a muscle group, a target region or an
 * exercise variation (`exercise_form_videos`). RLS: any signed-in user can read and add; only the
 * adding account (created_by) can edit or delete. Hiding is private: for the whole account
 * (`account_hidden_form_videos`) or for one profile (`profile_hidden_form_videos`). URLs are validated here and by CHECK constraints in
 * the database; only http(s) links are ever stored.
 */

/** The SQL of a newer version has not been run yet. */
export const NEEDS_UPDATE = 'This needs the latest database update.';

const COLUMN: Record<VideoPlace['kind'], string> = { muscle: 'muscle_id', region: 'region_id', exercise: 'exercise_id' };
const ALREADY_SHARED = 'This link is already here.';

function isMissingTableError(error: unknown): boolean {
  const like = (typeof error === 'object' && error !== null ? error : {}) as { code?: unknown; message?: unknown };
  const code = typeof like.code === 'string' ? like.code : '';
  const message = typeof like.message === 'string' ? like.message : '';
  return code === 'PGRST205' || code === '42P01' || /could not find the table|schema cache/i.test(message);
}

function writeError(error: unknown, fallback: string): CloudError {
  return isMissingTableError(error) || isMissingColumnError(error) ? new CloudError(NEEDS_UPDATE, 'validation') : toCloudError(error, fallback);
}

/** Validates and normalises the form; throws a user-facing CloudError. */
export function validateFormVideoInput(input: ExerciseFormVideoInput): { video_name: string; video_url: string; platform: string } {
  const nameProblem = validateVideoName(input.videoName);
  if (nameProblem) throw new CloudError(nameProblem, 'validation');
  const parsed = parseVideoUrl(input.videoUrl);
  if (!parsed.ok) throw new CloudError(parsed.error, 'validation');
  if (!isFormVideoPlatform(input.platform)) throw new CloudError('Choose YouTube, Instagram or Other.', 'validation');
  return { video_name: input.videoName.trim(), video_url: parsed.url, platform: input.platform };
}

function isDuplicateError(error: unknown): boolean {
  const like = (typeof error === 'object' && error !== null ? error : {}) as { code?: unknown };
  return like.code === '23505';
}

export const formVideoService = {
  async add(place: VideoPlace, input: ExerciseFormVideoInput): Promise<void> {
    const values = validateFormVideoInput(input);
    // created_by defaults to auth.uid() in the database (and RLS requires exactly that).
    const result = await withColumns('exercise_form_videos', (columns) => getSupabase().from('exercise_form_videos').insert({ [COLUMN[place.kind]]: place.id, ...values }).select(columns));
    if (result.error) {
      if (isDuplicateError(result.error)) throw new CloudError(ALREADY_SHARED, 'conflict');
      throw writeError(result.error, 'Could not save the video.');
    }
    cloudStore.applyUpserts('exercise_form_videos', result.data as unknown as FormVideoRow[]);
  },

  /** Updates the shared video for everyone (only its creator may; RLS enforces it). */
  async update(video: ExerciseFormVideo, input: ExerciseFormVideoInput): Promise<void> {
    const values = validateFormVideoInput(input);
    const result = await withColumns('exercise_form_videos', (columns) => getSupabase().from('exercise_form_videos').update(values).eq('id', video.id).select(columns));
    if (result.error) {
      if (isDuplicateError(result.error)) throw new CloudError(ALREADY_SHARED, 'conflict');
      throw writeError(result.error, 'Could not update the video.');
    }
    const rows = result.data as unknown as FormVideoRow[];
    if (rows.length === 0) throw new CloudError('Only the account that added this video can edit it, or it no longer exists.', 'permission');
    cloudStore.applyUpserts('exercise_form_videos', rows);
  },

  /** Deletes the shared video for everyone (only its creator may). */
  async remove(videoId: string): Promise<void> {
    const result = await getSupabase().from('exercise_form_videos').delete().eq('id', videoId).select('id');
    const rows = ensureOk(result, 'Could not delete the video.') as Array<{ id: string }>;
    if (rows.length === 0) throw new CloudError('Only the account that added this video can delete it, or it no longer exists.', 'permission');
    cloudStore.applyDeletes('exercise_form_videos', (row) => row.id === videoId);
    cloudStore.applyDeletes('profile_hidden_form_videos', (row) => row.video_id === videoId);
    cloudStore.applyDeletes('account_hidden_form_videos', (row) => row.video_id === videoId);
  },

  /** Hides a shared video for this account, in all its profiles. Others still see it. */
  async hideForAccount(videoId: string): Promise<void> {
    // user_id defaults to auth.uid() in the database (and RLS requires exactly that).
    const result = await getSupabase().from('account_hidden_form_videos').upsert({ video_id: videoId }, { onConflict: 'user_id,video_id', ignoreDuplicates: true });
    if (result.error) throw writeError(result.error, 'Could not hide the video.');
    cloudStore.applyUpserts('account_hidden_form_videos', [{ id: videoId, video_id: videoId }]);
  },

  async unhideForAccount(videoId: string): Promise<void> {
    const result = await getSupabase().from('account_hidden_form_videos').delete().eq('video_id', videoId);
    if (result.error) throw writeError(result.error, 'Could not bring the video back.');
    cloudStore.applyDeletes('account_hidden_form_videos', (row) => row.video_id === videoId);
  },

  /** Hides a shared video for ONE profile (private; the video itself is untouched). */
  async hide(profileId: string, videoId: string): Promise<void> {
    const result = await getSupabase()
      .from('profile_hidden_form_videos')
      // ON CONFLICT DO NOTHING: hiding twice is harmless (and needs no UPDATE right).
      .upsert({ profile_id: profileId, video_id: videoId }, { onConflict: 'profile_id,video_id', ignoreDuplicates: true })
      .select(columnsOf('profile_hidden_form_videos'));
    if (result.error) throw writeError(result.error, 'Could not hide the video.');
    const rows = result.data as unknown as HiddenFormVideoRow[];
    if (rows.length > 0) cloudStore.applyUpserts('profile_hidden_form_videos', rows);
    else cloudStore.refreshTable('profile_hidden_form_videos');
  },

  async unhide(profileId: string, videoId: string): Promise<void> {
    const result = await getSupabase().from('profile_hidden_form_videos').delete().eq('profile_id', profileId).eq('video_id', videoId);
    if (result.error) throw writeError(result.error, 'Could not unhide the video.');
    cloudStore.applyDeletes('profile_hidden_form_videos', (row) => row.profile_id === profileId && row.video_id === videoId);
  },
};
