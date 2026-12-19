import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { haptic } from '../../utils/haptics';

interface TickRulerProps {
  label: string;
  /** Largest value on the ruler. */
  max: number;
  /** Value between two ticks. */
  step: number;
  /** A number is printed above every n-th value (e.g. 5 → 0, 5, 10). */
  labelEvery: number;
  value: number;
  onChange: (value: number) => void;
  /** How a labelled value is printed above its tick (default: the number). */
  formatLabel?: (value: number) => string;
  testId?: string;
}

/** Space between ticks (px). */
const CELL = 16;
/** Ticks drawn each side of the pointer (only these exist in the DOM, however long the ruler is). */
const SPAN = 13;
/** Momentum: velocity kept per frame after the finger lifts. */
const FRICTION = 0.92;

/**
 * A horizontal tick-mark ruler you drag under a fixed pointer: ticks up to the pointer are lit
 * in the theme colour, the rest are dim, and both edges fade out. It flicks with momentum and
 * settles on the nearest tick, with a haptic tick for every step. Arrow keys work too.
 * Only the ticks near the pointer are drawn, so a long ruler stays light.
 */
export function TickRuler({ label, max, step, labelEvery, value, onChange, formatLabel = String, testId }: TickRulerProps) {
  const count = Math.floor(max / step) + 1;
  const clampIndex = (i: number) => Math.max(0, Math.min(count - 1, i));
  const index = clampIndex(Math.round(value / step));

  /** Position in ticks (fractional while moving). */
  const [pos, setPos] = useState(index);
  const posRef = useRef(index);
  const lastIndex = useRef(index);
  const drag = useRef<{ id: number; x: number; y: number; startPos: number; lastX: number; lastT: number; v: number; active: boolean } | null>(null);
  const frame = useRef(0);

  const place = (next: number) => {
    posRef.current = next;
    setPos(next);
    const i = clampIndex(Math.round(next));
    if (i !== lastIndex.current) {
      lastIndex.current = i;
      haptic('tap');
      onChange(i * step);
    }
  };

  // Follow outside changes (a preset) with a short glide.
  useEffect(() => {
    if (drag.current || index === lastIndex.current) return undefined;
    lastIndex.current = index;
    const from = posRef.current;
    const start = performance.now();
    window.cancelAnimationFrame(frame.current);
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 260);
      const eased = 1 - Math.pow(1 - k, 3);
      posRef.current = from + (index - from) * eased;
      setPos(posRef.current);
      if (k < 1) frame.current = window.requestAnimationFrame(tick);
    };
    frame.current = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame.current);
  }, [index]);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  const settle = (velocity: number) => {
    let v = velocity; // ticks per frame
    const run = () => {
      if (Math.abs(v) > 0.02) {
        v *= FRICTION;
        const next = Math.max(0, Math.min(count - 1, posRef.current + v));
        if (next === 0 || next === count - 1) v = 0;
        place(next);
        frame.current = window.requestAnimationFrame(run);
        return;
      }
      // Snap onto the nearest tick.
      const target = clampIndex(Math.round(posRef.current));
      const from = posRef.current;
      const start = performance.now();
      const snap = (t: number) => {
        const k = Math.min(1, (t - start) / 180);
        place(from + (target - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) frame.current = window.requestAnimationFrame(snap);
      };
      frame.current = window.requestAnimationFrame(snap);
    };
    frame.current = window.requestAnimationFrame(run);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    window.cancelAnimationFrame(frame.current);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, startPos: posRef.current, lastX: event.clientX, lastT: event.timeStamp, v: 0, active: false };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    const dx = event.clientX - state.x;
    if (!state.active) {
      if (Math.abs(dx) < 4) return;
      if (Math.abs(dx) < Math.abs(event.clientY - state.y)) {
        drag.current = null; // vertical: let the page scroll
        return;
      }
      state.active = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer already gone.
      }
    }
    const dt = Math.max(1, event.timeStamp - state.lastT);
    const instant = -((event.clientX - state.lastX) / CELL) * (16 / dt); // ticks per 16 ms frame
    state.v = state.v * 0.5 + instant * 0.5;
    state.lastX = event.clientX;
    state.lastT = event.timeStamp;
    place(Math.max(0, Math.min(count - 1, state.startPos - dx / CELL)));
  };

  const finish = () => {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    settle(state.active ? state.v : 0);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = clampIndex(index + delta);
    if (next !== index) onChange(next * step);
  };

  const lit = Math.round(pos);
  const first = Math.max(0, Math.floor(pos) - SPAN);
  const last = Math.min(count - 1, Math.ceil(pos) + SPAN);
  const cells = [];
  for (let i = first; i <= last; i += 1) {
    const tickValue = i * step;
    const labelled = tickValue % labelEvery === 0;
    cells.push(
      <span
        key={i}
        className={`tick-ruler__cell${i <= lit ? ' is-lit' : ''}${labelled ? ' is-major' : ''}`}
        style={{ transform: `translate3d(${(i - pos) * CELL}px, 0, 0)` }}
      >
        <span className="tick-ruler__num">{labelled ? formatLabel(tickValue) : ''}</span>
        <span className="tick-ruler__tick" />
      </span>,
    );
  }

  return (
    <div className="tick-ruler" data-testid={testId}>
      <div
        className="tick-ruler__track"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={index * step}
        aria-valuetext={formatLabel(index * step)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        onKeyDown={onKeyDown}
      >
        {cells}
      </div>
      <span className="tick-ruler__pointer" aria-hidden="true" />
    </div>
  );
}
