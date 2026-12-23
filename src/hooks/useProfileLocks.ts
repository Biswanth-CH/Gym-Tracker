import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { profileUnlockSession } from '../services/profileUnlockSession';
import { tabLocks, type LockChoice, type LockedArea } from '../services/tabLocks';
import { useCloudSlice } from './useCloudStore';

/** PIN-lock state of the account's profiles, what the PIN locks on this device, and what was opened. */
export function useProfileLocks() {
  const lockedProfileIdList = useCloudSlice((snapshot) => snapshot.lockedProfileIds);
  const unlockedProfileIds = useSyncExternalStore(profileUnlockSession.subscribe, profileUnlockSession.getSnapshot);
  const { choices, open } = useSyncExternalStore(tabLocks.subscribe, tabLocks.getSnapshot);
  const lockedProfileIds = useMemo(() => new Set(lockedProfileIdList), [lockedProfileIdList]);

  /** The profile has a PIN (whether or not it is unlocked right now). */
  const isProfileLocked = useCallback((profileId: string) => lockedProfileIds.has(profileId), [lockedProfileIds]);
  const lockChoice = useCallback((profileId: string): LockChoice => choices.get(profileId) ?? 'profile', [choices]);

  /** The PIN has to be entered before anything of this area is shown. */
  const isAreaLockedNow = useCallback(
    (profileId: string, area: LockedArea) => {
      if (!lockedProfileIds.has(profileId)) return false;
      if (area === 'security') return !open.has(`${profileId}:security`);
      const choice = choices.get(profileId);
      if (!choice) return !unlockedProfileIds.has(profileId);
      return choice.includes(area) && !open.has(`${profileId}:${area}`);
    },
    [lockedProfileIds, unlockedProfileIds, choices, open],
  );
  return { isProfileLocked, lockChoice, isAreaLockedNow, openArea };
}

/** The right PIN was entered here: opens the area, or the whole profile when that is what is locked. */
function openArea(profileId: string, area: LockedArea): void {
  if (tabLocks.choiceFor(profileId) === 'profile') profileUnlockSession.markProfileUnlocked(profileId);
  // Security is part of the Profile tab, so one PIN opens both.
  if (area === 'security') tabLocks.open(profileId, 'security', 'settings');
  else tabLocks.open(profileId, area);
}
