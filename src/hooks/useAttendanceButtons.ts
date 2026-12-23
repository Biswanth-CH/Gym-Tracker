import { useState } from 'react';
import type { AttendanceStatus } from '../types/gym';
import { celebrate } from '../utils/celebrate';
import { haptic } from '../utils/haptics';
import { useSave, type SaveState } from './useSave';

type Choice = AttendanceStatus | 'CLEAR';

/**
 * Went / Did Not Go / Clear as save buttons: a spinner, a check once it is really saved, and only
 * then the confetti or the petals. `save` resolves false when it failed (it says why itself).
 */
export function useAttendanceButtons(save: (status: AttendanceStatus | null) => Promise<boolean>) {
  const { state, busy, run } = useSave();
  const [pressed, setPressed] = useState<Choice | null>(null);

  const press = (choice: Choice, options: { party?: Element | null; done?: () => void } = {}) => {
    if (busy) return;
    haptic(choice === 'ATTENDED' ? 'success' : choice === 'MISSED' ? 'warning' : 'tap');
    setPressed(choice);
    run(
      async () => {
        if (!(await save(choice === 'CLEAR' ? null : choice))) throw new Error('not saved');
      },
      () => {
        if (options.party && choice !== 'CLEAR') celebrate(choice === 'ATTENDED' ? 'party' : 'petals', options.party);
        options.done?.();
      },
    ).catch(() => undefined);
  };

  const stateOf = (choice: Choice): SaveState => (pressed === choice ? state : 'idle');
  return { press, stateOf, busy };
}
