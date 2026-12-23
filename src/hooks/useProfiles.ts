import { useCallback, useMemo } from 'react';
import { toProfile } from '../services/cloud/profileRows';
import type { Profile, ProfileInput } from '../types/gym';
import { useCloudSlice } from './useCloudStore';

/** Saving a profile (validation, photos, clean-up) loads when it is first needed. */
const profileService = () => import('../services/cloud/profileService');

export function useProfiles() {
  const rows = useCloudSlice((s) => s.profiles);
  const photoUrls = useCloudSlice((s) => s.photoUrls);
  const userId = useCloudSlice((s) => s.userId);

  const profiles: Profile[] = useMemo(
    () =>
      rows
        .map((row) => toProfile(row, row.photo_path ? photoUrls[row.photo_path] ?? null : null))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name)),
    [rows, photoUrls],
  );

  const requireUser = () => {
    if (!userId) throw new Error('You are signed out. Please sign in again.');
    return userId;
  };

  const addProfile = useCallback(async (input: ProfileInput) => {
    await (await profileService()).createProfile(requireUser(), input, profiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles, userId]);

  const editProfile = useCallback(async (profile: Profile, input: ProfileInput) => {
    await (await profileService()).updateProfile(requireUser(), profile, input, profiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles, userId]);

  const removeProfile = useCallback(async (profileId: string) => {
    await (await profileService()).deleteProfile(requireUser(), profileId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return { profiles, addProfile, editProfile, removeProfile };
}
