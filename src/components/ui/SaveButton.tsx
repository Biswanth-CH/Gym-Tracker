import type { MouseEvent, ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { SaveState } from '../../hooks/useSave';

const SAYS = { saving: 'Saving…', saved: 'Saved' } as const;

interface SaveButtonProps {
  state: SaveState;
  label?: string;
  icon?: ReactNode;
  /** `submit` sends the form around it. */
  type?: 'submit' | 'button';
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  className?: string;
  testId?: string;
}

/** Shrinks to a circle with a spinner while saving, then draws a check once it is really saved. */
export function SaveButton({ state, label = 'Save', icon, type = 'submit', onClick, disabled = false, className = '', testId }: SaveButtonProps) {
  return (
    <span className={`save-slot ${className}`.trim()}>
      <button
        type={type}
        className="button button--primary save-button"
        data-state={state}
        aria-label={state === 'idle' ? label : SAYS[state]}
        aria-disabled={state !== 'idle'}
        aria-busy={state === 'saving'}
        disabled={disabled}
        onClick={(event) => {
          if (state !== 'idle') event.preventDefault();
          else onClick?.(event);
        }}
        data-testid={testId}
      >
        <span className="save-button__label" aria-hidden="true">
          {icon}
          {label}
        </span>
        <SaveMark state={state} />
      </button>
    </span>
  );
}

/** The spinner and the check, for buttons that save something but look different. */
export function SaveMark({ state }: { state: SaveState }) {
  if (state === 'saving') return <span className="save-button__ring" aria-hidden="true" />;
  if (state === 'saved') return <Check className="save-button__check" size={24} strokeWidth={3} aria-hidden="true" />;
  return null;
}
