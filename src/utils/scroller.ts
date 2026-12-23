/*
 * The document itself never scrolls: each page is its own scroll area, so the bottom bar is fixed
 * for good (browsers move "fixed" things while a document scrolls), and the page beneath a swipe
 * back keeps its own position.
 */

const CURRENT_PAGE = '.page-transition:not(.page-transition--under)';

/** The element that scrolls: the open page, or the whole screen where there are no pages (sign in, loading). */
export function scroller(): HTMLElement {
  return document.querySelector<HTMLElement>(CURRENT_PAGE) ?? document.querySelector<HTMLElement>('main') ?? document.documentElement;
}

/** How far each page was scrolled when it was left, by address. */
const positions = new Map<string, number>();

export const rememberScroll = (hash: string): void => void positions.set(hash, scroller().scrollTop);
export const rememberedScroll = (hash: string): number => positions.get(hash) ?? 0;

/** Content can still be on its way (a page being downloaded, pictures). Wait this long for it (ms). */
const PATIENCE_MS = 1500;

/** Scrolls to `top`, and again while the page is still growing towards it. Any touch ends that. */
export function restoreScroll(element: HTMLElement, top: number): () => void {
  element.scrollTop = top;
  if (top <= 0 || typeof MutationObserver === 'undefined') return () => undefined;
  let frame = 0;
  const reached = () => Math.abs(element.scrollTop - top) < 2;
  const again = () => {
    window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(() => {
      if (!reached()) element.scrollTop = top;
    });
  };
  const observer = new MutationObserver(again);
  observer.observe(element, { childList: true, subtree: true });
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    window.cancelAnimationFrame(frame);
    element.removeEventListener('touchstart', stop);
    element.removeEventListener('wheel', stop);
  };
  const timer = window.setTimeout(stop, PATIENCE_MS);
  element.addEventListener('touchstart', stop, { passive: true });
  element.addEventListener('wheel', stop, { passive: true });
  again();
  return stop;
}
