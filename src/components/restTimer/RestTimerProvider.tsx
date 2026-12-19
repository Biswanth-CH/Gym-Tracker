import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { haptic } from '../../utils/haptics';
import {
  adjustTimer,
  idleTimer,
  parseTimerState,
  pauseTimer,
  resetTimer,
  resumeTimer,
  setTimerDuration,
  settleTimer,
  startTimer,
  type RestTimerState,
} from '../../utils/restTimer';
import { RestTimerIsland } from './RestTimerIsland';
import { RestTimerPanel } from './RestTimerPanel';

/**
 * App-wide rest timer (Phase 9): keeps running while you move between pages, survives a page
 * reload (sessionStorage) and finishes on time in a background tab. Exactly one timeout is
 * scheduled for the end time; the panel animates only while it is open.
 */

interface RestTimerContextValue {
  state: RestTimerState;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  setDuration: (ms: number) => void;
  adjust: (deltaMs: number) => void;
  /** Screen-reader announcement ("Rest complete", …). */
  announcement: string;
  /** True while the timer is shown in full on a page (the shared Timer tab), so the island stays hidden. */
  shownOnPage: boolean;
  setShownOnPage: (shown: boolean) => void;
  /** Stop the timer and put it away (island and card). */
  dismiss: () => void;
}

const RestTimerContext = createContext<RestTimerContextValue | null>(null);
const STORAGE_KEY = 'gymtrack-rest-timer';

function load(): RestTimerState {
  try {
    return parseTimerState(window.sessionStorage.getItem(STORAGE_KEY), Date.now());
  } catch {
    return idleTimer();
  }
}

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RestTimerState>(load);
  const [isOpen, setIsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [shownOnPage, setShownOnPage] = useState(false);
  const timeoutRef = useRef<number | undefined>(undefined);

  // Persist (so a reload keeps the timer) — tiny JSON, only on state changes.
  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Not remembered in private mode.
    }
  }, [state]);

  // One timeout for the end time; re-checked when the tab becomes visible again.
  useEffect(() => {
    window.clearTimeout(timeoutRef.current);
    if (state.status !== 'running' || state.endsAt === null) return undefined;
    const finish = () => {
      setState((current) => {
        const settled = settleTimer(current, Date.now());
        if (settled.status === 'done' && current.status === 'running') {
          haptic('complete');
          setAnnouncement('Rest complete. Time for your next set.');
        }
        return settled;
      });
    };
    timeoutRef.current = window.setTimeout(finish, Math.max(0, state.endsAt - Date.now()));
    const onVisible = () => {
      if (document.visibilityState === 'visible') finish();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timeoutRef.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [state.status, state.endsAt]);

  const start = useCallback(() => {
    haptic('tap');
    setState((current) => {
      const next = startTimer(current, Date.now());
      setAnnouncement(`Rest timer started for ${Math.round(next.durationMs / 1000)} seconds.`);
      return next;
    });
  }, []);
  const pause = useCallback(() => {
    setState((current) => pauseTimer(current, Date.now()));
    setAnnouncement('Rest timer paused.');
  }, []);
  const resume = useCallback(() => {
    setState((current) => resumeTimer(current, Date.now()));
    setAnnouncement('Rest timer resumed.');
  }, []);
  const reset = useCallback(() => {
    setState((current) => resetTimer(current));
    setAnnouncement('Rest timer reset.');
  }, []);
  const setDuration = useCallback((ms: number) => setState((current) => setTimerDuration(current, ms)), []);
  const adjust = useCallback((deltaMs: number) => setState((current) => adjustTimer(current, deltaMs, Date.now())), []);
  const open = useCallback(() => setIsOpen(true), []);
  const dismiss = useCallback(() => {
    haptic('tap');
    setState((current) => resetTimer(current));
    setIsOpen(false);
    setAnnouncement('Rest timer dismissed.');
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo<RestTimerContextValue>(
    () => ({ state, isOpen, open, close, start, pause, resume, reset, setDuration, adjust, announcement, shownOnPage, setShownOnPage, dismiss }),
    [state, isOpen, open, close, start, pause, resume, reset, setDuration, adjust, announcement, shownOnPage, dismiss],
  );

  return (
    <RestTimerContext.Provider value={value}>
      {children}
      <RestTimerPanel />
      <RestTimerIsland />
      <p className="visually-hidden" role="status" aria-live="polite" data-testid="rest-timer-announcer">
        {announcement}
      </p>
    </RestTimerContext.Provider>
  );
}

export function useRestTimer(): RestTimerContextValue {
  const context = useContext(RestTimerContext);
  if (!context) throw new Error('useRestTimer must be used inside RestTimerProvider.');
  return context;
}
