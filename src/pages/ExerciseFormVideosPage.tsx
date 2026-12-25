import { BackButton } from '../components/BackButton';
import { VideoSection } from '../components/videos/VideoSection';
import { getEquipmentNames } from '../constants/gymEquipment';
import type { LibraryExercise, MuscleGroup, MuscleRegion, Profile } from '../types/gym';

interface ExerciseFormVideosPageProps {
  profile: Profile;
  group: MuscleGroup;
  region: MuscleRegion;
  exercise: LibraryExercise;
  onBack: () => void;
  /** Opens the region of this variation in the Videos tab. */
  onSeeAll: () => void;
}

/** The shared videos of one exercise variation. */
export function ExerciseFormVideosPage({ profile, group, region, exercise, onBack, onSeeAll }: ExerciseFormVideosPageProps) {
  return (
    <div className="page page--wide form-videos" data-testid="form-videos-page">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label={exercise.name} onClick={onBack} />
      </nav>
      <header className="dashboard-header">
        <h1 className="page-title">Form videos</h1>
        <p className="eyebrow">
          {group.name} · {region.name}
        </p>
        <p className="form-videos__exercise" data-testid="form-videos-exercise">
          <strong>{exercise.name}</strong>
          <span className="muted"> · {getEquipmentNames(exercise.equipment).join(', ')}</span>
        </p>
      </header>
      <VideoSection place={{ kind: 'exercise', id: exercise.id }} profile={profile} onSeeAll={onSeeAll} />
    </div>
  );
}
