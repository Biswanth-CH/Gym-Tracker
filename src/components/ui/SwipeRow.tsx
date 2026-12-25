import { useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { haptic } from '../../utils/haptics';

export interface SwipeAction {
  id: string;
  /** Accessible name (e.g. "Delete Upper Lower"). */
  label: string;
  /** A word under the icon, only where the icon isn't clear by itself. */
  word?: string;
  /** An 18 px icon. */
  icon: ReactNode;
  onSelect: () => void;
  /** What it does. The colours are the same in every theme. */
  tone?: 'neutral' | 'edit' | 'done' | 'danger';
  disabled?: boolean;
  testId?: string;
}

interface SwipeRowProps {
  rowId: string;
  /** Id of the row that is currently swiped open (one at a time, like iOS). */
  openId: string | null;
  onOpenChange: (id: string | null) => void;
  actions: readonly SwipeAction[];
  children: ReactNode;
  className?: string;
  testId?: string;
  /** Plays a one-off "peek" so people discover that the row can be swiped. */
  peek?: boolean;
}

const ACTION_WIDTH = 72;
const START_DRAG_PX = 8;

/**
 * A list row whose actions are hidden behind it and revealed by swiping left (Phase 10b).
 * The row follows the finger with rubber-banding past either end and snaps open or closed
 * by position and flick speed. Tapping an open row closes it. Keyboard and screen-reader
 * users reach the same buttons with Tab: focusing one opens the row, Escape closes it.
 */
export function SwipeRow({ rowId, openId, onOpenChange, actions, children, className = '', testId, peek = false }: SwipeRowProps) {
  const width = actions.length * ACTION_WIDTH;
  const isOpen = openId === rowId;
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<{ pointerId: number; x: number; y: number; base: number; dragging: boolean; lastX: number; lastT: number; vx: number } | null>(null);
  const suppressClick = useRef(false);

  const offset = drag ?? (isOpen ? -width : 0);
  /** Pulled further than the buttons are wide: they stretch along, so no gap opens behind the row. */
  const pulled = Math.max(width, -offset);
  const reveal = width > 0 ? Math.min(1, Math.max(0, -offset / width)) : 0;

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (width === 0 || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (openId && openId !== rowId) onOpenChange(null);
    gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, base: isOpen ? -width : 0, dragging: false, lastX: event.clientX, lastT: event.timeStamp, vx: 0 };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = gesture.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (!state.dragging) {
      if (Math.abs(dy) > START_DRAG_PX && Math.abs(dy) > Math.abs(dx)) {
        gesture.current = null; // vertical scroll
        return;
      }
      if (Math.abs(dx) < START_DRAG_PX) return;
      state.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const dt = Math.max(1, event.timeStamp - state.lastT);
    state.vx = (event.clientX - state.lastX) / dt;
    state.lastX = event.clientX;
    state.lastT = event.timeStamp;
    let next = state.base + dx;
    if (next > 0) next *= 0.25;
    if (next < -width) next = -width + (next + width) * 0.3;
    setDrag(next);
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = gesture.current;
    gesture.current = null;
    if (!state || !state.dragging) return;
    suppressClick.current = true;
    const position = state.base + (event.clientX - state.x);
    const open = state.vx < -0.35 ? true : state.vx > 0.35 ? false : position < -width / 2;
    if (open && !isOpen) haptic('tap');
    setDrag(null);
    onOpenChange(open ? rowId : null);
  };

  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    } else if (isOpen) {
      // Like iOS: tapping an open row closes it instead of opening the split.
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(null);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>) => {
    if (event.key === 'Escape' && isOpen) {
      event.stopPropagation();
      onOpenChange(null);
    }
  };

  const style = { '--swipe-reveal': reveal, '--swipe-width': `${pulled}px` } as CSSProperties;

  return (
    <li
      className={`swipe-row${isOpen ? ' is-open' : ''}${drag !== null ? ' is-dragging' : ''}${peek ? ' swipe-row--peek' : ''} ${className}`.trim()}
      style={style}
      onKeyDown={onKeyDown}
      data-testid={testId}
    >
      <div
        className="swipe-row__content row-light"
        style={{ transform: `translate3d(${offset}px, 0, 0)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        {children}
      </div>
      {/* After the content in the DOM so Tab goes from a row to its own actions. */}
      <div className="swipe-row__actions" onFocus={() => onOpenChange(rowId)}>
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            className={`swipe-row__action swipe-row__action--${action.tone ?? 'neutral'}`}
            aria-label={action.label}
            disabled={action.disabled}
            tabIndex={0}
            onClick={() => {
              onOpenChange(null);
              action.onSelect();
            }}
            data-testid={action.testId}
          >
            {action.icon}
            {action.word && (
              <span className="swipe-row__action-label" aria-hidden="true">
                {action.word}
              </span>
            )}
          </button>
        ))}
      </div>
    </li>
  );
}
