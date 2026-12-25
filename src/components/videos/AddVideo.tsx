import { useEffect, useId, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { getExercisesForRegion } from '../../constants/exerciseLibrary';
import { MUSCLE_GROUPS } from '../../constants/muscleGroups';
import { useProblem } from '../../hooks/useProblem';
import { useSave } from '../../hooks/useSave';
import { errorMessage } from '../../services/cloud/cloudErrors';
import { NEEDS_UPDATE } from '../../services/cloud/formVideoService';
import type { ExerciseFormVideo, ExerciseFormVideoInput, FormVideoPlatform, VideoPlace } from '../../types/gym';
import { FORM_VIDEO_PLATFORMS, VIDEO_NAME_MAX_LENGTH, detectVideoPlatform, parseVideoUrl, validateVideoName } from '../../utils/formVideoLinks';
import { namesOf } from '../../utils/videoPlaces';
import { Modal } from '../Modal';
import { FieldError } from '../ui/FieldError';
import { SaveButton } from '../ui/SaveButton';
import { Select } from '../ui/Select';
import { PLATFORM_LABEL } from './platforms';

const OVERALL = 'overall';

/** The steps taken so far. `overall` ends them: the video is about everything above it. */
interface Path {
  muscle?: string;
  region?: string;
  exercise?: string;
}

function pathFrom(place: VideoPlace | null): Path {
  const names = place && namesOf(place);
  return names ? { muscle: names.group.id, region: names.region?.id, exercise: names.exercise?.id } : {};
}

/** The place the steps lead to, once they are complete. */
function placeFrom({ muscle, region, exercise }: Path): VideoPlace | null {
  if (!muscle || !region) return null;
  if (region === OVERALL) return { kind: 'muscle', id: muscle };
  if (!exercise) return null;
  return exercise === OVERALL ? { kind: 'region', id: region } : { kind: 'exercise', id: exercise };
}

interface AddVideoProps {
  isOpen: boolean;
  /** Opened from a muscle group, region or variation: those steps are already taken. */
  start: VideoPlace | null;
  /** False until the database can keep videos for muscle groups and regions. */
  supportsGroups: boolean;
  onClose: () => void;
  onAdd: (place: VideoPlace, input: ExerciseFormVideoInput) => Promise<void>;
  onAdded: () => void;
}

/** Muscle group, then a region, then a variation, or "Overall" at any of them. The link and its name come last. */
export function AddVideo({ isOpen, start, supportsGroups, onClose, onAdd, onAdded }: AddVideoProps) {
  const [path, setPath] = useState<Path>({});
  useEffect(() => {
    if (isOpen) setPath(pathFrom(start));
  }, [isOpen, start]);

  const group = MUSCLE_GROUPS.find((candidate) => candidate.id === path.muscle);
  const region = group?.regions.find((candidate) => candidate.id === path.region);
  const exercises = region ? getExercisesForRegion(region.id) : [];
  const place = placeFrom(path);

  // Each word of the path goes back to the step it was chosen in.
  const taken: { key: string; label: string; back: Path }[] = [];
  if (group) taken.push({ key: 'muscle', label: group.name, back: {} });
  if (group && path.region) taken.push({ key: 'region', label: region?.name ?? 'Overall', back: { muscle: path.muscle } });
  if (region && path.exercise) {
    const exercise = exercises.find((candidate) => candidate.id === path.exercise);
    taken.push({ key: 'exercise', label: exercise?.name ?? 'Overall', back: { muscle: path.muscle, region: path.region } });
  }

  const overall = { id: OVERALL, name: 'Overall' };
  const step = !group
    ? { title: 'Muscle group', options: MUSCLE_GROUPS, pick: (id: string) => setPath({ muscle: id }) }
    : !path.region
      ? { title: 'Target region', options: [overall, ...group.regions], pick: (id: string) => setPath({ muscle: group.id, region: id }) }
      : { title: 'Variation', options: [overall, ...exercises], pick: (id: string) => setPath({ muscle: group.id, region: path.region, exercise: id }) };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add video" placement="top">
      {taken.length > 0 && (
        <nav className="video-path" aria-label="Where the video belongs">
          {taken.map(({ key, label, back }, index) => (
            <span key={key} className="video-path__step">
              {index > 0 && <ChevronRight size={16} aria-hidden="true" />}
              <button type="button" className="chip-button" onClick={() => setPath(back)} aria-label={`${label}. Change`} data-testid={`video-path-${key}`}>
                {label}
              </button>
            </span>
          ))}
        </nav>
      )}
      {place ? (
        <VideoForm key={`${place.kind}:${place.id}`} video={null} onCancel={onClose} onSave={(input) => onAdd(place, input)} onSaved={onAdded} />
      ) : (
        <div key={step.title} className="video-step">
          <h3 className="video-step__title">{step.title}</h3>
          <ul className="filter-options">
            {step.options.map(({ id, name }) => {
              const blocked = id === OVERALL && !supportsGroups;
              return (
                <li key={id}>
                  <button type="button" className="filter-option row-light" onClick={() => step.pick(id)} disabled={blocked} data-testid={`video-step-${id}`}>
                    <span>
                      {name}
                      {blocked && <small className="video-step__note">{NEEDS_UPDATE}</small>}
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Modal>
  );
}

interface EditVideoProps {
  video: ExerciseFormVideo | null;
  onClose: () => void;
  onSave: (video: ExerciseFormVideo, input: ExerciseFormVideoInput) => Promise<void>;
  onSaved: () => void;
}

/** Changes the link or name of a video this account added. */
export function EditVideo({ video, onClose, onSave, onSaved }: EditVideoProps) {
  // Kept while the dialog closes, so it doesn't empty in sight.
  const [last, setLast] = useState(video);
  if (video && video !== last) setLast(video);
  return (
    <Modal isOpen={video !== null} onClose={onClose} title="Edit video" description="This changes it for everyone." placement="top">
      {last && <VideoForm key={last.id} video={last} onCancel={onClose} onSave={(input) => onSave(last, input)} onSaved={onSaved} />}
    </Modal>
  );
}

function VideoForm({ video, onCancel, onSave, onSaved }: { video: ExerciseFormVideo | null; onCancel: () => void; onSave: (input: ExerciseFormVideoInput) => Promise<void>; onSaved: () => void }) {
  const id = useId();
  const [videoUrl, setVideoUrl] = useState(video?.videoUrl ?? '');
  const [videoName, setVideoName] = useState(video?.videoName ?? '');
  /** Follows the link until someone chooses it by hand. */
  const [chosen, setChosen] = useState<FormVideoPlatform | null>(video?.platform ?? null);
  const detected = detectVideoPlatform(videoUrl);
  const platform = chosen ?? detected ?? 'YOUTUBE';
  const problem = useProblem<'name' | 'url' | 'form'>();
  const { state, busy, run } = useSave();

  const submit = async () => {
    if (busy) return;
    const parsed = parseVideoUrl(videoUrl);
    if (!parsed.ok) return problem.show('url', parsed.error);
    const wrongName = validateVideoName(videoName);
    if (wrongName) return problem.show('name', wrongName);
    problem.clear();
    try {
      await run(() => onSave({ videoName: videoName.trim(), videoUrl: parsed.url, platform }), onSaved);
    } catch (error) {
      problem.show('form', errorMessage(error, 'Could not save the video.'));
    }
  };

  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="field">
        <label className="field__label" htmlFor={`${id}-url`} data-required>
          YouTube or Instagram link
        </label>
        <input
          id={`${id}-url`}
          className="field__input"
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          required
          value={videoUrl}
          onChange={(event) => {
            setVideoUrl(event.target.value);
            problem.clear();
          }}
          {...problem.input('url')}
          data-autofocus
          data-testid="form-video-url"
        />
        <FieldError problem={problem} at="url" testId="form-video-error" />
        {detected && detected !== 'OTHER' && (
          <span className="photo-picker__hint">
            <Check size={16} aria-hidden="true" /> {PLATFORM_LABEL[detected]} link
          </span>
        )}
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-name`} data-required>
          Name
        </label>
        <input
          id={`${id}-name`}
          className="field__input"
          value={videoName}
          maxLength={VIDEO_NAME_MAX_LENGTH}
          required
          onChange={(event) => {
            setVideoName(event.target.value);
            problem.clear();
          }}
          {...problem.input('name')}
          data-testid="form-video-name"
        />
        <FieldError problem={problem} at="name" testId="form-video-error" />
      </div>
      <div className="field">
        <label id={`${id}-platform-label`} className="field__label" htmlFor={`${id}-platform`}>
          Platform
        </label>
        <Select id={`${id}-platform`} labelId={`${id}-platform-label`} options={FORM_VIDEO_PLATFORMS} value={platform} onChange={setChosen} testId="form-video-platform" />
      </div>
      <FieldError problem={problem} at="form" testId="form-video-error" />
      <div className="modal__actions">
        <button type="button" className="button button--ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <SaveButton state={state} testId="form-video-save" />
      </div>
    </form>
  );
}
