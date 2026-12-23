import { getSupabase } from '../../lib/supabaseClient';
import { cloudStore } from '../../store/cloudStore';
import { CloudError, ensureOk, toCloudError } from './cloudErrors';
import { isMissingTableError } from './cardBackgroundService';
import type { FavoriteExerciseRow } from './rows';
import { columnsOf } from './tables';

/**
 * Favourite exercises per profile (Phase 9, `profile_favorite_exercises`), synced across
 * devices. RLS (`owns_gym_profile`) limits rows to the signed-in account.
 */

const MIGRATION_HINT =
  'Favourites need the Phase 9 database update. Run supabase/migrations/20261219_phase9_favorites_motion.sql in Supabase, then try again.';

export const favoriteExerciseService = {
  async add(profileId: string, exerciseId: string): Promise<void> {
    // Optimistic (Phase 10): the star fills at once; undone if the save fails.
    const optimisticId = `optimistic-${profileId}-${exerciseId}`;
    cloudStore.applyUpserts('profile_favorite_exercises', [{ id: optimisticId, profile_id: profileId, exercise_id: exerciseId, created_at: new Date().toISOString() }]);
    const removeOptimistic = () => cloudStore.applyDeletes('profile_favorite_exercises', (row) => row.id === optimisticId);
    const result = await getSupabase()
      .from('profile_favorite_exercises')
      // ON CONFLICT DO NOTHING: adding twice is harmless (and needs no UPDATE right).
      .upsert({ profile_id: profileId, exercise_id: exerciseId }, { onConflict: 'profile_id,exercise_id', ignoreDuplicates: true })
      .select(columnsOf('profile_favorite_exercises'));
    removeOptimistic();
    if (result.error) {
      throw isMissingTableError(result.error) ? new CloudError(MIGRATION_HINT, 'validation') : toCloudError(result.error, 'Could not add the favourite.');
    }
    const rows = result.data as unknown as FavoriteExerciseRow[];
    if (rows.length > 0) cloudStore.applyUpserts('profile_favorite_exercises', rows);
    else cloudStore.refreshTable('profile_favorite_exercises');
  },

  async remove(profileId: string, exerciseId: string): Promise<void> {
    const previous = cloudStore.getSnapshot().favoriteExercises.filter((row) => row.profile_id === profileId && row.exercise_id === exerciseId);
    cloudStore.applyDeletes('profile_favorite_exercises', (row) => row.profile_id === profileId && row.exercise_id === exerciseId);
    try {
      ensureOk(
        await getSupabase().from('profile_favorite_exercises').delete().eq('profile_id', profileId).eq('exercise_id', exerciseId),
        'Could not remove the favourite.',
      );
    } catch (error) {
      if (previous.length > 0) cloudStore.applyUpserts('profile_favorite_exercises', previous);
      throw error;
    }
  },
};
