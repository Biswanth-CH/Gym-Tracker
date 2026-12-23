import { useCallback, useEffect, useRef, useState } from 'react';
import { pause } from '../utils/pause';

export type SaveState = 'idle' | 'saving' | 'saved';

/** The spinner turns at least this long, and the check stays this long, so both can be seen. */
export const SPINNER_MS = 480;
export const CHECK_MS = 560;

/**
 * One save at a time: a second tap does nothing. `run` waits for the save and the check mark, then
 * calls `done` (close the dialog, go back). When the save fails the button is itself again and `run`
 * rejects, so the caller can say what went wrong.
 */
export function useSave() {
  const [state, setState] = useState<SaveState>('idle');
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (save: () => Promise<unknown>, done?: () => void): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setState('saving');
    try {
      await Promise.all([save(), pause(SPINNER_MS)]);
    } catch (error) {
      running.current = false;
      setState('idle');
      throw error;
    }
    setState('saved');
    await pause(CHECK_MS);
    // Left the page meanwhile: don't take the person anywhere else.
    if (mounted.current) done?.();
    running.current = false;
    // After a closing dialog is gone, so its button doesn't change back in sight.
    if (done) await pause(260);
    if (!running.current) setState('idle');
    return true;
  }, []);

  return { state, busy: state !== 'idle', run };
}
