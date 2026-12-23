import { currentMotionLevel } from './motion';

/**
 * Shakes the open dialog (or the page) once when something can't be saved. Wraps the message
 * that is about to be shown, so an empty message shakes nothing: `setError(refuse('Enter a weight'))`.
 */
export function refuse<T>(problem: T): T {
  const wrong = typeof problem === 'object' && problem !== null ? Object.values(problem).some(Boolean) : Boolean(problem);
  if (!wrong || currentMotionLevel() !== 'full') return problem;
  const dialogs = document.querySelectorAll<HTMLElement>('.modal-backdrop:not(.is-closing) [role="dialog"]');
  // The open dialog, or the page itself. Never an element around the bottom bar: that would unfix it.
  const target = dialogs[dialogs.length - 1] ?? document.querySelector<HTMLElement>('main');
  target?.animate?.([0, -9, 8, -6, 4, -2, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 300, easing: 'ease-out' });
  return problem;
}
