import { useEffect, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { currentMotionLevel } from '../../utils/motion';

/** Fired when the landing cover starts to lift, so the page's entrance animations play as it is revealed. */
export const INK_REVEAL_EVENT = 'gymtrack:ink-reveal';

/** Landing timings (ms): the mark arrives, holds, then the cover lifts away. */
export const INTRO_TIMING = { reveal: 760, total: 1180 } as const;
/** How long the zoom-in on opening a profile lasts (ms). */
export const ZOOM_ENTER_MS = 420;

let zoomTimer = 0;

/**
 * Opening a profile: the next page zooms in gently from slightly smaller (transform and opacity
 * only, so it stays smooth at 60 Hz and in low power mode). Navigates straight away.
 */
export function zoomIntoPage(open: () => void): void {
  const root = document.documentElement;
  if (currentMotionLevel() === 'off') {
    open();
    return;
  }
  window.clearTimeout(zoomTimer);
  root.dataset.enter = 'zoom';
  open();
  zoomTimer = window.setTimeout(() => {
    delete root.dataset.enter;
  }, ZOOM_ENTER_MS + 80);
}

/**
 * Landing: a deep black ink cover with the GymTrack mark, which then lifts away (one full-screen
 * layer fading and swelling slightly). Only transform and opacity animate, so the GPU does it all
 * and nothing is redrawn per frame: no blinking or stutter at 60 Hz or in low power mode.
 * Plays once per launch; a quick fade when motion is reduced; skipped when motion is off.
 */
export function InkIntro() {
  const [visible, setVisible] = useState(() => currentMotionLevel() !== 'off');

  useEffect(() => {
    if (!visible) return undefined;
    const root = document.documentElement;
    const reduced = currentMotionLevel() === 'reduced';
    root.dataset.intro = 'playing';
    const reveal = () => {
      if (root.dataset.intro !== 'playing') return;
      delete root.dataset.intro;
      window.dispatchEvent(new Event(INK_REVEAL_EVENT));
    };
    const revealTimer = window.setTimeout(reveal, reduced ? 120 : INTRO_TIMING.reveal);
    const doneTimer = window.setTimeout(() => setVisible(false), reduced ? 460 : INTRO_TIMING.total);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(doneTimer);
      reveal();
    };
    // One run per launch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;
  const reduced = currentMotionLevel() === 'reduced';
  return (
    <div className={`ink-intro${reduced ? ' ink-intro--reduced' : ''}`} aria-hidden="true" data-testid="welcome-wipe">
      <div className="ink-intro__mark">
        <span className="ink-intro__logo">
          <Dumbbell size={26} strokeWidth={2.6} />
        </span>
        <span className="ink-intro__name">
          Gym<span>Track</span>
        </span>
      </div>
    </div>
  );
}
