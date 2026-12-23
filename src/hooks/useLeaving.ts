import { useEffect, useRef, useState } from 'react';
import { currentMotionLevel } from '../utils/motion';

/** How long a dialog or menu takes to go back to where it came from (`grow-out` in shell.css). */
export const EXIT_MS = 200;

/** True for a moment after `isOpen` turns false, so the closing can be seen. */
export function useLeaving(isOpen: boolean): boolean {
  const [leaving, setLeaving] = useState(false);
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    const closes = wasOpen.current && !isOpen && currentMotionLevel() !== 'off';
    wasOpen.current = isOpen;
    setLeaving(closes);
    if (!closes) return undefined;
    const timer = window.setTimeout(() => setLeaving(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen]);
  return leaving;
}
