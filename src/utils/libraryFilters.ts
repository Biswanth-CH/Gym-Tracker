import type { ExerciseCategory, LibraryExercise, MuscleGroupId } from '../types/gym';

/** Exercise library filters (Phase 9). Pure so they are unit-tested. */
export interface LibraryFilters {
  query: string;
  /** null = all muscle groups. */
  muscleGroupId: MuscleGroupId | null;
  /** null = machines and alternatives. */
  category: ExerciseCategory | null;
  /** null = any equipment; otherwise one piece of gym equipment (id from gymEquipment.ts). */
  equipmentId?: string | null;
  favoritesOnly: boolean;
}

export const EMPTY_LIBRARY_FILTERS: LibraryFilters = { query: '', muscleGroupId: null, category: null, equipmentId: null, favoritesOnly: false };

export const isFiltering = (filters: LibraryFilters) =>
  filters.query.trim() !== '' || filters.muscleGroupId !== null || filters.category !== null || Boolean(filters.equipmentId) || filters.favoritesOnly;

/** Every exercise matching all active filters, by name (searches name, equipment and muscles). */
export function filterExercises(exercises: readonly LibraryExercise[], filters: LibraryFilters, favoriteIds: ReadonlySet<string>): LibraryExercise[] {
  const terms = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return exercises
    .filter((exercise) => {
      if (filters.muscleGroupId && !exercise.targets.some((target) => target.muscleGroupId === filters.muscleGroupId)) return false;
      if (filters.category && exercise.category !== filters.category) return false;
      if (filters.equipmentId && !exercise.equipment.includes(filters.equipmentId)) return false;
      if (filters.favoritesOnly && !favoriteIds.has(exercise.id)) return false;
      if (terms.length === 0) return true;
      const haystack = [exercise.name, ...exercise.equipment, ...exercise.primaryMuscles, ...exercise.secondaryMuscles].join(' ').toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

const STORAGE_KEY = 'gymtrack-library-filters';

/** Muscle group / category / favourites-only are remembered on this device (search is not). */
export function readStoredFilters(isMuscleGroup: (value: unknown) => value is MuscleGroupId): LibraryFilters {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<LibraryFilters> | null;
    if (!parsed || typeof parsed !== 'object') return EMPTY_LIBRARY_FILTERS;
    return {
      query: '',
      muscleGroupId: isMuscleGroup(parsed.muscleGroupId) ? parsed.muscleGroupId : null,
      category: parsed.category === 'MACHINE' || parsed.category === 'ALTERNATIVE' ? parsed.category : null,
      favoritesOnly: parsed.favoritesOnly === true,
    };
  } catch {
    return EMPTY_LIBRARY_FILTERS;
  }
}

export function storeFilters(filters: LibraryFilters): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ muscleGroupId: filters.muscleGroupId, category: filters.category, favoritesOnly: filters.favoritesOnly }));
  } catch {
    // Not remembered in private mode.
  }
}
