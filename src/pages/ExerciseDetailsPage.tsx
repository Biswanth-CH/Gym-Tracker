import { useState, useEffect } from 'react';
import { PageArt } from '../components/art/CardArt';
import { celebrate } from '../utils/celebrate';
import { AlertTriangle, Dumbbell, Eye, ListChecks, Star, Target, Timer, Trophy, Video, Wrench } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { Modal } from '../components/Modal';
import { Toast } from '../components/Toast';
import { DIFFICULTY_LABEL, formatRecommendation } from '../components/workout/ExerciseCard';
import { ExerciseMediaViewer } from '../components/workout/ExerciseMediaViewer';
import { MuscleAnatomyDiagram } from '../components/workout/MuscleAnatomyDiagram';
import { PersonalRecordPanel } from '../components/workout/PersonalRecordPanel';
import { SetTracker } from '../components/workout/SetTracker';
import { useRestTimer } from '../components/restTimer/RestTimerProvider';
import { CardStack } from '../components/ui/CardStack';
import { InfoCarousel } from '../components/ui/InfoCarousel';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { useVideos } from '../hooks/useVideos';
import { EXERCISES_BY_ID } from '../constants/exerciseLibrary';
import { useFavoriteExercises } from '../hooks/useFavoriteExercises';
import { haptic } from '../utils/haptics';
import { recordRecentExercise } from '../utils/recentExercises';
import { TodayVariationToggle } from '../components/workout/TodayVariationToggle';
import { getEquipmentNames } from '../constants/gymEquipment';
import { useDailyTracker, useExerciseSelections, usePersonalRecord, useSetTemplate } from '../hooks/useCloud';
import { useToast } from '../hooks/useToast';
import { useToday } from '../hooks/useToday';
import { errorMessage } from '../services/cloud/cloudErrors';
import type { LibraryExercise, MuscleGroup, MuscleRegion, PersonalRecord, Profile } from '../types/gym';
import { formatNumber, unitLabel, weightFieldLabel } from '../utils/workoutUtils';

interface ExerciseDetailsPageProps {
  profile: Profile;
  group: MuscleGroup;
  region: MuscleRegion;
  exercise: LibraryExercise;
  onBack: () => void;
  /** Opens this variation's Form reference videos page. */
  onOpenForm: () => void;
}

/** Short form for the header button: "Add PR", "PR 60 kg" or "PR 12 reps". */
function prShortLabel(exercise: LibraryExercise, record: PersonalRecord | null): string {
  if (!record) return 'Add PR';
  if (weightFieldLabel(exercise) && record.weight !== null) return `PR ${formatNumber(record.weight)} ${unitLabel(record.unit)}`;
  return exercise.measure === 'SECONDS' ? `PR ${record.reps}s` : `PR ${record.reps} reps`;
}

function prButtonLabel(exercise: LibraryExercise, record: PersonalRecord | null): string {
  if (!record) return 'Add PR';
  const amount = exercise.measure === 'SECONDS' ? `${record.reps}s` : `${record.reps} reps`;
  if (weightFieldLabel(exercise) && record.weight !== null) {
    return `PR: ${formatNumber(record.weight)} ${unitLabel(record.unit)} × ${amount}`;
  }
  return `PR: ${amount}`;
}

export function ExerciseDetailsPage({ profile, group, region, exercise, onBack, onOpenForm }: ExerciseDetailsPageProps) {
  const todayKey = useToday();
  const { toast, showToast } = useToast();
  const { isSelected, select, deselect } = useExerciseSelections(profile.id);
  const { template, save: savePlan } = useSetTemplate(profile.id, exercise.id);
  const { completed, setCompleted } = useDailyTracker(profile.id, exercise.id, todayKey);
  const { record, save: saveRecord, remove: removeRecord } = usePersonalRecord(profile.id, exercise.id);
  const [toggling, setToggling] = useState(false);
  const [prRequest, setPrRequest] = useState(0);
  const selectedToday = isSelected(exercise.id, todayKey);
  const { isFavorite, toggleFavorite } = useFavoriteExercises(profile.id);
  const favorite = isFavorite(exercise.id);
  const restTimer = useRestTimer();
  const { videos: formVideos } = useVideos({ place: { kind: 'exercise', id: exercise.id }, profileId: profile.id });
  const formVideoCount = formVideos.length;

  // Phase 9: remember this exercise in the profile's "Recently viewed" list (this device).
  useEffect(() => recordRecentExercise(profile.id, exercise.id, (id) => EXERCISES_BY_ID.has(id)), [profile.id, exercise.id]);

  const toggleFavoriteExercise = async () => {
    haptic('tap');
    try {
      await toggleFavorite(exercise.id);
      showToast(favorite ? 'Removed from favourites' : 'Added to favourites', favorite ? 'info' : 'success');
    } catch (error) {
      showToast(errorMessage(error, 'Could not update favourites.'), 'error');
    }
  };
  const needsWeight = exercise.loadType === 'WEIGHTED' || exercise.loadType === 'ASSISTED';

  const toggleToday = async () => {
    setToggling(true);
    try {
      if (selectedToday) {
        await deselect(exercise.id, todayKey);
        showToast('Removed from today’s workout', 'info');
      } else {
        await select(exercise.id, todayKey);
        celebrate('party', document.querySelector('[data-testid="today-toggle"]'));
        showToast('Added to today’s workout');
      }
    } catch (error) {
      showToast(errorMessage(error, 'Could not update today’s workout.'), 'error');
    } finally {
      setToggling(false);
    }
  };

  const [showTargets, setShowTargets] = useState(false);

  const targetCard = (
    <section className="detail-card target-visual" aria-labelledby="target-visual-heading" data-testid="target-diagram">
      <h2 id="target-visual-heading" className="detail-card__title">
        <Target size={16} aria-hidden="true" /> Target muscles
      </h2>
      <p className="exercise-header__target">
        Targets <strong>{region.name}</strong> ({region.anatomicalName})
      </p>
      <MuscleAnatomyDiagram muscleGroupId={group.id} regionId={region.id} size="sm" />
      <p className="target-visual__legend">
        <span className="target-visual__swatch target-visual__swatch--active" aria-hidden="true" /> {region.name}
        <span className="target-visual__swatch target-visual__swatch--group" aria-hidden="true" /> Rest of {group.name.toLowerCase()}
      </p>
      <button type="button" className="button button--ghost button--compact card-bottom-action" onClick={() => setShowTargets(true)} data-testid="view-target-muscles">
        <Eye size={16} aria-hidden="true" /> View
      </button>
    </section>
  );

  const formCard = (
    <section className="detail-card form-card" aria-labelledby="form-card-heading">
      <h2 id="form-card-heading" className="detail-card__title">
        <Video size={16} aria-hidden="true" /> Form videos
      </h2>
      <p className="form-card__text">
        <AnimatedNumber value={String(formVideoCount)} className="form-card__count" /> shared {formVideoCount === 1 ? 'video' : 'videos'} for this variation.
      </p>
      <button type="button" className="button button--primary button--compact card-bottom-action" onClick={onOpenForm} data-testid="open-form-videos">
        <Video size={16} aria-hidden="true" /> Open form videos
      </button>
    </section>
  );

  const prCard = (
    <PersonalRecordPanel
      exercise={exercise}
      record={record}
      onSave={(input) => saveRecord(input, exercise.measure, needsWeight)}
      onDelete={removeRecord}
      onToast={showToast}
      openRequest={prRequest}
    />
  );

  return (
    <div className="page page--wide page--exercise">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label={region.name} onClick={onBack} />
      </nav>

      <header className="exercise-header">
        <PageArt kind={exercise.category === 'MACHINE' ? 'stack' : 'dumbbell'} />
        <div className="exercise-heading-row">
          <div>
            <h1 className="page-title">{exercise.name}</h1>
            <p className="eyebrow">
              {group.name} · {region.name}
            </p>
          </div>
          <div className="exercise-actions">
            <button
              type="button"
              className={`icon-button exercise-favorite${favorite ? ' is-active' : ''}`}
              aria-pressed={favorite}
              aria-label={favorite ? `Remove ${exercise.name} from favourites` : `Add ${exercise.name} to favourites`}
              title={favorite ? 'Remove from favourites' : 'Add to favourites'}
              onClick={() => void toggleFavoriteExercise()}
              data-testid="exercise-favorite"
            >
              <Star size={20} aria-hidden="true" fill={favorite ? 'currentColor' : 'none'} />
            </button>
            <button type="button" className="button button--ghost button--compact" onClick={restTimer.open} data-testid="open-rest-timer">
              <Timer size={16} aria-hidden="true" /> Rest timer
            </button>
            <button
              type="button"
              className={`button button--compact exercise-pr-button${record ? ' has-record' : ' button--ghost'}`}
              onClick={() => setPrRequest((count) => count + 1)}
              aria-label={record ? `${prButtonLabel(exercise, record)}. Edit personal record` : 'Add personal record'}
              data-testid="open-pr"
            >
              <Trophy size={16} aria-hidden="true" /> {prShortLabel(exercise, record)}
            </button>
          </div>
        </div>
      </header>

      {/* Phase 10: Today's Variation sits right under the image; the Start / Peak pose controls follow it. */}
      <ExerciseMediaViewer
        exercise={exercise}
        belowFrame={<TodayVariationToggle selected={selectedToday} busy={toggling} onToggle={() => void toggleToday()} />}
      />

      <InfoCarousel
        ariaLabel="Exercise information"
        initialId="pr"
        cards={[
          { id: 'target', label: 'Target muscles', content: targetCard },
          { id: 'pr', label: prButtonLabel(exercise, record), content: prCard },
          { id: 'form', label: 'Form videos', content: formCard },
        ]}
      />

      <CardStack
        ariaLabel="Exercise details"
        initialOpenId="tracker"
        cards={[
          {
            id: 'tracker',
            title: 'Set Tracker',
            icon: <Dumbbell size={16} aria-hidden="true" />,
            content: (
              <SetTracker
                exercise={exercise}
                template={template}
                completed={completed}
                record={record}
                onSavePlan={(plan) => savePlan(plan, exercise.measure)}
                onSetCompleted={setCompleted}
                onAcceptPr={async (candidate) => {
                  await saveRecord(
                    { recordDate: todayKey, weight: candidate.weight, unit: candidate.unit, reps: candidate.reps, sets: null, notes: record?.notes ?? null },
                    exercise.measure,
                    needsWeight,
                  );
                  showToast('Personal record updated');
                }}
                onToast={showToast}
              />
            ),
          },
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
              <>
                <dl className="target-card__list">
                  <div>
                    <dt>Equipment</dt>
                    <dd data-testid="equipment">{getEquipmentNames(exercise.equipment).join(', ')}</dd>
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
                    <dd data-testid="recommended">
                      {formatRecommendation(exercise)} {exercise.measure === 'SECONDS' ? '' : 'reps'} <span className="muted">(general starting point)</span>
                    </dd>
                  </div>
                </dl>
                {exercise.setupNote && (
                  <p className="info-note info-note--inline">
                    <Wrench size={16} aria-hidden="true" />
                    <span>{exercise.setupNote}</span>
                  </p>
                )}
              </>
            ),
          },
        ]}
      />

      <p className="disclaimer" data-testid="safety-text">Choose weights you can control with good form.</p>
      <Modal isOpen={showTargets} title="Target muscles" description={`${region.name} (${region.anatomicalName})`} onClose={() => setShowTargets(false)} placement="sheet">
        <div className="target-view" data-testid="target-muscles-view">
          <MuscleAnatomyDiagram muscleGroupId={group.id} regionId={region.id} size="lg" />
          <p className="target-visual__legend">
            <span className="target-visual__swatch target-visual__swatch--active" aria-hidden="true" /> {region.name}
            <span className="target-visual__swatch target-visual__swatch--group" aria-hidden="true" /> Rest of {group.name.toLowerCase()}
          </p>
        </div>
      </Modal>
      <Toast toast={toast} />
    </div>
  );
}
