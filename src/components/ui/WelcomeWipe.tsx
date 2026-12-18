import { useEffect, useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { currentMotionLevel } from '../../utils/motion';

/**
 * Welcome animation (Phase 10): a dark wipe across the screen with the GymTrack mark, when
 * the app opens and again when the internet connection comes back. Purely decorative: it
 * never blocks taps (pointer-events: none), lasts about a second, and is skipped when
 * animations are off (reduced motion shows a short fade instead).
 */
export function WelcomeWipe() {
  const [run, setRun] = useState(0);
  const [visible, setVisible] = useState(false);
  const wasOffline = useRef(typeof navigator !== 'undefined' && navigator.onLine === false);

  const play = () => {
    if (currentMotionLevel() === 'off') return;
    setRun((count) => count + 1);
    setVisible(true);
  };

  useEffect(() => {
    play();
    const onOffline = () => {
      wasOffline.current = true;
    };
    const onOnline = () => {
      if (!wasOffline.current) return;
      wasOffline.current = false;
      play();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    const timer = window.setTimeout(() => setVisible(false), currentMotionLevel() === 'reduced' ? 450 : 1300);
    return () => window.clearTimeout(timer);
  }, [visible, run]);

  if (!visible) return null;
  return (
    <div key={run} className={`welcome-wipe welcome-wipe--${currentMotionLevel()}`} aria-hidden="true" data-testid="welcome-wipe">
      <div className="welcome-wipe__mark">
        <span className="welcome-wipe__logo">
          <Dumbbell size={26} strokeWidth={2.6} />
        </span>
        <span className="welcome-wipe__name">
          Gym<span>Track</span>
        </span>
      </div>
    </div>
  );
}
