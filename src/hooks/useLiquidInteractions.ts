import { useEffect } from 'react';
import { HERO_SELECTOR, armHeroTransition } from '../utils/heroTransition';
import { currentMotionLevel } from '../utils/motion';
import { startPress } from '../utils/press';
import { nextNavSize, type NavScroll } from '../utils/navSize';
import { scroller } from '../utils/scroller';
import { PAGE_EVENT } from './useHashRoute';

/** Surfaces that light up under the finger (a soft specular spot follows the touch point). */
const PRESSABLE =
  '.button, .chip-button, .day-card, .muscle-card, .profile-tile, .profile-card, .overview-link, .library-row__open, .exercise-card, .split-option, .leaderboard__item, .stat-card, .segmented__option, .quick-actions__item';

/**
 * Liquid Glass interactions (one listener each, passive, rAF-throttled):
 *  - `html[data-scrolled]` once the page moves, so the floating chrome can deepen its glass;
 *  - `data-compact` on the bottom bar, so it shrinks while reading and grows back (utils/navSize);
 *  - `--lx` / `--ly` on a pressed surface, the point its light spot grows from.
 * Nothing here causes a React render.
 */
export function useLiquidInteractions(): void {
  useEffect(() => {
    const root = document.documentElement;
    let nav: NavScroll = { top: 0, turn: 0, compact: false };
    let page: HTMLElement | null = null;
    let frame = 0;

    /** Straight on the bar: a change on <html> would restyle the whole page. */
    const showNavSize = () => document.querySelector('.bottom-nav')?.toggleAttribute('data-compact', nav.compact);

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
      // A new page starts with the full bar.
      nav = element !== page ? { top, turn: top, compact: false } : nextNavSize(nav, top, element.scrollHeight - element.clientHeight, currentMotionLevel() !== 'full');
      page = element;
      showNavSize();
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    /** Full size: the bar was touched, or another page opened. */
    const growNav = () => {
      const { scrollTop: top } = scroller();
      nav = { top, turn: top, compact: false };
      showNavSize();
      onScroll();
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
      armHeroTransition((card.closest('.profile-tile, .day-card, .muscle-card') as HTMLElement | null) ?? card);
    };

    const stopPress = startPress();
    // Scroll events of an element don't bubble, so they are caught on the way down.
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener(PAGE_EVENT, growNav);
    document.addEventListener('click', onClick, { capture: true });
    document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
    update();
    return () => {
      stopPress();
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener(PAGE_EVENT, growNav);
      document.removeEventListener('click', onClick, { capture: true });
      document.removeEventListener('pointerdown', onPointerDown, { capture: true });
      if (frame) window.cancelAnimationFrame(frame);
      delete root.dataset.scrolled;
    };
  }, []);
}
