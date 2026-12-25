import type { ExerciseFormVideo } from '../types/gym';

/** Oldest first, ties by id (stable on every device). */
const byCreated = (a: ExerciseFormVideo, b: ExerciseFormVideo) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

/**
 * Shared videos, split by what this account and the open profile have hidden.
 * Hiding only changes what they see. The shared list itself stays the same.
 */
export function splitVisibleVideos(
  videos: readonly ExerciseFormVideo[],
  hiddenIds: ReadonlySet<string>,
): { visible: ExerciseFormVideo[]; hidden: ExerciseFormVideo[] } {
  const sorted = [...videos].sort(byCreated);
  return {
    visible: sorted.filter((video) => !hiddenIds.has(video.id)),
    hidden: sorted.filter((video) => hiddenIds.has(video.id)),
  };
}

/** Phase 8: editing / deleting a shared video affects every account, so both ask first. */
export const EDIT_SHARED_VIDEO_WARNING = 'This changes it for everyone.';
export const DELETE_SHARED_VIDEO_WARNING = 'This removes it for everyone.';
