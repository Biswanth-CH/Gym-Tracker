import { memo } from 'react';
import { MUSCLE_GROUPS_BY_ID } from '../../constants/muscleGroups';
import type { AnatomyView, MuscleGroupId } from '../../types/gym';
import { REGION_SHAPES } from '../workout/MuscleAnatomyDiagram';

/** The part of the body drawing (200 × 400 per view) that holds each muscle group. The first view is its usual one. */
const CROP: Record<MuscleGroupId, { views: readonly AnatomyView[]; box: Partial<Record<AnatomyView, string>>; oneSide?: true }> = {
  chest: { views: ['front'], box: { front: '64 72 72 56' } },
  shoulders: { views: ['front', 'back'], box: { front: '44 64 112 40', back: '44 64 112 40' } },
  triceps: { views: ['back'], box: { back: '44 95 26 58' }, oneSide: true },
  biceps: { views: ['front'], box: { front: '43 97 26 54' }, oneSide: true },
  back: { views: ['back'], box: { back: '64 48 72 146' } },
  forearms: { views: ['front', 'back'], box: { front: '40 147 28 60', back: '40 147 28 60' }, oneSide: true },
  legs: { views: ['front', 'back'], box: { front: '66 216 68 90', back: '64 188 72 180' } },
  abs: { views: ['front'], box: { front: '66 120 68 80' } },
};

/** The muscle alone, cut out of the anatomy drawing. With a region, only that part is bright. */
export const MuscleShape = memo(function MuscleShape({ groupId, regionId }: { groupId: MuscleGroupId; regionId?: string }) {
  const { views, box, oneSide } = CROP[groupId];
  const view = views.find((candidate) => !regionId || REGION_SHAPES[regionId]?.[candidate]) ?? views[0];
  const half = MUSCLE_GROUPS_BY_ID[groupId].regions.flatMap((region) =>
    (REGION_SHAPES[region.id]?.[view] ?? []).map((d) => <path key={region.id} d={d} className={regionId && regionId !== region.id ? 'muscle-shape__rest' : undefined} />),
  );
  return (
    <svg className="muscle-shape" viewBox={box[view]} aria-hidden="true" focusable="false">
      {half}
      {!oneSide && <g transform="translate(200 0) scale(-1 1)">{half}</g>}
    </svg>
  );
});
