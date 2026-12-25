import { useState } from 'react';
import { Check, ChevronDown, Dumbbell, Star, Target } from 'lucide-react';
import { EXERCISE_LIBRARY } from '../../constants/exerciseLibrary';
import { GYM_EQUIPMENT } from '../../constants/gymEquipment';
import { MUSCLE_GROUPS, MUSCLE_GROUPS_BY_ID } from '../../constants/muscleGroups';
import type { ExerciseCategory, MuscleGroupId } from '../../types/gym';
import { haptic } from '../../utils/haptics';
import type { LibraryFilters } from '../../utils/libraryFilters';
import { Modal } from '../Modal';

interface LibraryFilterBarProps {
  filters: LibraryFilters;
  onChange: (patch: Partial<LibraryFilters>) => void;
  /** Favourites are per profile: hidden in the shared Profiles section. */
  showFavorites: boolean;
}

/** Only equipment that at least one exercise uses, in the gym inventory's order. */
const USED_EQUIPMENT = GYM_EQUIPMENT.filter((item) => EXERCISE_LIBRARY.some((exercise) => exercise.equipment.includes(item.id)));
const EQUIPMENT_NAME = new Map(GYM_EQUIPMENT.map((item) => [item.id, item.name]));
const CATEGORY_OPTIONS: Array<{ value: ExerciseCategory; label: string }> = [
  { value: 'MACHINE', label: 'Any machine' },
  { value: 'ALTERNATIVE', label: 'Any alternative (free weights, bodyweight…)' },
];

type Sheet = 'muscle' | 'equipment' | null;

/** Short label of the active equipment choice for the filter button. */
function equipmentLabel(filters: LibraryFilters): string {
  if (filters.equipmentId) return EQUIPMENT_NAME.get(filters.equipmentId)?.split(' / ')[0] ?? 'Equipment';
  if (filters.category === 'MACHINE') return 'Machines';
  if (filters.category === 'ALTERNATIVE') return 'Alternatives';
  return 'All';
}

/**
 * Exercises tab filters: Muscle group (All by default), Equipment (All by default) and a
 * Favourites toggle (off by default). Muscle group and Equipment open a short sheet of choices.
 */
export function LibraryFilterBar({ filters, onChange, showFavorites }: LibraryFilterBarProps) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const pick = (patch: Partial<LibraryFilters>) => {
    haptic('tap');
    onChange(patch);
    setSheet(null);
  };
  const muscleActive = filters.muscleGroupId !== null;
  const equipmentActive = Boolean(filters.equipmentId) || filters.category !== null;

  const option = (key: string, label: string, selected: boolean, onPick: () => void) => (
    <li key={key}>
      <button type="button" role="radio" aria-checked={selected} className={`filter-option row-light${selected ? ' is-selected' : ''}`} onClick={onPick} data-testid={`filter-option-${key}`}>
        <span>{label}</span>
        {selected && <Check size={20} aria-hidden="true" />}
      </button>
    </li>
  );

  return (
    <>
      <div className={`filter-bar${showFavorites ? '' : ' filter-bar--two'}`} role="group" aria-label="Filter exercises">
        <button type="button" className={`filter-button${muscleActive ? ' is-active' : ''}`} aria-haspopup="dialog" onClick={() => setSheet('muscle')} data-testid="filter-muscle">
          <Target size={16} aria-hidden="true" />
          <span className="filter-button__text">
            <span className="filter-button__label">Muscle</span>
            <span className="filter-button__value">{filters.muscleGroupId ? MUSCLE_GROUPS_BY_ID[filters.muscleGroupId].name : 'All'}</span>
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <button type="button" className={`filter-button${equipmentActive ? ' is-active' : ''}`} aria-haspopup="dialog" onClick={() => setSheet('equipment')} data-testid="filter-equipment">
          <Dumbbell size={16} aria-hidden="true" />
          <span className="filter-button__text">
            <span className="filter-button__label">Equipment</span>
            <span className="filter-button__value">{equipmentLabel(filters)}</span>
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        {showFavorites && (
          <button
            type="button"
            className={`filter-button filter-button--toggle${filters.favoritesOnly ? ' is-active' : ''}`}
            aria-pressed={filters.favoritesOnly}
            onClick={() => {
              haptic('tap');
              onChange({ favoritesOnly: !filters.favoritesOnly });
            }}
            data-testid="filter-favorites"
          >
            <Star size={16} aria-hidden="true" fill={filters.favoritesOnly ? 'currentColor' : 'none'} />
            <span className="filter-button__text">
              <span className="filter-button__label">Favourites</span>
              <span className="filter-button__value">{filters.favoritesOnly ? 'On' : 'Off'}</span>
            </span>
          </button>
        )}
      </div>

      <Modal isOpen={sheet === 'muscle'} onClose={() => setSheet(null)} title="Muscle group">
        <ul className="filter-options" role="radiogroup" aria-label="Muscle group">
          {option('muscle-all', 'All muscle groups', filters.muscleGroupId === null, () => pick({ muscleGroupId: null }))}
          {MUSCLE_GROUPS.map((group) =>
            option(`muscle-${group.id}`, group.name, filters.muscleGroupId === group.id, () => pick({ muscleGroupId: group.id as MuscleGroupId })),
          )}
        </ul>
      </Modal>

      <Modal isOpen={sheet === 'equipment'} onClose={() => setSheet(null)} title="Equipment">
        <ul className="filter-options" role="radiogroup" aria-label="Equipment">
          {option('equipment-all', 'All equipment', !equipmentActive, () => pick({ equipmentId: null, category: null }))}
          {CATEGORY_OPTIONS.map((category) =>
            option(`category-${category.value}`, category.label, !filters.equipmentId && filters.category === category.value, () =>
              pick({ equipmentId: null, category: category.value }),
            ),
          )}
          <li className="filter-options__heading" aria-hidden="true">
            One piece of equipment
          </li>
          {USED_EQUIPMENT.map((item) =>
            option(`equipment-${item.id}`, item.name, filters.equipmentId === item.id, () => pick({ equipmentId: item.id, category: null })),
          )}
        </ul>
      </Modal>
    </>
  );
}
