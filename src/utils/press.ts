import { currentMotionLevel } from './motion';
import { LIT_ROW } from './rowLight';

/** A finger that starts to scroll is gone before this, so scrolling never presses anything. */
const TOUCH_DELAY_MS = 40;
/** Further than this and the finger is moving something, not pressing it. */
const SLOP_PX = 10;
const DOWN_MS = 100;
const UP_MS = 240;
const EASE = 'cubic-bezier(0.25, 0.9, 0.3, 1)';

const CONTROLS = 'button, a[href], [role="button"], [role="option"], summary';
/** These move or light up by themselves: two effects on one control would fight. */
const OWN_MOTION = `.bottom-nav, .drag-seg, input, [data-no-press], ${LIT_ROW}`;
/** Cards that are one big button. Some hold a button stretched over the whole card. */
const CARDS = '.profile-tile, .day-card, .muscle-tile, .exercise-card, .profile-card, .stat-card';

interface Press {
  id: number;
  x: number;
  y: number;
  target: HTMLElement;
  depth: number;
  timer: number;
  down: Animation | null;
}

let tap: { x: number; y: number; at: number } | null = null;

/** Small controls give way a little more than wide ones: about 7 px in all, never below 92%. */
export function pressDepth(width: number): number {
  return Math.min(0.985, Math.max(0.92, 1 - 7 / Math.max(1, width)));
}

/**
 * A small button whose tap area (`::after`) is stretched over its card. Scaling it would make the
 * button the box that tap area is measured from: it would shrink to the button in the middle of
 * the tap, so the finger lifts off somewhere else and the tap is lost. The card moves instead.
 */
function isStretched(control: HTMLElement): boolean {
  return getComputedStyle(control).position === 'static' && getComputedStyle(control, '::after').position === 'absolute';
}

function pressTarget(from: Element): HTMLElement | null {
  if (from.closest(OWN_MOTION)) return null;
  const control = from.closest<HTMLElement>(CONTROLS);
  if (!control || control.matches(':disabled, [aria-disabled="true"]')) return null;
  const card = control.closest<HTMLElement>(CARDS);
  if (card && card !== control && isStretched(control)) return card;
  return card && control.offsetWidth >= card.offsetWidth * 0.8 && control.offsetHeight >= card.offsetHeight * 0.8 ? card : control;
}

/** One listener for every button and link: press down, spring back. Also remembers the last tap. */
export function startPress(): () => void {
  let press: Press | null = null;

  const goDown = (current: Press) => {
    if (typeof current.target.animate !== 'function') return;
    current.down = current.target.animate({ scale: ['1', String(current.depth)] }, { duration: DOWN_MS, easing: EASE, fill: 'forwards' });
  };

  const release = (springs: boolean) => {
    const current = press;
    press = null;
    if (!current) return;
    window.clearTimeout(current.timer);
    // A tap shorter than the delay still shows its press.
    const quick = !current.down && springs;
    if (!current.down && !quick) return;
    if (typeof current.target.animate !== 'function') return;
    const from = quick ? '1' : getComputedStyle(current.target).scale;
    // Full size again before the browser looks for what was tapped, so a tap on the edge counts too.
    current.down?.cancel();
    const frames = quick
      ? [{ scale: '1' }, { scale: String(current.depth), offset: 0.35 }, { scale: String(1 + (1 - current.depth) * 0.25), offset: 0.75 }, { scale: '1' }]
      : [{ scale: from }, { scale: String(1 + (1 - current.depth) * 0.25), offset: 0.6 }, { scale: '1' }];
    window.requestAnimationFrame(() => current.target.animate(frames, { duration: UP_MS, easing: EASE }));
  };

  const onDown = (event: PointerEvent) => {
    tap = { x: event.clientX, y: event.clientY, at: performance.now() };
    release(false);
    if (!(event.target instanceof Element) || event.button > 0 || currentMotionLevel() !== 'full') return;
    const target = pressTarget(event.target);
    if (!target) return;
    const current: Press = { id: event.pointerId, x: event.clientX, y: event.clientY, target, depth: pressDepth(target.offsetWidth), timer: 0, down: null };
    press = current;
    if (event.pointerType === 'touch') current.timer = window.setTimeout(() => goDown(current), TOUCH_DELAY_MS);
    else goDown(current);
  };
  const onMove = (event: PointerEvent) => {
    if (press && press.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > SLOP_PX) release(false);
  };
  const onUp = (event: PointerEvent) => {
    if (press?.id === event.pointerId) release(true);
  };
  const onCancel = (event: PointerEvent) => {
    if (press?.id === event.pointerId) release(false);
  };
  // A key press has no point, so the middle of the control stands in for it.
  const onClick = (event: MouseEvent) => {
    if (event.detail !== 0 || !(event.target instanceof Element)) return;
    const rect = event.target.getBoundingClientRect();
    if (rect.width > 0) tap = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, at: performance.now() };
  };

  const quiet = { capture: true, passive: true } as const;
  document.addEventListener('pointerdown', onDown, quiet);
  document.addEventListener('pointermove', onMove, quiet);
  document.addEventListener('pointerup', onUp, quiet);
  document.addEventListener('pointercancel', onCancel, quiet);
  document.addEventListener('click', onClick, quiet);
  return () => {
    release(false);
    document.removeEventListener('pointerdown', onDown, { capture: true });
    document.removeEventListener('pointermove', onMove, { capture: true });
    document.removeEventListener('pointerup', onUp, { capture: true });
    document.removeEventListener('pointercancel', onCancel, { capture: true });
    document.removeEventListener('click', onClick, { capture: true });
  };
}

/** A pop-up that opened long after the last tap was not opened by it. */
const TAP_COUNTS_MS = 1000;

/**
 * Lets a dialog or menu grow out of the place that was tapped. Call it before the first frame:
 * it uses the layout position, which the opening animation doesn't change.
 */
export function growFromTap(element: HTMLElement): void {
  if (!tap || performance.now() - tap.at > TAP_COUNTS_MS) {
    element.style.transformOrigin = '';
    return;
  }
  const parent = element.offsetParent?.getBoundingClientRect();
  const left = (parent?.left ?? 0) + element.offsetLeft;
  const top = (parent?.top ?? 0) + element.offsetTop;
  element.style.transformOrigin = `${Math.round(tap.x - left)}px ${Math.round(tap.y - top)}px`;
}
