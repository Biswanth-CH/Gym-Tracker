import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { nearestIndex } from '../utils/chartSlide';

/** Sideways movement needed before a touch counts as sliding, so scrolling past doesn't pick a point (px). */
const SLIDE_AFTER = 6;

interface ChartSlide {
  /** Where the points stand, from left to right, in the units of `width`. */
  xs: readonly number[];
  width: number;
  picked: number | null;
  onPick: (index: number) => void;
}

/** Picking a point of a chart with a sliding finger, a tap or the arrow keys. */
export function useChartSlide<T extends Element>({ xs, width, picked, onPick }: ChartSlide) {
  /** Where the finger is, in chart units. null once it is let go. */
  const [finger, setFinger] = useState<number | null>(null);
  const touch = useRef<{ id: number; x: number; sliding: boolean } | null>(null);

  const slideTo = (event: PointerEvent<T>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * width;
    setFinger(Math.min(xs[xs.length - 1], Math.max(xs[0], at)));
    onPick(nearestIndex(xs, at));
  };
  const letGo = () => {
    touch.current = null;
    setFinger(null);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<T>) => {
      touch.current = { id: event.pointerId, x: event.clientX, sliding: false };
    },
    onPointerMove: (event: PointerEvent<T>) => {
      const state = touch.current;
      if (!state) {
        if (event.pointerType === 'mouse') slideTo(event);
        return;
      }
      if (state.id !== event.pointerId) return;
      if (!state.sliding && Math.abs(event.clientX - state.x) < SLIDE_AFTER) return;
      if (!state.sliding) event.currentTarget.setPointerCapture(event.pointerId);
      state.sliding = true;
      slideTo(event);
    },
    onPointerUp: (event: PointerEvent<T>) => {
      // A tap picks a point too.
      if (touch.current && !touch.current.sliding) slideTo(event);
      letGo();
    },
    onPointerCancel: letGo,
    onPointerLeave: letGo,
    onKeyDown: (event: KeyboardEvent<T>) => {
      const last = xs.length - 1;
      const from = picked ?? last;
      const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      onPick(Math.min(last, Math.max(0, next)));
    },
  };
  return { finger, handlers };
}
