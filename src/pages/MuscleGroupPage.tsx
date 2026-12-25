import { Target } from 'lucide-react';
import { MuscleArt } from '../components/art/MuscleArt';
import { BackButton } from '../components/BackButton';
import { EmptyState } from '../components/EmptyState';
import { MuscleRegionTile } from '../components/workout/MuscleTile';
import { MuscleAnatomyDiagram } from '../components/workout/MuscleAnatomyDiagram';
import { VideoSection } from '../components/videos/VideoSection';
import type { MuscleGroup, MuscleRegion, Profile } from '../types/gym';

interface MuscleGroupPageProps {
  profile: Profile;
  backLabel: string;
  group: MuscleGroup;
  /** Regions to offer: the active split's selection on a workout day, or all of them in the library. */
  regions: readonly MuscleRegion[];
  /** Exercises allowed per region (workout day). Undefined = the whole library. */
  allowedExerciseIdsByRegion?: ReadonlyMap<string, ReadonlySet<string>>;
  onBack: () => void;
  onSelectRegion: (region: MuscleRegion) => void;
  /** Opens this muscle group in the Videos tab. */
  onSeeVideos: () => void;
}

/** Muscle group name, the selectable target regions, its videos and its anatomy illustration. */
export function MuscleGroupPage({ profile, backLabel, group, regions, allowedExerciseIdsByRegion, onBack, onSelectRegion, onSeeVideos }: MuscleGroupPageProps) {
  const regionWord = group.id === 'triceps' ? 'head' : 'region';
  return (
    <div className="page page--wide">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label={backLabel} onClick={onBack} />
      </nav>

      <header className="dashboard-header">
        <MuscleArt groupId={group.id} page />
        <h1 className="page-title">{group.name}</h1>
      </header>

      {/* Target regions first, the muscle image below them. */}
      <div className="muscle-overview">
        <section className="muscle-overview__regions" aria-labelledby="regions-heading">
          <h2 id="regions-heading" className="section__title">
            Choose a target {regionWord}
          </h2>
          {regions.length === 0 ? (
            <EmptyState icon={<Target size={28} aria-hidden="true" />} title="No regions selected" message="Edit the split to add some." />
          ) : (
            <ul className="muscle-tiles" data-testid="region-list">
              {regions.map((region) => (
                <li key={region.id}>
                  <MuscleRegionTile group={group} region={region} allowedExerciseIds={allowedExerciseIdsByRegion?.get(region.id)} onSelect={onSelectRegion} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <VideoSection place={{ kind: 'muscle', id: group.id }} profile={profile} onSeeAll={onSeeVideos} />
        <div className="detail-card anatomy-card muscle-overview__image">
          <MuscleAnatomyDiagram muscleGroupId={group.id} />
        </div>
      </div>
    </div>
  );
}
