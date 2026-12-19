import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronRight, Clock, Search, Star, X } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { EmptyState } from '../components/EmptyState';
import { MuscleGroupCard } from '../components/workout/MuscleCards';
import { EXERCISES_BY_ID, EXERCISE_LIBRARY } from '../constants/exerciseLibrary';
import { MUSCLE_GROUPS, MUSCLE_GROUPS_BY_ID, isMuscleGroupId } from '../constants/muscleGroups';
import { useFavoriteExercises } from '../hooks/useFavoriteExercises';
import { useToast } from '../hooks/useToast';
import { Toast } from '../components/Toast';
import { errorMessage } from '../services/cloud/cloudErrors';
import type { ExerciseCategory, LibraryExercise, MuscleGroup, MuscleGroupId } from '../types/gym';
import { haptic } from '../utils/haptics';
import { filterExercises, isFiltering, readStoredFilters, storeFilters, type LibraryFilters } from '../utils/libraryFilters';
import { useRecentExercises } from '../utils/recentExercises';

interface ExerciseLibraryPageProps {
  /** Left out in the shared Profiles section: no favourites or recents, nothing saved. */
  profileId?: string;
  shared?: boolean;
  /** Only for sub-pages; the Exercises tab itself has no back button. */
  backLabel?: string;
  onBack?: () => void;
  onSelectMuscleGroup: (group: MuscleGroup) => void;
  onSelectExercise: (exercise: LibraryExercise) => void;
}

const CATEGORY_LABEL: Record<ExerciseCategory, string> = { MACHINE: 'Machines', ALTERNATIVE: 'Alternatives' };
const isKnownExercise = (id: string) => EXERCISES_BY_ID.has(id);

function ExerciseRow({
  exercise,
  isFavorite,
  onOpen,
  onToggleFavorite,
}: {
  exercise: LibraryExercise;
  isFavorite: boolean;
  onOpen: () => void;
  onToggleFavorite?: () => void;
}) {
  const group = MUSCLE_GROUPS_BY_ID[exercise.targets[0].muscleGroupId];
  return (
    <li className="library-row" data-testid="library-exercise">
      <button type="button" className="library-row__open" onClick={onOpen}>
        <span className="library-row__name">{exercise.name}</span>
        <span className="library-row__meta">
          {group.name} · {CATEGORY_LABEL[exercise.category]}
        </span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      {onToggleFavorite && (
      <button
        type="button"
        className={`icon-button library-row__favorite${isFavorite ? ' is-active' : ''}`}
        aria-pressed={isFavorite}
        aria-label={isFavorite ? `Remove ${exercise.name} from favourites` : `Add ${exercise.name} to favourites`}
        onClick={onToggleFavorite}
        data-testid="library-favorite-toggle"
      >
        <Star size={18} aria-hidden="true" fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
      )}
    </li>
  );
}

/**
 * The complete library (all eight groups), independent of any workout split selection.
 * Phase 9: search, muscle-group and category filters, favourites (synced per profile) and
 * recently viewed exercises (this device). Without a filter it shows the muscle-group cards.
 */
export function ExerciseLibraryPage({ profileId = '', shared = false, backLabel, onBack, onSelectMuscleGroup, onSelectExercise }: ExerciseLibraryPageProps) {
  const [storedFilters, setFilters] = useState<LibraryFilters>(() => readStoredFilters((value): value is MuscleGroupId => typeof value === 'string' && isMuscleGroupId(value)));
  const filters = shared ? { ...storedFilters, favoritesOnly: false } : storedFilters;
  const { favoriteIds: profileFavoriteIds, isFavorite, toggleFavorite } = useFavoriteExercises(profileId);
  const profileRecentIds = useRecentExercises(profileId, isKnownExercise);
  const favoriteIds = shared ? [] : profileFavoriteIds;
  const recentIds = shared ? [] : profileRecentIds;
  const { toast, showToast } = useToast();
  const searchId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => storeFilters(storedFilters), [storedFilters]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const results = useMemo(() => filterExercises(EXERCISE_LIBRARY, filters, favoriteSet), [filters, favoriteSet]);
  const filtering = isFiltering(filters);
  const favorites = favoriteIds.map((id) => EXERCISES_BY_ID.get(id)).filter((exercise): exercise is LibraryExercise => Boolean(exercise));
  const recent = recentIds.map((id) => EXERCISES_BY_ID.get(id)).filter((exercise): exercise is LibraryExercise => Boolean(exercise));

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
  const row = (exercise: LibraryExercise) => (
    <ExerciseRow key={exercise.id} exercise={exercise} isFavorite={isFavorite(exercise.id)} onOpen={() => onSelectExercise(exercise)} onToggleFavorite={shared ? undefined : () => void toggle(exercise)} />
  );

  return (
    <div className="page page--wide" data-testid="exercise-library">
      {backLabel && onBack && (
        <nav className="top-bar" aria-label="Page navigation">
          <BackButton label={backLabel} onClick={onBack} />
        </nav>
      )}
      <header className="library-header">
        <h1 className="page-title">Exercises</h1>
        {shared && <p className="library-header__note">Look up any exercise. Open a profile to track sets.</p>}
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
      </header>
      <div className={`library-search${searchOpen ? ' is-open' : ''}`} data-testid="library-search-panel">
        <label className="split-search library-filters__search" htmlFor={searchId}>
          <Search size={14} aria-hidden="true" />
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

      <section className="library-filters" aria-label="Filter exercises">
        <div className="library-filters__chips" role="group" aria-label="Muscle group">
          <button type="button" className={`chip-button${filters.muscleGroupId === null ? ' is-active' : ''}`} aria-pressed={filters.muscleGroupId === null} onClick={() => update({ muscleGroupId: null })} data-testid="library-muscle-all">
            All muscles
          </button>
          {MUSCLE_GROUPS.map((group) => (
            <button
              key={group.id}
              type="button"
              className={`chip-button${filters.muscleGroupId === group.id ? ' is-active' : ''}`}
              aria-pressed={filters.muscleGroupId === group.id}
              onClick={() => update({ muscleGroupId: filters.muscleGroupId === group.id ? null : group.id })}
              data-testid={`library-muscle-${group.id}`}
            >
              {group.name}
            </button>
          ))}
        </div>
        <div className="library-filters__row">
          <div className="segmented" role="group" aria-label="Category">
            {([null, 'MACHINE', 'ALTERNATIVE'] as const).map((category) => (
              <button
                key={category ?? 'all'}
                type="button"
                className={`segmented__option${filters.category === category ? ' is-active' : ''}`}
                aria-pressed={filters.category === category}
                onClick={() => update({ category })}
                data-testid={`library-category-${category ?? 'all'}`}
              >
                {category ? CATEGORY_LABEL[category] : 'All'}
              </button>
            ))}
          </div>
          {!shared && (
          <button
            type="button"
            className={`chip-button${filters.favoritesOnly ? ' is-active' : ''}`}
            aria-pressed={filters.favoritesOnly}
            onClick={() => update({ favoritesOnly: !filters.favoritesOnly })}
            data-testid="library-favorites-only"
          >
            <Star size={14} aria-hidden="true" fill={filters.favoritesOnly ? 'currentColor' : 'none'} /> Favourites
          </button>
          )}
        </div>
      </section>

      {filtering ? (
        <section aria-labelledby="library-results-heading">
          <h2 id="library-results-heading" className="section__title" aria-live="polite" data-testid="library-result-count">
            {results.length} {results.length === 1 ? 'exercise' : 'exercises'}
          </h2>
          {results.length === 0 ? (
            <EmptyState
              icon={<Search size={28} aria-hidden="true" />}
              title={filters.favoritesOnly && favoriteIds.length === 0 ? 'No favourites yet' : 'No matching exercises'}
              message={filters.favoritesOnly && favoriteIds.length === 0 ? 'Tap the star on any exercise to add it here.' : 'Try another muscle group, category or search.'}
            />
          ) : (
            <ul className="library-list" data-testid="library-results">
              {results.map(row)}
            </ul>
          )}
          <button type="button" className="link-button" onClick={() => setFilters({ query: '', muscleGroupId: null, category: null, favoritesOnly: false })} data-testid="library-clear">
            Clear filters
          </button>
        </section>
      ) : (
        <>
          {favorites.length > 0 && (
            <section aria-labelledby="library-favorites-heading" data-testid="library-favorites">
              <h2 id="library-favorites-heading" className="section__title">
                <Star size={16} aria-hidden="true" /> Favourites
              </h2>
              <ul className="library-list">{favorites.map(row)}</ul>
            </section>
          )}
          {recent.length > 0 && (
            <section aria-labelledby="library-recent-heading" data-testid="library-recent">
              <h2 id="library-recent-heading" className="section__title">
                <Clock size={16} aria-hidden="true" /> Recently viewed
              </h2>
              <ul className="library-list">{recent.map(row)}</ul>
            </section>
          )}
          <section aria-labelledby="library-groups-heading">
            <h2 id="library-groups-heading" className="section__title">
              Browse by muscle group
            </h2>
            <ul className="card-list">
              {MUSCLE_GROUPS.map((group) => (
                <li key={group.id}>
                  <MuscleGroupCard group={group} onSelect={shared ? (picked) => update({ muscleGroupId: picked.id }) : onSelectMuscleGroup} />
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
