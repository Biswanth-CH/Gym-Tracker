import { EXERCISES_BY_ID, getExercisesForRegion } from '../constants/exerciseLibrary';
import { MUSCLE_GROUPS, MUSCLE_GROUPS_BY_ID, getMuscleRegion, isMuscleGroupId } from '../constants/muscleGroups';
import type { ExerciseFormVideo, LibraryExercise, MuscleGroup, MuscleRegion, Route, VideoPlace } from '../types/gym';

/** A place with the names it stands for. `region` and `exercise` are missing when it is about everything above them. */
export interface PlaceNames {
  group: MuscleGroup;
  region?: MuscleRegion;
  exercise?: LibraryExercise;
}

export function placeOf(video: Pick<ExerciseFormVideo, 'exerciseId' | 'regionId' | 'muscleId'>): VideoPlace | null {
  if (video.exerciseId) return { kind: 'exercise', id: video.exerciseId };
  if (video.regionId) return { kind: 'region', id: video.regionId };
  return video.muscleId ? { kind: 'muscle', id: video.muscleId } : null;
}

/** Null when the app no longer knows the muscle group, region or exercise. Such a video is left out. */
export function namesOf(place: VideoPlace): PlaceNames | null {
  if (place.kind === 'muscle') return isMuscleGroupId(place.id) ? { group: MUSCLE_GROUPS_BY_ID[place.id] } : null;
  const exercise = place.kind === 'exercise' ? EXERCISES_BY_ID.get(place.id) : undefined;
  if (place.kind === 'exercise' && !exercise) return null;
  const region = getMuscleRegion(exercise ? exercise.targets[0].regionId : place.id);
  return region ? { group: MUSCLE_GROUPS_BY_ID[region.muscleGroupId], region, exercise } : null;
}

/** "Upper Chest", or the exercise or muscle group itself. */
export function placeName(names: PlaceNames): string {
  return names.exercise?.name ?? names.region?.name ?? names.group.name;
}

/** The part of the Videos tab that shows a place. A variation is listed with its region. */
export function videosRoute(place: VideoPlace): Extract<Route, { name: 'videos' }> {
  const names = namesOf(place);
  return { name: 'videos', ...(names ? { muscleId: names.group.id } : {}), ...(names?.region ? { regionId: names.region.id } : {}) };
}

export interface VideoRegion {
  region: MuscleRegion;
  overall: ExerciseFormVideo[];
  exercises: Array<{ exercise: LibraryExercise; videos: ExerciseFormVideo[] }>;
}

export interface VideoGroup {
  group: MuscleGroup;
  overall: ExerciseFormVideo[];
  regions: VideoRegion[];
}

/** Videos in the app's usual order: muscle group, then overall, regions and variations. Only parts that have a video. */
export function groupVideos(videos: readonly ExerciseFormVideo[], only: { muscleId?: string; regionId?: string } = {}): VideoGroup[] {
  const byPlace = new Map<string, ExerciseFormVideo[]>();
  for (const video of videos) {
    const place = placeOf(video);
    if (!place) continue;
    const key = `${place.kind}:${place.id}`;
    byPlace.set(key, [...(byPlace.get(key) ?? []), video]);
  }
  const at = (kind: VideoPlace['kind'], id: string) => byPlace.get(`${kind}:${id}`) ?? [];
  return MUSCLE_GROUPS.filter((group) => !only.muscleId || group.id === only.muscleId)
    .map((group) => ({
      group,
      overall: only.regionId ? [] : at('muscle', group.id),
      regions: group.regions
        .filter((region) => !only.regionId || region.id === only.regionId)
        .map((region) => ({
          region,
          overall: at('region', region.id),
          // A variation that trains several regions is listed once, under its first one.
          exercises: getExercisesForRegion(region.id)
            .filter((exercise) => exercise.targets[0].regionId === region.id)
            .map((exercise) => ({ exercise, videos: at('exercise', exercise.id) }))
            .filter((entry) => entry.videos.length > 0),
        }))
        .filter((entry) => entry.overall.length > 0 || entry.exercises.length > 0),
    }))
    .filter((entry) => entry.overall.length > 0 || entry.regions.length > 0);
}

/** How many videos each muscle group has, with its regions and variations. */
export function countVideos(videos: readonly ExerciseFormVideo[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { group, overall, regions } of groupVideos(videos)) {
    const inRegions = regions.reduce((sum, region) => sum + region.overall.length + region.exercises.reduce((all, entry) => all + entry.videos.length, 0), 0);
    counts.set(group.id, overall.length + inRegions);
  }
  return counts;
}

export interface VideoCategory {
  id: string;
  name: string;
  videos: ExerciseFormVideo[];
}

/** The categories of one muscle group: "Overall Chest", then its regions with the videos of their variations. */
export function videoCategories({ group, overall, regions }: VideoGroup): VideoCategory[] {
  return [
    ...(overall.length > 0 ? [{ id: group.id, name: `Overall ${group.name}`, videos: overall }] : []),
    ...regions.map((entry) => ({ id: entry.region.id, name: entry.region.name, videos: [...entry.overall, ...entry.exercises.flatMap((exercise) => exercise.videos)] })),
  ];
}
