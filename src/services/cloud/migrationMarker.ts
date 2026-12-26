import { getProfiles as getLocalProfiles } from '../profileStorageService';
import type { VerificationReport } from './dataMigrationService';

/* Whether this device still holds the original LocalStorage data, and what was decided about it.
   Apart from dataMigrationService, because the start asks this every time and the import rarely runs. */

/** A copy of the original data, made before the import. */
export const LOCAL_BACKUP_KEY = 'gym-tracker-backup-before-cloud';

const MARKER_PREFIX = 'gym-tracker-cloud-migration:';

export interface MigrationMarker {
  status: 'completed' | 'dismissed';
  at: string;
  report?: VerificationReport;
}

export function hasLocalProfiles(): boolean {
  try {
    return getLocalProfiles().length > 0;
  } catch {
    return false;
  }
}

export function getMigrationMarker(userId: string): MigrationMarker | null {
  try {
    const raw = window.localStorage.getItem(MARKER_PREFIX + userId);
    return raw ? (JSON.parse(raw) as MigrationMarker) : null;
  } catch {
    return null;
  }
}

export function setMigrationMarker(userId: string, marker: MigrationMarker): void {
  try {
    window.localStorage.setItem(MARKER_PREFIX + userId, JSON.stringify(marker));
  } catch {
    // Non-fatal: the import is idempotent, so offering it again is harmless.
  }
}

export function clearMigrationMarker(userId: string): void {
  try {
    window.localStorage.removeItem(MARKER_PREFIX + userId);
  } catch {
    // ignore
  }
}
