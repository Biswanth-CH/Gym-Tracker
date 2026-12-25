import { memo } from 'react';
import type { MuscleGroupId } from '../../types/gym';
import { MuscleShape } from './MuscleShape';

/** One quiet motif per muscle group, 160 × 96, drawn with thin lines. */
const MOTIF: Record<MuscleGroupId, string> = {
  // A bench with a barbell above it, and a shield-like curve.
  chest: 'M6 66h62M16 66v20M58 66v20M0 34h76M10 22v24M66 22v24M92 12q28 10 56 0v34q0 26-28 40-28-14-28-40Z',
  // Two round caps.
  shoulders: 'M8 78a32 32 0 0 1 64 0ZM88 78a32 32 0 0 1 64 0Z',
  // A wide V from the pull-up bar down.
  back: 'M4 12h152M24 12 80 90l56-78M46 12l34 48 34-48',
  // A curved arm line with a dumbbell.
  biceps: 'M8 88c0-34 16-52 42-54 28-2 42 10 40 28M74 62h32M78 50v24M102 50v24',
  // A horseshoe with a rope handle.
  triceps: 'M20 90V52a30 30 0 0 1 60 0v38M116 0v26M116 26l-14 40M116 26l14 40M98 66h8v10h-8ZM126 66h8v10h-8Z',
  // A closed grip around a bar.
  forearms: 'M0 48h40M112 48h44M44 26h12a4 4 0 0 1 4 4v36a4 4 0 0 1-4 4H44a4 4 0 0 1-4-4V30a4 4 0 0 1 4-4ZM64 24h12a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H64ZM84 26h12a4 4 0 0 1 4 4v36a4 4 0 0 1-4 4H84ZM104 30h8v32h-8',
  // A squat rack with the bar on it.
  legs: 'M36 6v84M108 6v84M22 90h28M94 90h28M4 32h136M12 16v32M20 20v24M132 16v32M124 20v24',
  // Two by three soft blocks.
  abs: 'M12 6h30a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6ZM62 6h30a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H62a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6ZM12 36h30a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V42a6 6 0 0 1 6-6ZM62 36h30a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H62a6 6 0 0 1-6-6V42a6 6 0 0 1 6-6ZM12 66h30a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V72a6 6 0 0 1 6-6ZM62 66h30a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H62a6 6 0 0 1-6-6V72a6 6 0 0 1 6-6Z',
};

/** The look of a muscle group: its muscle, large and faint, and one motif. With a region, only that part is bright. */
export const MuscleArt = memo(function MuscleArt({ groupId, regionId, page = false }: { groupId: MuscleGroupId; regionId?: string; page?: boolean }) {
  return (
    <span className={`${page ? 'page-art' : 'card-art'} muscle-art`} aria-hidden="true" data-muscle={groupId}>
      <svg className="muscle-art__motif" viewBox="0 0 160 96" focusable="false">
        <path d={MOTIF[groupId]} />
      </svg>
      <MuscleShape groupId={groupId} regionId={regionId} />
    </span>
  );
});
