import { useEffect } from 'react';
import { HERO_SELECTOR, armHeroTransition } from '../utils/heroTransition';

/** Surfaces that light up under the finger (a soft specular spot follows the touch point). */
const PRESSABLE =
  '.button, .chip-button, .day-card, .muscle-card, .profile-tile, .profile-card, .overview-link, .library-row__open, .exercise-card, .split-option, .leaderboard__item, .stat-card, .segmented__option, .quick-actions__item';

/**
 * Liquid Glass interactions (one listener each, passive, rAF-throttled):
 *  - `html[data-scrolled]` once the page moves, so the floating chrome can deepen its glass;
 *  - `html[data-scroll-dir="down" | "up"]`, so the tab bar can shrink while reading and grow back;
 *  - `--lx` / `--ly` on a pressed surface, the point its light spot grows from.
 * Nothing here causes a React render.
 */
export function useLiquidInteractions(): void {
  useEffect(() => {
    const root = document.documentElement;
    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const scrolled = y > 8;
      // Only touch <html> when something changes: every write restyles the whole page.
      if (scrolled !== ('scrolled' in root.dataset)) {
        if (scrolled) root.dataset.scrolled = '';
        else delete root.dataset.scrolled;
      }
      const delta = y - lastY;
      // Ignore tiny jitter and iOS rubber-banding past the edges.
      if (Math.abs(delta) > 6) {
        let dir: 'down' | 'up' = 'up';
        if (delta > 0 && y > 80) {
          const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
          dir = atBottom ? 'up' : 'down';
        }
        if (root.dataset.scrollDir !== dir) root.dataset.scrollDir = dir;
        lastY = y;
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const onPointerDown = (event: PointerEvent) => {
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

    // A new page always starts with the full tab bar.
    const onHashChange = () => {
      root.dataset.scrollDir = 'up';
      lastY = window.scrollY;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('hashchange', onHashChange);
    document.addEventListener('click', onClick, { capture: true });
    document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('hashchange', onHashChange);
      document.removeEventListener('click', onClick, { capture: true });
      document.removeEventListener('pointerdown', onPointerDown, { capture: true });
      if (frame) window.cancelAnimationFrame(frame);
      delete root.dataset.scrolled;
      delete root.dataset.scrollDir;
    };
  }, []);
}
