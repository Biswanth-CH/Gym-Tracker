import { useCallback, useMemo } from 'react';
import { favoriteExerciseService } from '../services/cloud/favoriteExerciseService';
import { useCloudSlice } from './useCloudStore';

/** A profile's favourite exercise ids (synced, newest first) and a toggle. */
export function useFavoriteExercises(profileId: string) {
  const rows = useCloudSlice((snapshot) => snapshot.favoriteExercises);
  const favoriteIds = useMemo(
    () =>
      rows
        .filter((row) => row.profile_id === profileId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((row) => row.exercise_id),
    [rows, profileId],
  );
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const isFavorite = useCallback((exerciseId: string) => favoriteSet.has(exerciseId), [favoriteSet]);
  const toggleFavorite = useCallback(
    (exerciseId: string) => (favoriteSet.has(exerciseId) ? favoriteExerciseService.remove(profileId, exerciseId) : favoriteExerciseService.add(profileId, exerciseId)),
    [favoriteSet, profileId],
  );
  return { favoriteIds, isFavorite, toggleFavorite };
}
