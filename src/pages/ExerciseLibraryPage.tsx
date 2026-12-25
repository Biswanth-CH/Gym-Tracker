import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CardArt } from '../components/art/CardArt';
import { ChevronRight, Dumbbell, Search, Star, X } from 'lucide-react';
import { getExerciseImages } from '../constants/exerciseMedia';
import { BackButton } from '../components/BackButton';
import { EmptyState } from '../components/EmptyState';
import { MuscleGroupTile } from '../components/workout/MuscleTile';
import { LibraryFilterBar } from '../components/workout/LibraryFilterBar';
import { EXERCISES_BY_ID, EXERCISE_LIBRARY } from '../constants/exerciseLibrary';
import { MUSCLE_GROUPS, MUSCLE_GROUPS_BY_ID } from '../constants/muscleGroups';
import { useFavoriteExercises } from '../hooks/useFavoriteExercises';
import { useLatest } from '../hooks/useLatest';
import { useSettled } from '../hooks/useSettled';
import { useToast } from '../hooks/useToast';
import { Toast } from '../components/Toast';
import { TabHeader } from '../components/TabHeader';
import { errorMessage } from '../services/cloud/cloudErrors';
import type { ExerciseCategory, LibraryExercise, MuscleGroup } from '../types/gym';
import { haptic } from '../utils/haptics';
import { EMPTY_LIBRARY_FILTERS, filterExercises, isFiltering, type LibraryFilters } from '../utils/libraryFilters';

interface ExerciseLibraryPageProps {
  /** Left out in the shared Profiles section: no favourites or recents, nothing saved. */
  profileId?: string;
  shared?: boolean;
  /** Only for sub-pages; the Exercises tab itself has no back button. */
  backLabel?: string;
  onBack?: () => void;
  onSelectMuscleGroup: (group: MuscleGroup) => void;
  onSelectExercise: (exercise: LibraryExercise) => void;
  /** favorites: the full-page list of this profile's favourite exercises. */
  view?: 'all' | 'favorites';
}

const NONE: string[] = [];
const CATEGORY_LABEL: Record<ExerciseCategory, string> = { MACHINE: 'Machines', ALTERNATIVE: 'Alternatives' };

const ExerciseRow = memo(function ExerciseRow({
  exercise,
  isFavorite,
  onOpen,
  onToggleFavorite,
}: {
  exercise: LibraryExercise;
  isFavorite: boolean;
  onOpen: (exercise: LibraryExercise) => void;
  onToggleFavorite?: (exercise: LibraryExercise) => void;
}) {
  const group = MUSCLE_GROUPS_BY_ID[exercise.targets[0].muscleGroupId];
  const images = getExerciseImages(exercise.media);
  const thumbnail = images[images.length - 1];
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <li className="library-row thing" data-testid="library-exercise">
      <CardArt kind={exercise.category === 'MACHINE' ? 'stack' : 'dumbbell'} />
      <button type="button" className="library-row__open row-light" onClick={() => onOpen(exercise)}>
        <span className="library-row__thumb" aria-hidden="true">
          {thumbnail && !imageFailed ? (
            <img src={thumbnail.url} alt="" width={56} height={56} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} />
          ) : (
            <Dumbbell size={20} />
          )}
        </span>
        <span className="library-row__name">{exercise.name}</span>
        <span className="library-row__meta">
          {group.name} · {CATEGORY_LABEL[exercise.category]}
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </button>
      {onToggleFavorite && (
      <button
        type="button"
        className={`icon-button library-row__favorite${isFavorite ? ' is-active' : ''}`}
        aria-pressed={isFavorite}
        aria-label={isFavorite ? `Remove ${exercise.name} from favourites` : `Add ${exercise.name} to favourites`}
        onClick={() => onToggleFavorite(exercise)}
        data-testid="library-favorite-toggle"
      >
        <Star size={20} aria-hidden="true" fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
      )}
    </li>
  );
});

/**
 * The complete library (all eight groups), independent of any workout split selection.
 * Phase 9: search, muscle-group and category filters, favourites (synced per profile) and
 * recently viewed exercises (this device). Without a filter it shows the muscle-group cards.
 */
export function ExerciseLibraryPage({ profileId = '', shared = false, backLabel, onBack, onSelectMuscleGroup, onSelectExercise, view = 'all' }: ExerciseLibraryPageProps) {
  // Every visit starts on the defaults: all muscle groups, all equipment, favourites off.
  const [storedFilters, setFilters] = useState<LibraryFilters>(EMPTY_LIBRARY_FILTERS);
  const filters: LibraryFilters = shared ? { ...storedFilters, favoritesOnly: false } : storedFilters;
  const { favoriteIds: profileFavoriteIds, isFavorite, toggleFavorite } = useFavoriteExercises(profileId);
  const favoriteIds = shared ? NONE : profileFavoriteIds;
  const { toast, showToast } = useToast();
  const searchId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);


  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const typed = useSettled(filters.query);
  const query = filters.query === '' ? '' : typed; // clearing the search is instant
  const { muscleGroupId, category, equipmentId, favoritesOnly } = filters;
  const applied = useMemo(() => ({ query, muscleGroupId, category, equipmentId, favoritesOnly }), [query, muscleGroupId, category, equipmentId, favoritesOnly]);
  const results = useMemo(() => filterExercises(EXERCISE_LIBRARY, applied, favoriteSet), [applied, favoriteSet]);
  const filtering = isFiltering(applied);
  const favorites = favoriteIds.map((id) => EXERCISES_BY_ID.get(id)).filter((exercise): exercise is LibraryExercise => Boolean(exercise));

  const update = (patch: Partial<LibraryFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const toggle = async (exercise: LibraryExercise) => {
    haptic('tap');
    const wasFavorite = isFavorite(exercise.id);
    try {
      await toggleFavorite(exercise.id);
      showToast(wasFavorite ? `Removed ${exercise.name} from favourites` : `Added ${exercise.name} to favourites`, wasFavorite ? 'info' : 'success');
    } catch (error) {
      showToast(errorMessage(error, 'Could not update favourites.'), 'error');
    }
  };
  const open = useLatest(onSelectExercise);
  const star = useLatest((exercise: LibraryExercise) => void toggle(exercise));
  const row = (exercise: LibraryExercise) => (
    <ExerciseRow key={exercise.id} exercise={exercise} isFavorite={isFavorite(exercise.id)} onOpen={open} onToggleFavorite={shared ? undefined : star} />
  );

  if (view === 'favorites') {
    return (
      <div className="page page--wide" data-testid="library-favorites-page">
        {backLabel && onBack && (
          <nav className="top-bar" aria-label="Page navigation">
            <BackButton label={backLabel} onClick={onBack} />
          </nav>
        )}
        <header className="dashboard-header">
          <h1 className="page-title">Favourites</h1>
        </header>
        {favorites.length === 0 ? (
          <EmptyState icon={<Star size={28} aria-hidden="true" />} title="No favourites yet" message="Tap the star on any exercise to save it here." />
        ) : (
          <ul className="library-list" data-testid="library-favorites-list">
            {favorites.map(row)}
          </ul>
        )}
        <Toast toast={toast} />
      </div>
    );
  }

  return (
    <div className="page page--wide" data-testid="exercise-library">
      {backLabel && onBack && (
        <nav className="top-bar" aria-label="Page navigation">
          <BackButton label={backLabel} onClick={onBack} />
        </nav>
      )}
      <TabHeader title="Exercises">
        <button
          type="button"
          className={`icon-button library-header__search${searchOpen ? ' is-active' : ''}`}
          aria-expanded={searchOpen}
          aria-controls={searchId}
          aria-label={searchOpen ? 'Close search' : 'Search exercises'}
          onClick={() => {
            if (searchOpen) update({ query: '' });
            setSearchOpen((open) => !open);
          }}
          data-testid="library-search-toggle"
        >
          {searchOpen ? <X size={20} aria-hidden="true" /> : <Search size={20} aria-hidden="true" />}
        </button>
      </TabHeader>
      {shared && <p className="library-header__note">Look up any exercise. Open a profile to track sets.</p>}
      <div className={`library-search${searchOpen ? ' is-open' : ''}`} data-testid="library-search-panel">
        <label className="split-search library-filters__search" htmlFor={searchId}>
          <Search size={16} aria-hidden="true" />
          <span className="visually-hidden">Search exercises by name</span>
          <input
            id={searchId}
            ref={searchRef}
            type="search"
            placeholder={`Search ${EXERCISE_LIBRARY.length} exercises by name`}
            value={filters.query}
            tabIndex={searchOpen ? 0 : -1}
            onChange={(event) => update({ query: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                update({ query: '' });
                setSearchOpen(false);
              }
            }}
            data-testid="library-search"
          />
        </label>
      </div>

      <LibraryFilterBar filters={filters} onChange={update} showFavorites={!shared} />

      {filtering ? (
        <section aria-labelledby="library-results-heading">
          <h2 id="library-results-heading" className="section__title" aria-live="polite" data-testid="library-result-count">
            {results.length} {results.length === 1 ? 'exercise' : 'exercises'}
          </h2>
          {results.length === 0 ? (
            <EmptyState
              icon={<Search size={28} aria-hidden="true" />}
              title={filters.favoritesOnly && favoriteIds.length === 0 ? 'No favourites yet' : 'No matching exercises'}
              message={filters.favoritesOnly && favoriteIds.length === 0 ? 'Tap the star on any exercise to add it here.' : 'Try another muscle group, equipment or search.'}
            />
          ) : (
            <ul className="library-list" data-testid="library-results">
              {results.map(row)}
            </ul>
          )}
          <button type="button" className="link-button" onClick={() => setFilters({ query: '', muscleGroupId: null, category: null, equipmentId: null, favoritesOnly: false })} data-testid="library-clear">
            Clear filters
          </button>
        </section>
      ) : (
        <>
          <section aria-labelledby="library-groups-heading">
            <h2 id="library-groups-heading" className="section__title">
              Browse by muscle group
            </h2>
            <ul className="muscle-tiles">
              {MUSCLE_GROUPS.map((group) => (
                <li key={group.id}>
                  <MuscleGroupTile group={group} onSelect={shared ? (picked) => update({ muscleGroupId: picked.id }) : onSelectMuscleGroup} />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <Toast toast={toast} />
    </div>
  );
}
