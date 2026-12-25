import { useEffect, useRef, useState } from 'react';
import { Minus, Pause, Play, Plus, RotateCcw, TimerReset, X } from 'lucide-react';
import { MAX_REST_MS, REST_PRESETS_SECONDS, formatTimer, remainingMs, timerProgress } from '../../utils/restTimer';
import { Modal } from '../Modal';
import { TickRuler } from '../ui/TickRuler';
import { useRestTimer } from './RestTimerProvider';

/** 30 → "30s", 60 → "1 min", 90 → "1.5 min", 75 → "1:15 min". Exported for tests. */
export function presetLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds % 30 === 0) return `${seconds / 60} min`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')} min`;
}

/** "1 min 20 sec", "45 sec", "2 min". Exported for tests. */
export function durationWords(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} sec`;
  return seconds ? `${minutes} min ${seconds} sec` : `${minutes} min`;
}

/** One seconds ruler; past 60 the label reads in minutes and seconds. */
function DurationEditor({ durationMs, onChange }: { durationMs: number; onChange: (ms: number) => void }) {
  const total = Math.round(durationMs / 1000);
  return (
    <div className="rest-duration" data-testid="rest-duration">
      <span className="rest-duration__label" data-testid="rest-duration-words">
        Rest <strong>{durationWords(total)}</strong>
      </span>
      <TickRuler
        label="Rest length"
        max={MAX_REST_MS / 1000}
        step={5}
        labelEvery={30}
        value={total}
        onChange={(seconds) => onChange(seconds * 1000)}
        formatLabel={(seconds) => (seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`)}
        testId="rest-ruler"
      />
    </div>
  );
}

const RADIUS = 88;
/** After Start, the card shrinks into the island this quickly. */
const MINIMISE_AFTER_START_MS = 900;
/** When reopened while running, it tucks away again after this long without a touch. */
const MINIMISE_IDLE_MS = 4000;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Re-renders every animation frame while `active` (and stops completely otherwise). */
function useFrameClock(active: boolean): number {
  // The frame loop only triggers re-renders; the time itself is always read fresh, so reopening
  // the panel never shows the reading from before it was closed for a frame.
  const [, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    let frame = 0;
    let lastSecond = -1;
    const loop = () => {
      const current = Date.now();
      // Full frame rate for the ring; React state only when the ring visibly moves (~60 fps cap).
      if (Math.floor(current / 16) !== lastSecond) {
        lastSecond = Math.floor(current / 16);
        setNow(current);
      }
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [active]);
  return Date.now();
}

/** The rest timer dialog. It shrinks into the island shortly after Start and after a few idle seconds. */
export function RestTimerPanel() {
  const { state, isOpen, close } = useRestTimer();
  // Shrink into the island: shortly after Start, and again after a few idle seconds.
  const [touchCount, setTouchCount] = useState(0);
  const previousStatus = useRef(state.status);
  const justStarted = useRef(false);
  useEffect(() => {
    if (state.status === 'running' && previousStatus.current !== 'running' && previousStatus.current !== 'paused') justStarted.current = true;
    previousStatus.current = state.status;
  }, [state.status]);
  useEffect(() => {
    if (!isOpen || state.status !== 'running') return undefined;
    const delay = justStarted.current ? MINIMISE_AFTER_START_MS : MINIMISE_IDLE_MS;
    justStarted.current = false;
    const id = window.setTimeout(close, delay);
    return () => window.clearTimeout(id);
  }, [isOpen, state.status, touchCount, close]);

  return (
    <Modal isOpen={isOpen} onClose={close} title="Rest timer" placement="top">
      <div onPointerDown={() => setTouchCount((count) => count + 1)}>
        <RestTimerControls live={isOpen && state.status === 'running'} onHide={close} />
      </div>
    </Modal>
  );
}

/** Dial, presets, ±15 s and Start / Pause / Resume / Reset. Used in the dialog and on the shared Timer tab. */
export function RestTimerControls({ live, onHide }: { live: boolean; onHide?: () => void }) {
  const { state, start, pause, resume, reset, setDuration, adjust, dismiss } = useRestTimer();
  const now = useFrameClock(live);
  const left = remainingMs(state, now);
  const progress = timerProgress(state, now);
  const statusLabel = state.status === 'done' ? 'Rest complete' : state.status === 'paused' ? 'Paused' : state.status === 'running' ? 'Resting' : 'Ready';

  return (
      <div className={`rest-timer rest-timer--${state.status}`} data-testid="rest-timer">
        <div className="rest-timer__dial">
          <svg viewBox="0 0 200 200" className="rest-timer__ring" aria-hidden="true">
            <circle className="rest-timer__ticks" cx="100" cy="100" r={74} pathLength={360} />
            <circle className="rest-timer__track" cx="100" cy="100" r={RADIUS} />
            <circle
              className="rest-timer__progress"
              cx="100"
              cy="100"
              r={RADIUS}
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
              data-testid="rest-timer-progress"
              data-progress={progress.toFixed(3)}
            />
            <path className="rest-timer__hand" d="M162 100h16" style={{ transform: `rotate(${progress * 360}deg)` }} />
          </svg>
          <div className="rest-timer__readout">
            {/* role=timer is not announced continuously; completion is announced via the provider's live region. */}
            <span className="rest-timer__time" role="timer" aria-label={`${formatTimer(left)} left`} data-testid="rest-timer-time">
              {formatTimer(left)}
            </span>
            <span className="rest-timer__status" data-testid="rest-timer-status">
              {statusLabel}
            </span>
          </div>
        </div>

        {(state.status === 'idle' || state.status === 'done') && (
          <div className="rest-timer__presets" role="group" aria-label="Rest length">
            {REST_PRESETS_SECONDS.map((seconds) => (
              <button
                key={seconds}
                type="button"
                className={`chip-button${state.durationMs === seconds * 1000 ? ' is-active' : ''}`}
                aria-pressed={state.durationMs === seconds * 1000}
                onClick={() => setDuration(seconds * 1000)}
                data-testid={`rest-preset-${seconds}`}
              >
                {presetLabel(seconds)}
              </button>
            ))}
          </div>
        )}

        {(state.status === 'idle' || state.status === 'done') && <DurationEditor durationMs={state.durationMs} onChange={setDuration} />}

        {(state.status === 'running' || state.status === 'paused') && (
        <div className="rest-timer__adjust" role="group" aria-label="Adjust time">
          <button type="button" className="icon-button" onClick={() => adjust(-15_000)} aria-label="15 seconds less" data-testid="rest-minus">
            <Minus size={20} aria-hidden="true" />
          </button>
          <span className="rest-timer__adjust-label">15 s</span>
          <button type="button" className="icon-button" onClick={() => adjust(15_000)} aria-label="15 seconds more" data-testid="rest-plus">
            <Plus size={20} aria-hidden="true" />
          </button>
        </div>
        )}

        <div className="modal__actions rest-timer__actions">
          {state.status === 'running' && (
            <button type="button" className="button button--primary" onClick={pause} data-testid="rest-pause">
              <Pause size={16} aria-hidden="true" /> Pause
            </button>
          )}
          {state.status === 'paused' && (
            <button type="button" className="button button--primary" onClick={resume} data-testid="rest-resume">
              <Play size={16} aria-hidden="true" /> Resume
            </button>
          )}
          {(state.status === 'idle' || state.status === 'done') && (
            <button type="button" className="button button--primary" onClick={start} data-testid="rest-start">
              {state.status === 'done' ? <TimerReset size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />} {state.status === 'done' ? 'Start again' : 'Start'}
            </button>
          )}
          {state.status !== 'idle' && (
            <button type="button" className="button button--ghost" onClick={reset} data-testid="rest-reset">
              <RotateCcw size={16} aria-hidden="true" /> Reset
            </button>
          )}
          {onHide && (
            <button type="button" className="button button--ghost" onClick={onHide} data-testid="rest-close">
              {state.status === 'running' ? 'Hide' : 'Close'}
            </button>
          )}
        </div>
        {state.status === 'running' && <p className="rest-timer__hint">The timer keeps running if you close this or switch pages.</p>}
        {state.status !== 'idle' && (
          <button type="button" className="link-button rest-timer__dismiss" onClick={dismiss} data-testid="rest-dismiss">
            <X size={16} aria-hidden="true" /> Dismiss timer
          </button>
        )}
      </div>
  );
}
