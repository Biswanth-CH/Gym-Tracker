import { useEffect } from 'react';
import { HERO_SELECTOR, armHeroTransition } from '../utils/heroTransition';
import { currentMotionLevel } from '../utils/motion';
import { startPress } from '../utils/press';
import { startRowLight } from '../utils/rowLight';
import { bounceNav, setNavSize } from '../utils/navMotion';
import { navAt, nextNavScroll, sizeFor, type NavScroll } from '../utils/navSize';
import { scroller } from '../utils/scroller';
import { PAGE_EVENT } from './useHashRoute';

/** Surfaces that light up under the finger (a soft specular spot follows the touch point). */
const PRESSABLE =
  '.button, .chip-button, .day-card, .muscle-tile, .profile-tile, .profile-card, .exercise-card, .leaderboard__item, .stat-card, .segmented__option, .quick-actions__item';

/**
 * Liquid Glass interactions (one listener each, passive, rAF-throttled):
 *  - `html[data-scrolled]` once the page moves, so the floating chrome can deepen its glass;
 *  - the bottom bar's size, which follows the page (utils/navSize) and is drawn by utils/navMotion;
 *  - `--lx` / `--ly` on a pressed surface, the point its light spot grows from.
 * Nothing here causes a React render.
 */
export function useLiquidInteractions(): void {
  useEffect(() => {
    const root = document.documentElement;
    let nav: NavScroll = navAt(0, 1, 0);
    let page: HTMLElement | null = null;
    /** The page a finger or a wheel has moved. Going back to a saved place is not a scroll. */
    let byHand: HTMLElement | null = null;
    let frame = 0;

    const update = () => {
      frame = 0;
      const element = scroller();
      const top = element.scrollTop;
      const scrolled = top > 8;
      // Only touch <html> when something changes: every write restyles the whole page.
      if (scrolled !== ('scrolled' in root.dataset)) {
        if (scrolled) root.dataset.scrolled = '';
        else delete root.dataset.scrolled;
      }
      const end = element.scrollHeight - element.clientHeight;
      const now = performance.now();
      // A new page starts with the full bar, and reduced motion keeps it.
      if (element !== page || element !== byHand || currentMotionLevel() !== 'full') {
        nav = navAt(top, end, now);
        page = element;
        setNavSize(0);
        return;
      }
      const next = nextNavScroll(nav, top, end, now);
      nav = next.nav;
      if (next.bounce === null) setNavSize(sizeFor(nav));
      else bounceNav(next.bounce);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    /** Full size: the bar was touched. */
    const growNav = () => {
      const element = scroller();
      nav = navAt(element.scrollTop, element.scrollHeight - element.clientHeight, performance.now());
      setNavSize(0);
    };
    const onPage = () => {
      byHand = null;
      growNav();
      onScroll();
    };
    const onHand = () => {
      byHand = scroller();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('.bottom-nav')) growNav();
      const target = event.target instanceof Element ? (event.target.closest(PRESSABLE) as HTMLElement | null) : null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      target.style.setProperty('--lx', `${((event.clientX - rect.left) / rect.width) * 100}%`);
      target.style.setProperty('--ly', `${((event.clientY - rect.top) / rect.height) * 100}%`);
    };

    // Card taps arm the card-opening animation for the route change they cause.
    const onClick = (event: MouseEvent) => {
      const card = event.target instanceof Element ? (event.target.closest(HERO_SELECTOR) as HTMLElement | null) : null;
      if (!card || card.closest('.modal')) return;
      // A button stretched over a card (e.g. the profile tile) morphs the whole card.
      armHeroTransition((card.closest('.profile-tile, .day-card, .muscle-tile') as HTMLElement | null) ?? card);
    };

    const stopPress = startPress();
    const stopRowLight = startRowLight();
    // Scroll events of an element don't bubble, so they are caught on the way down.
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('touchstart', onHand, { passive: true, capture: true });
    document.addEventListener('wheel', onHand, { passive: true, capture: true });
    window.addEventListener(PAGE_EVENT, onPage);
    document.addEventListener('click', onClick, { capture: true });
    document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
    update();
    return () => {
      stopPress();
      stopRowLight();
      document.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('touchstart', onHand, { capture: true });
      document.removeEventListener('wheel', onHand, { capture: true });
      window.removeEventListener(PAGE_EVENT, onPage);
      document.removeEventListener('click', onClick, { capture: true });
      document.removeEventListener('pointerdown', onPointerDown, { capture: true });
      if (frame) window.cancelAnimationFrame(frame);
      delete root.dataset.scrolled;
    };
  }, []);
}
