import { useCallback, useEffect, useMemo } from 'react';
import { bodyWeightService } from '../services/cloud/bodyWeightService';
import { toBodyWeight } from '../services/cloud/rows';
import type { BodyWeightEntry, DateKey, WeightUnit } from '../types/gym';
import { cloudStore } from '../store/cloudStore';
import { useCloudSlice } from './useCloudStore';

export function useBodyWeight(profileId: string) {
  const rows = useCloudSlice((snapshot) => snapshot.bodyWeights);
  const entries: BodyWeightEntry[] = useMemo(
    () =>
      rows
        .filter((row) => row.profile_id === profileId)
        .map(toBodyWeight)
        .filter((entry): entry is BodyWeightEntry => entry !== null)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [rows, profileId],
  );

  // Nothing in the last year: the latest weight may be older, so read the whole history.
  const recentIsEmpty = useCloudSlice((snapshot) => snapshot.loaded.has('body_weight_entries')) && entries.length === 0;
  useEffect(() => {
    if (recentIsEmpty) void cloudStore.ensure(['body_weight_entries:all']);
  }, [recentIsEmpty]);

  const byDate = useMemo(() => new Map(entries.map((entry) => [entry.date, entry])), [entries]);
  const save = useCallback(
    (date: DateKey, weight: number, unit: WeightUnit) => bodyWeightService.save(profileId, date, weight, unit),
    [profileId],
  );
  const remove = useCallback((entryId: string) => bodyWeightService.remove(entryId), []);

  return { entries, byDate, save, remove };
}
