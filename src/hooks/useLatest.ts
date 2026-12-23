import { useCallback, useRef } from 'react';

/** A function that never changes but always runs the newest version, so memoised rows don't re-render. */
export function useLatest<Args extends unknown[], Result>(run: (...args: Args) => Result): (...args: Args) => Result {
  const latest = useRef(run);
  latest.current = run;
  return useCallback((...args: Args) => latest.current(...args), []);
}
