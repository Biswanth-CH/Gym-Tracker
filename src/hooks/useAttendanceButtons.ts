import { useRef } from 'react';
import type { AttendanceStatus } from '../types/gym';
import { celebrate } from '../utils/celebrate';
import { haptic } from '../utils/haptics';
import { pause } from '../utils/pause';

/** The second half of a double tap comes within this time, even when the save was quicker. */
const DOUBLE_TAP_MS = 400;

/**
 * Went / Did Not Go / Clear answer on the tap itself: the mark, the haptic and the confetti or
 * petals (from `party`) come first and the save runs behind them. No spinner here, unlike the save
 * buttons. `save` puts the mark back and says so when it fails. Taps during a save do nothing.
 */
export function useAttendanceButtons(save: (status: AttendanceStatus | null) => Promise<boolean>) {
  const saving = useRef(false);

  const press = (choice: AttendanceStatus | null, party?: Element | null) => {
    if (saving.current) return;
    saving.current = true;
    haptic(choice === 'ATTENDED' ? 'success' : choice === 'MISSED' ? 'warning' : 'tap');
    if (party && choice) celebrate(choice === 'ATTENDED' ? 'party' : 'petals', party);
    void Promise.allSettled([save(choice), pause(DOUBLE_TAP_MS)]).then(() => {
      saving.current = false;
    });
  };

  return { press, isSaving: () => saving.current };
}
