import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Check, Pause, X } from 'lucide-react';
import { formatTimer, remainingMs, timerProgress } from '../../utils/restTimer';
import { haptic } from '../../utils/haptics';
import { useRestTimer } from './RestTimerProvider';

const HOLD_MS = 380;
/** How long the "Rest done" island stays before it tucks away. */
const DONE_VISIBLE_MS = 8000;
const R = 9;
const C = 2 * Math.PI * R;

/** Ticks a few times a second while the timer runs, so the island's time and ring stay live. */
function useTicker(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [active]);
  return active ? Date.now() : now;
}

/**
 * The minimised rest timer: a small black pill at the top of the screen, like a phone's
 * dynamic island. It appears whenever the timer is running, paused or just finished and the
 * full card is closed. Tap or press and hold to open the card again.
 */
export function RestTimerIsland() {
  const { state, isOpen, open, shownOnPage, dismiss } = useRestTimer();
  const running = state.status === 'running';
  const now = useTicker(running && !isOpen);
  const [doneHidden, setDoneHidden] = useState(false);
  const holdTimer = useRef<number | undefined>(undefined);
  const held = useRef(false);

  useEffect(() => {
    if (state.status !== 'done') {
      setDoneHidden(false);
      return undefined;
    }
    const id = window.setTimeout(() => setDoneHidden(true), DONE_VISIBLE_MS);
    return () => window.clearTimeout(id);
  }, [state.status]);

  const visible = !isOpen && !shownOnPage && (running || state.status === 'paused' || (state.status === 'done' && !doneHidden));
  if (!visible) return null;

  const left = remainingMs(state, now);
  const progress = timerProgress(state, now);

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    held.current = false;
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      held.current = true;
      haptic('tap');
      open();
    }, HOLD_MS);
  };
  const cancelHold = () => window.clearTimeout(holdTimer.current);

  return (
    <div className={`rest-island rest-island--${state.status}`} data-testid="rest-island-wrap">
    <button
      type="button"
      className="rest-island__open"
      onPointerDown={onPointerDown}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onClick={() => {
        cancelHold();
        if (held.current) return;
        haptic('tap');
        open();
      }}
      aria-label={state.status === 'done' ? 'Rest complete. Open rest timer' : `Rest timer, ${formatTimer(left)} left. Open rest timer`}
      data-testid="rest-island"
    >
      <span className="rest-island__icon" aria-hidden="true">
        {state.status === 'done' ? (
          <Check size={14} />
        ) : (
          <svg viewBox="0 0 24 24">
            <circle className="rest-island__track" cx="12" cy="12" r={R} />
            <circle className="rest-island__ring" cx="12" cy="12" r={R} strokeDasharray={C} strokeDashoffset={C * progress} />
          </svg>
        )}
        {state.status === 'paused' && <Pause size={9} className="rest-island__pause" />}
      </span>
      <span className="rest-island__label">{state.status === 'done' ? 'Rest done' : state.status === 'paused' ? 'Paused' : 'Rest'}</span>
      {state.status !== 'done' && <span className="rest-island__time">{formatTimer(left)}</span>}
    </button>
    <button type="button" className="rest-island__dismiss" onClick={dismiss} aria-label="Dismiss rest timer" data-testid="rest-island-dismiss">
      <X size={14} aria-hidden="true" />
    </button>
    </div>
  );
}
