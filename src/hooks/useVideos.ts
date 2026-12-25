import { useCallback, useMemo } from 'react';
import { formVideoService } from '../services/cloud/formVideoService';
import { toFormVideo } from '../services/cloud/rows';
import { lacksNewerColumns } from '../services/cloud/tables';
import type { ExerciseFormVideo, VideoPlace } from '../types/gym';
import { splitVisibleVideos } from '../utils/formVideoVisibility';
import { namesOf, placeOf } from '../utils/videoPlaces';
import { useCloudSlice, useLoaded } from './useCloudStore';

/**
 * The shared videos, split into what is shown and what is hidden. A video shows when neither this
 * account nor the open profile has hidden it. They load the first time a page asks for them.
 * `place` limits them to one muscle group, region or variation.
 */
export function useVideos({ place, profileId }: { place?: VideoPlace; profileId?: string } = {}) {
  const rows = useCloudSlice((snapshot) => snapshot.formVideos);
  const accountHidden = useCloudSlice((snapshot) => snapshot.accountHiddenVideos);
  const profileHidden = useCloudSlice((snapshot) => snapshot.hiddenFormVideos);
  const userId = useCloudSlice((snapshot) => snapshot.userId);
  const ready = useLoaded('exercise_form_videos', 'account_hidden_form_videos', 'profile_hidden_form_videos');
  const kind = place?.kind;
  const id = place?.id;

  const { visible, hidden } = useMemo(() => {
    const known = rows
      .map(toFormVideo)
      .filter((video): video is ExerciseFormVideo => video !== null)
      .filter((video) => {
        const at = placeOf(video);
        return at !== null && namesOf(at) !== null && (!kind || (at.kind === kind && at.id === id));
      });
    const hiddenIds = new Set(accountHidden.map((row) => row.video_id));
    if (profileId) for (const row of profileHidden) if (row.profile_id === profileId) hiddenIds.add(row.video_id);
    return splitVisibleVideos(known, hiddenIds);
  }, [rows, accountHidden, profileHidden, profileId, kind, id]);

  const canModify = useCallback((video: ExerciseFormVideo) => Boolean(userId) && video.createdBy === userId, [userId]);
  /** Shows a video again, whether the account or the profile had hidden it. */
  const bringBack = async (videoId: string) => {
    if (accountHidden.some((row) => row.video_id === videoId)) await formVideoService.unhideForAccount(videoId);
    if (profileId && profileHidden.some((row) => row.profile_id === profileId && row.video_id === videoId)) await formVideoService.unhide(profileId, videoId);
  };

  /** False until the SQL for muscle groups and regions has been run. */
  const supportsGroups = !lacksNewerColumns('exercise_form_videos');
  return { ready, videos: visible, hidden, supportsGroups, canModify, bringBack };
}
