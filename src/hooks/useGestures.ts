import { useEffect } from 'react';
import { haptic } from '../utils/haptics';
import { currentMotionLevel } from '../utils/motion';
import { HERO_SELECTOR } from '../utils/heroTransition';
import { BACK_EVENT } from './useHashRoute';

/** How close to the left edge a swipe-back has to start (px). */
const EDGE = 28;
/** How far (px) or how fast (px/ms) the page must be pulled to go back. */
const BACK_DISTANCE = 90;
const BACK_VELOCITY = 0.5;
/** Press-and-hold time for the card lift (ms). */
const HOLD_MS = 380;

/**
 * Liquid Glass gestures, attached once at the app root:
 *  - Swipe from the left edge to go back (any page with a page beneath it): the page follows the
 *    finger, then either slides away (back) or springs home. A Back button is pressed when the page
 *    has one; a tab's first page goes to the tab's parent, exactly as tapping that tab would.
 *  - Press and hold a card: it lifts towards you with a tick of haptics, the rest of the page
 *    dims; lift the finger to open it, slide away to cancel.
 */
export function useGestures(): void {
  useEffect(() => {
    const root = document.documentElement;
    let edge: { id: number; x: number; y: number; t: number; active: boolean; page: HTMLElement | null } | null = null;
    let hold: { id: number; x: number; y: number; card: HTMLElement; timer: number; lifted: boolean } | null = null;

    const backButton = () => document.querySelector<HTMLButtonElement>('.page-transition .top-bar .back-button');
    const canGoBack = () => Boolean(backButton()) || root.dataset.canBack !== undefined;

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
      if (event.clientX <= EDGE && canGoBack()) {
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
        const progress = Math.min(1, x / window.innerWidth);
        // Slide and dissolve together: the page fades and settles back a touch as it is pulled.
        page.style.transform = `translate3d(${x}px, 0, 0) scale(${1 - progress * 0.05})`;
        page.style.opacity = String(1 - progress * 0.85);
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
      if (!goBack) {
        if (page) {
          page.style.transition = 'transform 340ms cubic-bezier(0.25, 1, 0.4, 1), opacity 300ms ease';
          page.style.transform = '';
          page.style.opacity = '';
          window.setTimeout(() => {
            page.style.transition = '';
          }, 360);
        }
        return;
      }
      haptic('tap');
      const leave = () => {
        // The next page dissolves in (no slide), so the hand-off has no jump or replay.
        root.dataset.enter = 'dissolve';
        const button = backButton();
        if (button) button.click();
        else window.dispatchEvent(new Event(BACK_EVENT));
        window.requestAnimationFrame(() => {
          if (page && page.isConnected) {
            page.style.transition = '';
            page.style.transform = '';
            page.style.opacity = '';
          }
        });
        window.setTimeout(() => {
          if (root.dataset.enter === 'dissolve') delete root.dataset.enter;
        }, 420);
      };
      if (page) {
        page.style.transition = 'transform 220ms cubic-bezier(0.25, 1, 0.4, 1), opacity 200ms ease';
        page.style.transform = `translate3d(${Math.min(window.innerWidth, Math.max(dx, 0) + window.innerWidth * 0.35)}px, 0, 0) scale(0.95)`;
        page.style.opacity = '0';
        window.setTimeout(leave, 200);
      } else {
        leave();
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
