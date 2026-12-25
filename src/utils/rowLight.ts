/** Rows of lists and tables. They light up while they are pressed and don't shrink (see utils/press). */
export const LIT_ROW = '.row-light';

/** A finger that starts to scroll is gone before this. */
const WAIT_MS = 80;
const SLIP_PX = 8;
/** A quick tap still shows which row it was. */
const LIT_MS = 160;

/** The light of a pressed row. It goes away as soon as the finger slips, the list scrolls or the touch is cancelled. */
export function startRowLight(): () => void {
  let row: HTMLElement | null = null;
  let timer = 0;
  let from = { x: 0, y: 0 };
  const light = (node: HTMLElement) => node.setAttribute('data-touched', '');
  const drop = () => {
    window.clearTimeout(timer);
    row?.removeAttribute('data-touched');
    row = null;
  };
  const onDown = (event: PointerEvent) => {
    drop();
    const node = event.button === 0 && event.isPrimary && event.target instanceof Element ? event.target.closest<HTMLElement>(LIT_ROW) : null;
    if (!node || node.matches(':disabled, .is-disabled')) return;
    row = node;
    from = { x: event.clientX, y: event.clientY };
    timer = window.setTimeout(() => light(node), event.pointerType === 'touch' ? WAIT_MS : 0);
  };
  const onMove = (event: PointerEvent) => {
    if (row && Math.hypot(event.clientX - from.x, event.clientY - from.y) > SLIP_PX) drop();
  };
  const onUp = () => {
    const node = row;
    drop();
    if (!node) return;
    light(node);
    window.setTimeout(() => node !== row && node.removeAttribute('data-touched'), LIT_MS);
  };
  const quiet = { capture: true, passive: true } as const;
  document.addEventListener('pointerdown', onDown, quiet);
  document.addEventListener('pointermove', onMove, quiet);
  document.addEventListener('pointerup', onUp, quiet);
  document.addEventListener('pointercancel', drop, quiet);
  document.addEventListener('scroll', drop, quiet);
  return () => {
    drop();
    document.removeEventListener('pointerdown', onDown, { capture: true });
    document.removeEventListener('pointermove', onMove, { capture: true });
    document.removeEventListener('pointerup', onUp, { capture: true });
    document.removeEventListener('pointercancel', drop, { capture: true });
    document.removeEventListener('scroll', drop, { capture: true });
  };
}
