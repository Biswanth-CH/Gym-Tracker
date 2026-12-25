import type { MuscleGroup, MuscleRegion } from '../../types/gym';
import { getExercisesForRegion } from '../../constants/exerciseLibrary';
import { MuscleArt } from '../art/MuscleArt';

interface MuscleTileProps {
  group: MuscleGroup;
  /** The tile is about this part of the group. */
  region?: MuscleRegion;
  /** Short lines below the name. */
  details: readonly string[];
  onSelect: () => void;
  testId?: string;
}

/** A muscle group or region to choose, two in a row. Used by Exercises, a workout day and Videos. */
export function MuscleTile({ group, region, details, onSelect, testId }: MuscleTileProps) {
  return (
    <button type="button" className="muscle-tile" onClick={onSelect} data-muscle={group.id} data-region={region?.id} data-testid={testId}>
      <MuscleArt groupId={group.id} regionId={region?.id} />
      <span className="muscle-tile__name">{region?.name ?? group.name}</span>
      {details.map((detail) => (
        <span key={detail} className="muscle-tile__detail">
          {detail}
        </span>
      ))}
    </button>
  );
}

const countOf = (count: number) => `${count} ${count === 1 ? 'exercise' : 'exercises'}`;

interface MuscleGroupTileProps {
  group: MuscleGroup;
  /** Regions to count (the day's selection). Defaults to every region of the group. */
  regions?: readonly MuscleRegion[];
  /** Exercise count to show (the day's selection). Defaults to the whole library. */
  exerciseCount?: number;
  onSelect: (group: MuscleGroup) => void;
}

export function MuscleGroupTile({ group, regions = group.regions, exerciseCount, onSelect }: MuscleGroupTileProps) {
  const count = exerciseCount ?? new Set(regions.flatMap((region) => getExercisesForRegion(region.id).map((exercise) => exercise.id))).size;
  const word = group.id === 'triceps' ? 'heads' : 'regions';
  const all = regions.length === group.regions.length;
  return <MuscleTile group={group} details={[`${all ? '' : `${regions.length} of `}${group.regions.length} ${word}`, countOf(count)]} onSelect={() => onSelect(group)} />;
}

interface MuscleRegionTileProps {
  group: MuscleGroup;
  region: MuscleRegion;
  /** Exercises allowed by the active split. Undefined = the whole library. */
  allowedExerciseIds?: ReadonlySet<string>;
  onSelect: (region: MuscleRegion) => void;
}

export function MuscleRegionTile({ group, region, allowedExerciseIds, onSelect }: MuscleRegionTileProps) {
  const count = getExercisesForRegion(region.id).filter((exercise) => !allowedExerciseIds || allowedExerciseIds.has(exercise.id)).length;
  return <MuscleTile group={group} region={region} details={[countOf(count)]} onSelect={() => onSelect(region)} />;
}
