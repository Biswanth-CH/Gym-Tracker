import { useCallback, useId, useMemo, useState } from 'react';
import { refuse } from '../utils/refuse';

/**
 * What is wrong in a form, and at which field. `show` shakes the form once. Give each input
 * `...problem.input('weight')` and put `<FieldError problem={problem} at="weight" />` under it.
 */
export function useProblem<Field extends string>() {
  const base = useId();
  const [current, setCurrent] = useState<{ at: Field; message: string } | null>(null);
  const show = useCallback((at: Field, message: string) => setCurrent(refuse({ at, message })), []);
  const clear = useCallback(() => setCurrent(null), []);
  return useMemo(
    () => ({
      show,
      clear,
      at: current?.at ?? null,
      message: (at: Field) => (current?.at === at ? current.message : null),
      id: (at: Field) => `${base}-${at}`,
      input: (at: Field) => (current?.at === at ? { 'aria-invalid': true as const, 'aria-describedby': `${base}-${at}` } : {}),
    }),
    [base, clear, current, show],
  );
}

export interface Problem<Field extends string> {
  message: (at: Field) => string | null;
  id: (at: Field) => string;
}
