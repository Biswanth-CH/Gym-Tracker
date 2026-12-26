import { STORAGE_KEYS } from '../constants/storageKeys';
import { forgetRecentExercises } from '../utils/recentExercises';
import { writePendingFileDeletes } from '../utils/pendingFileDeletes';
import { LOCAL_BACKUP_KEY, clearMigrationMarker, getMigrationMarker } from './cloud/migrationMarker';
import { tabLocks } from './tabLocks';

/**
 * Removes what this phone keeps about a deleted account. Settings of the phone itself (vibration,
 * weight unit) stay.
 *
 * The data from before accounts existed goes too if this account had imported it. Otherwise the app
 * would offer to import it into the next account.
 */
export function forgetAccount(userId: string, profileIds: readonly string[]): void {
  for (const profileId of profileIds) {
    forgetRecentExercises(profileId);
    tabLocks.choose(profileId, 'profile');
  }
  writePendingFileDeletes(userId, []);
  if (getMigrationMarker(userId)?.status === 'completed') {
    try {
      for (const key of [...Object.values(STORAGE_KEYS), LOCAL_BACKUP_KEY]) window.localStorage.removeItem(key);
    } catch {
      // Storage blocked: then nothing was kept either.
    }
  }
  clearMigrationMarker(userId);
}
