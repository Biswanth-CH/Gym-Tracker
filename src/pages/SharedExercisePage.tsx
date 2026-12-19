import { AlertTriangle, ListChecks, Target, Timer, Wrench } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { useRestTimer } from '../components/restTimer/RestTimerProvider';
import { CardStack } from '../components/ui/CardStack';
import { DIFFICULTY_LABEL, formatRecommendation } from '../components/workout/ExerciseCard';
import { ExerciseMediaViewer } from '../components/workout/ExerciseMediaViewer';
import { MuscleAnatomyDiagram } from '../components/workout/MuscleAnatomyDiagram';
import { getEquipmentNames } from '../constants/gymEquipment';
import { MUSCLE_GROUPS_BY_ID, getMuscleRegion } from '../constants/muscleGroups';
import type { LibraryExercise } from '../types/gym';

interface SharedExercisePageProps {
  exercise: LibraryExercise;
  onBack: () => void;
}

/**
 * Read-only exercise reference for the shared Profiles section: how it looks, what it works and
 * how to do it. No set tracker, PR or favourites, because nothing here belongs to a profile.
 */
export function SharedExercisePage({ exercise, onBack }: SharedExercisePageProps) {
  const restTimer = useRestTimer();
  const target = exercise.targets[0];
  const group = MUSCLE_GROUPS_BY_ID[target.muscleGroupId];
  const region = getMuscleRegion(target.regionId);

  return (
    <div className="page page--wide page--exercise" data-testid="shared-exercise">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label="Exercises" onClick={onBack} />
      </nav>
      <header className="exercise-header">
        <p className="eyebrow">
          {group.name}
          {region ? ` · ${region.name}` : ''}
        </p>
        <div className="exercise-heading-row">
          <h1 className="page-title">{exercise.name}</h1>
          <div className="exercise-actions">
            <button type="button" className="button button--ghost button--compact" onClick={restTimer.open} data-testid="open-rest-timer">
              <Timer size={14} aria-hidden="true" /> Rest timer
            </button>
          </div>
        </div>
      </header>

      <ExerciseMediaViewer exercise={exercise} />

      {region && (
        <section className="detail-card target-visual" aria-labelledby="shared-target-heading">
          <h2 id="shared-target-heading" className="detail-card__title">
            <Target size={16} aria-hidden="true" /> Target muscles
          </h2>
          <p className="exercise-header__target">
            Targets <strong>{region.name}</strong> ({region.anatomicalName})
          </p>
          <MuscleAnatomyDiagram muscleGroupId={group.id} regionId={region.id} size="sm" />
        </section>
      )}

      <CardStack
        ariaLabel="Exercise details"
        initialOpenId="steps"
        cards={[
          {
            id: 'steps',
            title: 'How to do it',
            icon: <ListChecks size={16} aria-hidden="true" />,
            content: (
              <ol className="steps">
                {exercise.instructions.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ),
          },
          {
            id: 'mistakes',
            title: 'Common mistakes',
            icon: <AlertTriangle size={16} aria-hidden="true" />,
            content: (
              <ul className="mistakes">
                {exercise.commonMistakes.map((mistake) => (
                  <li key={mistake}>{mistake}</li>
                ))}
              </ul>
            ),
          },
          {
            id: 'details',
            title: 'Equipment & details',
            icon: <Wrench size={16} aria-hidden="true" />,
            content: (
              <dl className="target-card__list">
                <div>
                  <dt>Equipment</dt>
                  <dd>{getEquipmentNames(exercise.equipment).join(', ')}</dd>
                </div>
                <div>
                  <dt>Primary</dt>
                  <dd>{exercise.primaryMuscles.join(', ')}</dd>
                </div>
                {exercise.secondaryMuscles.length > 0 && (
                  <div>
                    <dt>Also targets</dt>
                    <dd>{exercise.secondaryMuscles.join(', ')}</dd>
                  </div>
                )}
                <div>
                  <dt>Difficulty</dt>
                  <dd>
                    <span className={`pill pill--difficulty pill--${exercise.difficulty.toLowerCase()}`}>{DIFFICULTY_LABEL[exercise.difficulty]}</span>
                  </dd>
                </div>
                <div>
                  <dt>Suggested</dt>
                  <dd>
                    {formatRecommendation(exercise)} {exercise.measure === 'SECONDS' ? '' : 'reps'}
                  </dd>
                </div>
              </dl>
            ),
          },
        ]}
      />
      <p className="disclaimer">Open a profile to track sets and personal records.</p>
    </div>
  );
}
