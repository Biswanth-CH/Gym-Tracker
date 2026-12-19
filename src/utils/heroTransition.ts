import { currentMotionLevel } from './motion';

/**
 * Card-opening animation (Liquid Glass): the card you tap grows into the page it opens, using the
 * browser's View Transitions API (Safari 18+, Chrome 111+). Older browsers keep the normal
 * slide-in. Only forward taps on cards arm it; Back uses the slide.
 */

/** Cards that open a page. */
export const HERO_SELECTOR =
  '.day-card, .profile-tile, .profile-card, .muscle-card, .exercise-card, .library-row__open, .region-card, .split-option';

const ARM_WINDOW_MS = 900;
let armed: { element: HTMLElement; at: number } | null = null;

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

export function heroTransitionsSupported(): boolean {
  return typeof document !== 'undefined' && typeof (document as ViewTransitionDocument).startViewTransition === 'function';
}

/** Remember the card that was just tapped; the next route change grows it into the new page. */
export function armHeroTransition(element: HTMLElement): void {
  armed = { element, at: performance.now() };
}

/**
 * Runs `update` (the route change) inside a view transition when a card was tapped moments ago.
 * Returns false when it didn't (no card, unsupported browser, motion reduced / off) so the
 * caller applies the update itself.
 */
export function runHeroTransition(update: () => void): boolean {
  const card = armed;
  armed = null;
  if (!card || performance.now() - card.at > ARM_WINDOW_MS || !card.element.isConnected) return false;
  if (!heroTransitionsSupported() || currentMotionLevel() !== 'full') return false;
  const root = document.documentElement;
  if (root.dataset.intro === 'playing') return false;

  card.element.style.setProperty('view-transition-name', 'lg-hero');
  root.dataset.hero = 'running';
  const transition = (document as ViewTransitionDocument).startViewTransition!(() => {
    card.element.style.removeProperty('view-transition-name');
    update();
    // The new page itself is the other end of the morph.
    const page = document.querySelector<HTMLElement>('.page-transition > .page, .page-transition .page');
    page?.style.setProperty('view-transition-name', 'lg-hero');
  });
  transition.finished.finally(() => {
    document.querySelectorAll<HTMLElement>('.page').forEach((page) => page.style.removeProperty('view-transition-name'));
    delete root.dataset.hero;
  });
  return true;
}
