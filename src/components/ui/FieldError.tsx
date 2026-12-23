import { useEffect, useRef } from 'react';
import type { Problem } from '../../hooks/useProblem';

/** What is wrong with one field, right under it. Scrolls into view when it appears out of sight. */
export function FieldError<Field extends string>({ problem, at, testId }: { problem: Problem<Field>; at: Field; testId?: string }) {
  const message = problem.message(at);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (message) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [message]);
  if (!message) return null;
  return (
    <p ref={ref} id={problem.id(at)} className="field__error" role="alert" data-testid={testId}>
      {message}
    </p>
  );
}
