import { useEffect } from 'react';
import { haptic } from '../utils/haptics';
import { currentMotionLevel } from '../utils/motion';
import { HERO_SELECTOR } from '../utils/heroTransition';
import { BACK_EVENT, PEEK_EVENT } from './useHashRoute';
import { isStandalone } from '../lib/pwa';

/** How close to the left edge a swipe-back has to start (px). */
const EDGE = 28;
/** How far (px) or how fast (px/ms) the page must be pulled to go back. */
const BACK_DISTANCE = 90;
const BACK_VELOCITY = 0.5;
/** Press-and-hold time for the card lift (ms). */
const HOLD_MS = 380;

/**
 * Liquid Glass gestures, attached once at the app root:
 *  - Swipe from the left edge to go back (any page with a page beneath it): the page beneath is
 *    drawn underneath, finished, and the current page follows the finger off it. Let go past the
 *    threshold and the page beneath simply stays (it is not loaded or animated again); otherwise
 *    the page springs home. A tab's first page goes back to the tab's parent.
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
    // In Safari's own window (not the installed app) iOS has its own edge swipe back; two at once fight.
    const iosBrowser = /iP(hone|ad|od)/.test(navigator.userAgent) && !isStandalone();
    /** Each swipe gets a number, so a late timer from an earlier swipe never touches a newer one. */
    let swipeId = 0;
    let watchdog = 0;

    /** Put every page back to rest: no inline swipe styles anywhere, no page drawn beneath. */
    const resetAll = () => {
      window.clearTimeout(watchdog);
      document.querySelectorAll<HTMLElement>('.page-transition').forEach((element) => clearStyles(element));
      delete root.dataset.swipeBack;
      window.dispatchEvent(new CustomEvent(PEEK_EVENT, { detail: 'end' }));
    };

    const underPage = () => document.querySelector<HTMLElement>('.page-transition--under');

    /** The pulled page slides right and fades; the page beneath comes forward from a little behind. */
    const paintSwipe = (page: HTMLElement | null, progress: number, x: number) => {
      if (page) {
        page.style.transform = `translate3d(${x}px, 0, 0)`;
        page.style.opacity = progress >= 1 ? '0.6' : '1';
      }
      const under = underPage();
      if (under) {
        under.style.transform = `translate3d(${(progress - 1) * 18}%, 0, 0) scale(${0.97 + progress * 0.03})`;
        under.style.opacity = String(0.35 + progress * 0.65);
      }
    };

    const clearStyles = (element: HTMLElement | null) => {
      if (!element) return;
      element.style.transition = '';
      element.style.transform = '';
      element.style.opacity = '';
    };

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
      if (event.clientX <= EDGE && !iosBrowser && canGoBack()) {
        swipeId += 1;
        window.clearTimeout(watchdog);
        edge = { id: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp, active: false, page: document.querySelector('.page-transition:not(.page-transition--under)') };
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
        window.dispatchEvent(new CustomEvent(PEEK_EVENT, { detail: 'start' }));
      }
      const x = Math.max(0, dx);
      paintSwipe(edge.page, Math.min(1, x / window.innerWidth), x);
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
      const under = underPage();
      const ease = 'cubic-bezier(0.25, 1, 0.4, 1)';
      if (!goBack) {
        // Spring home; the page beneath goes back behind it, then is dropped.
        for (const element of [page, under]) if (element) element.style.transition = `transform 340ms ${ease}, opacity 300ms ease`;
        if (page) {
          page.style.transform = '';
          page.style.opacity = '';
        }
        if (under) {
          under.style.transform = 'translate3d(-18%, 0, 0) scale(0.97)';
          under.style.opacity = '0.35';
        }
        const id = swipeId;
        window.setTimeout(() => {
          if (id === swipeId && !edge) resetAll();
        }, 360);
        return;
      }
      haptic('tap');
      // Finish the move: the pulled page leaves, the page beneath settles into place.
      for (const element of [page, under]) if (element) element.style.transition = `transform 220ms ${ease}, opacity 200ms ease`;
      paintSwipe(page, 1, Math.min(window.innerWidth, Math.max(dx, 0) + window.innerWidth * 0.35));
      const id = swipeId;
      window.setTimeout(() => {
        if (id !== swipeId) return;
        // The page beneath is already the page: it becomes current without loading again.
        window.dispatchEvent(new Event(BACK_EVENT));
        window.requestAnimationFrame(() => {
          clearStyles(under ?? underPage());
          clearStyles(page && page.isConnected ? page : null);
          delete root.dataset.swipeBack;
        });
        // Whatever happened in between (the system took the gesture, a page was slow), end at rest.
        watchdog = window.setTimeout(() => {
          if (id === swipeId && !edge) resetAll();
        }, 500);
      }, 220);
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (hold && hold.id === event.pointerId) clearHold();
      if (edge && edge.id === event.pointerId) {
        edge = null;
        resetAll();
      }
    };

    // A page change while the finger is still down (the system's own Back took over) ends the swipe at rest.
    const onPopState = () => {
      if (!edge) return;
      edge = null;
      swipeId += 1;
      resetAll();
    };

    window.addEventListener('popstate', onPopState);
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('pointercancel', onPointerCancel, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('popstate', onPopState);
      window.clearTimeout(watchdog);
      clearHold();
    };
  }, []);
}
