import { describe, expect, it } from 'vitest';
import { MUSCLE_GROUPS } from '../constants/muscleGroups';
import { getExercisesForRegion } from '../constants/exerciseLibrary';
import { parseHash, routeToHash } from '../hooks/useHashRoute';
import type { ExerciseFormVideo } from '../types/gym';
import { countVideos, groupVideos, namesOf, placeName, placeOf, videoCategories, videosRoute } from './videoPlaces';
import { parentRoute } from './routeParent';

const group = MUSCLE_GROUPS[0];
const region = group.regions[0];
const exercise = getExercisesForRegion(region.id).find((item) => item.targets[0].regionId === region.id)!;
const video = (id: string, place: Partial<ExerciseFormVideo>) => ({ id, exerciseId: null, regionId: null, muscleId: null, ...place }) as ExerciseFormVideo;

describe('places of videos', () => {
  it('reads the place and its names', () => {
    expect(placeOf(video('a', { exerciseId: exercise.id }))).toEqual({ kind: 'exercise', id: exercise.id });
    expect(placeOf(video('b', { muscleId: group.id }))).toEqual({ kind: 'muscle', id: group.id });
    expect(placeOf(video('c', {}))).toBeNull();
    expect(placeName(namesOf({ kind: 'region', id: region.id })!)).toBe(region.name);
    expect(namesOf({ kind: 'exercise', id: 'gone' })).toBeNull();
  });

  it('groups by muscle, region and variation, and leaves out empty parts and unknown places', () => {
    const all = [video('a', { exerciseId: exercise.id }), video('b', { regionId: region.id }), video('c', { muscleId: group.id }), video('d', { regionId: 'gone' })];
    const [first, ...rest] = groupVideos(all);
    expect(rest).toHaveLength(0);
    expect(first.overall.map((item) => item.id)).toEqual(['c']);
    expect(first.regions).toHaveLength(1);
    expect(first.regions[0].overall.map((item) => item.id)).toEqual(['b']);
    expect(first.regions[0].exercises[0].videos.map((item) => item.id)).toEqual(['a']);
    expect(groupVideos(all, { muscleId: group.id, regionId: region.id })[0].overall).toHaveLength(0);
  });

  it('makes one category for the whole muscle and one per region, with its variations', () => {
    const all = [video('a', { exerciseId: exercise.id }), video('b', { regionId: region.id }), video('c', { muscleId: group.id })];
    expect(videoCategories(groupVideos(all)[0]).map((item) => [item.name, item.videos.map(({ id }) => id)])).toEqual([
      [`Overall ${group.name}`, ['c']],
      [region.name, ['b', 'a']],
    ]);
    expect([...countVideos(all)]).toEqual([[group.id, 3]]);
  });

  it('keeps its address and goes back one step at a time', () => {
    const route = videosRoute({ kind: 'exercise', id: exercise.id });
    expect(route).toEqual({ name: 'videos', muscleId: group.id, regionId: region.id });
    expect(parseHash(routeToHash(route))).toEqual(route);
    expect(parentRoute(route)).toEqual({ name: 'videos', muscleId: group.id });
    expect(parentRoute({ name: 'videos', muscleId: group.id })).toEqual({ name: 'videos' });
  });
});
