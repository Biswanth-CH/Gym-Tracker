import { useEffect } from 'react';
import { haptic } from '../utils/haptics';
import { currentMotionLevel } from '../utils/motion';
import { HERO_SELECTOR } from '../utils/heroTransition';

/** How close to the left edge a swipe-back has to start (px). */
const EDGE = 28;
/** How far (px) or how fast (px/ms) the page must be pulled to go back. */
const BACK_DISTANCE = 90;
const BACK_VELOCITY = 0.5;
/** Press-and-hold time for the card lift (ms). */
const HOLD_MS = 380;

/**
 * Liquid Glass gestures, attached once at the app root:
 *  - Swipe from the left edge to go back (only on pages with a Back button): the page follows the
 *    finger, then either slides away (back) or springs home.
 *  - Press and hold a card: it lifts towards you with a tick of haptics, the rest of the page
 *    dims; lift the finger to open it, slide away to cancel.
 */
export function useGestures(): void {
  useEffect(() => {
    const root = document.documentElement;
    let edge: { id: number; x: number; y: number; t: number; active: boolean; page: HTMLElement | null } | null = null;
    let hold: { id: number; x: number; y: number; card: HTMLElement; timer: number; lifted: boolean } | null = null;

    const backButton = () => document.querySelector<HTMLButtonElement>('.page-transition .top-bar .back-button');

    const clearHold = () => {
      if (!hold) return;
      window.clearTimeout(hold.timer);
      hold.card.classList.remove('is-lifted');
      delete root.dataset.peek;
      hold = null;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      if (document.querySelector('.modal-backdrop')) return;
      // Edge swipe back.
      if (event.clientX <= EDGE && backButton()) {
        edge = { id: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp, active: false, page: document.querySelector('.page-transition') };
        return;
      }
      // Press and hold a card.
      const card = event.target instanceof Element ? (event.target.closest(HERO_SELECTOR) as HTMLElement | null) : null;
      if (!card || currentMotionLevel() === 'off') return;
      const lifted = (card.closest('.profile-tile, .day-card, .muscle-card') as HTMLElement | null) ?? card;
      hold = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        card: lifted,
        lifted: false,
        timer: window.setTimeout(() => {
          if (!hold) return;
          hold.lifted = true;
          lifted.classList.add('is-lifted');
          root.dataset.peek = '';
          haptic('tap');
        }, HOLD_MS),
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (hold && hold.id === event.pointerId && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 10) clearHold();
      if (!edge || edge.id !== event.pointerId) return;
      const dx = event.clientX - edge.x;
      const dy = event.clientY - edge.y;
      if (!edge.active) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
          edge = null;
          return;
        }
        if (dx < 8) return;
        edge.active = true;
        root.dataset.swipeBack = '';
      }
      const page = edge.page;
      if (page) {
        const x = Math.max(0, dx);
        page.style.transform = `translate3d(${x}px, 0, 0)`;
        page.style.opacity = String(1 - Math.min(0.35, x / window.innerWidth));
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (hold && hold.id === event.pointerId) {
        const wasLifted = hold.lifted;
        const card = hold.card;
        clearHold();
        // A long press still opens the card (the click follows this pointerup); the lift was the preview.
        if (wasLifted) card.classList.add('is-releasing');
        window.setTimeout(() => card.classList.remove('is-releasing'), 400);
      }
      if (!edge || edge.id !== event.pointerId) return;
      const state = edge;
      edge = null;
      if (!state.active) return;
      const dx = event.clientX - state.x;
      const velocity = dx / Math.max(1, event.timeStamp - state.t);
      const page = state.page;
      const goBack = dx > BACK_DISTANCE || velocity > BACK_VELOCITY;
      delete root.dataset.swipeBack;
      if (page) {
        page.style.transition = 'transform 320ms cubic-bezier(0.25, 1, 0.4, 1), opacity 320ms ease';
        page.style.transform = goBack ? `translate3d(${window.innerWidth}px, 0, 0)` : '';
        page.style.opacity = goBack ? '0' : '';
        window.setTimeout(() => {
          page.style.transition = '';
          page.style.transform = '';
          page.style.opacity = '';
        }, goBack ? 200 : 340);
      }
      if (goBack) {
        haptic('tap');
        window.setTimeout(() => backButton()?.click(), 160);
      }
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (hold && hold.id === event.pointerId) clearHold();
      if (edge && edge.id === event.pointerId) {
        const page = edge.page;
        edge = null;
        delete root.dataset.swipeBack;
        if (page) {
          page.style.transform = '';
          page.style.opacity = '';
        }
      }
    };

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('pointercancel', onPointerCancel, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
      clearHold();
    };
  }, []);
}
