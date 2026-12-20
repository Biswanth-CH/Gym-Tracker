import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { haptic } from '../../utils/haptics';
import { nearestTabForOffset, pillOffsetAt } from '../../utils/navTabs';

export interface DragSegmentedOption<T extends string> {
  id: T;
  label: string;
  testId?: string;
}

interface DragSegmentedProps<T extends string> {
  options: readonly DragSegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  /** `tabs` for a view switch (role=tablist), `buttons` for a pressed-state group. */
  kind?: 'tabs' | 'buttons';
}

/** Inner padding of the track (px), matching `.segmented` padding. */
const INSET = 3;

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
  offset: number;
  lastX: number;
  lastT: number;
  velocity: number;
}

/**
 * A segmented switch with a glass pill you can tap or drag, like the bottom tab bar: the pill
 * follows the finger, stretches with speed, and springs onto the nearest option when released.
 */
export function DragSegmented<T extends string>({ options, value, onChange, label, className = '', kind = 'buttons' }: DragSegmentedProps<T>) {
  const barRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<DragState | null>(null);
  const frame = useRef(0);
  const suppressClick = useRef(false);
  const hovered = useRef<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // After the finger lifts, the pill glides home slowly instead of snapping.
  const [settling, setSettling] = useState(false);
  const settleTimer = useRef(0);
  const count = options.length;
  const activeIndex = Math.max(0, options.findIndex((option) => option.id === value));

  // A tap makes the pill travel with a droplet stretch toward the new option.
  const [moving, setMoving] = useState<'left' | 'right' | null>(null);
  const lastIndex = useRef(activeIndex);
  const fromDrag = useRef(false);
  useEffect(() => {
    if (lastIndex.current === activeIndex) return undefined;
    const direction = activeIndex > lastIndex.current ? 'right' : 'left';
    lastIndex.current = activeIndex;
    if (fromDrag.current) {
      fromDrag.current = false;
      return undefined;
    }
    setMoving(direction);
    const timer = window.setTimeout(() => setMoving(null), 460);
    return () => window.clearTimeout(timer);
  }, [activeIndex]);

  useEffect(
    () => () => {
      window.cancelAnimationFrame(frame.current);
      window.clearTimeout(settleTimer.current);
    },
    [],
  );

  const shownIndex = hoverIndex ?? activeIndex;

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    if (option.id !== value) haptic('tap');
    onChange(option.id);
  };

  const track = () => {
    const bar = barRef.current;
    if (!bar) return null;
    const rect = bar.getBoundingClientRect();
    return { left: rect.left + INSET, width: rect.width - INSET * 2 };
  };

  const paint = () => {
    frame.current = 0;
    const state = drag.current;
    const pill = pillRef.current;
    if (!state || !pill) return;
    const stretch = Math.min(0.22, Math.abs(state.velocity) * 0.16);
    pill.style.transform = `translate3d(${state.offset}px, 0, 0)`;
    pill.style.scale = `${1.04 + stretch} ${1.08 - stretch * 0.45}`;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
      offset: 0,
      lastX: event.clientX,
      lastT: event.timeStamp,
      velocity: 0,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    if (!state.dragging) {
      if (Math.abs(dx) < 6) return;
      if (Math.abs(dx) < Math.abs(event.clientY - state.startY)) {
        drag.current = null; // vertical: the page scrolls
        return;
      }
      state.dragging = true;
      try {
        barRef.current?.setPointerCapture?.(event.pointerId);
      } catch {
        // The pointer may already be gone.
      }
      setDragging(true);
    }
    const bounds = track();
    if (!bounds) return;
    const dt = Math.max(1, event.timeStamp - state.lastT);
    state.velocity = state.velocity * 0.6 + ((event.clientX - state.lastX) / dt) * 0.4;
    state.lastX = event.clientX;
    state.lastT = event.timeStamp;
    state.offset = pillOffsetAt(event.clientX, bounds.left, bounds.width, count);
    const index = nearestTabForOffset(state.offset, bounds.width, count);
    if (hovered.current !== index) {
      hovered.current = index;
      haptic('tap');
      setHoverIndex(index);
    }
    if (!frame.current) frame.current = window.requestAnimationFrame(paint);
  };

  const finish = (commit: boolean) => {
    const state = drag.current;
    drag.current = null;
    window.cancelAnimationFrame(frame.current);
    frame.current = 0;
    // Switch to the slow glide BEFORE releasing the pill, so the browser animates from the
    // finger's spot (while dragging there is no transform transition, so it would jump).
    if (state?.dragging && barRef.current) {
      barRef.current.classList.remove('is-dragging');
      barRef.current.classList.add('is-settling');
    }
    const pill = pillRef.current;
    if (pill) {
      pill.style.transform = '';
      pill.style.scale = '';
    }
    if (state?.dragging) {
      window.clearTimeout(settleTimer.current);
      setSettling(true);
      settleTimer.current = window.setTimeout(() => setSettling(false), 1000);
    }
    setDragging(false);
    setHoverIndex(null);
    hovered.current = null;
    if (!state?.dragging) return;
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
    if (!commit) return;
    const bounds = track();
    const target = bounds ? nearestTabForOffset(state.offset, bounds.width, count) : activeIndex;
    if (target !== activeIndex) {
      fromDrag.current = true;
      choose(target);
    }
  };

  return (
    <div
      ref={barRef}
      className={`segmented drag-seg${dragging ? ' is-dragging' : ''}${settling ? ' is-settling' : ''}${moving ? ` is-moving is-moving--${moving}` : ''} ${className}`.trim()}
      role={kind === 'tabs' ? 'tablist' : 'group'}
      aria-label={label}
      style={{ ['--active-index' as string]: shownIndex, ['--seg-count' as string]: count }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => finish(true)}
      onPointerCancel={() => finish(false)}
      onClickCapture={(event) => {
        if (suppressClick.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <span className="drag-seg__pill" ref={pillRef} aria-hidden="true" />
      {options.map((option, index) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role={kind === 'tabs' ? 'tab' : undefined}
            aria-selected={kind === 'tabs' ? selected : undefined}
            aria-pressed={kind === 'buttons' ? selected : undefined}
            className={`segmented__option${index === shownIndex ? ' is-active' : ''}`}
            onClick={() => choose(index)}
            data-testid={option.testId}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
