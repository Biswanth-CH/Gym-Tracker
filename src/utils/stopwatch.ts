/**
 * Shared stopwatch (Timer tab in the Profiles section). Pure state helpers plus a tiny in-memory
 * store, so it keeps running while you switch tabs. Nothing is saved anywhere.
 */
export interface StopwatchState {
  /** When the current run started (ms epoch), or null while stopped. */
  startedAt: number | null;
  /** Time banked from earlier runs. */
  elapsedMs: number;
  /** Lap split times (total elapsed at each lap), oldest first. */
  laps: number[];
}

export const idleStopwatch = (): StopwatchState => ({ startedAt: null, elapsedMs: 0, laps: [] });

export function stopwatchElapsed(state: StopwatchState, now: number): number {
  return state.elapsedMs + (state.startedAt === null ? 0 : Math.max(0, now - state.startedAt));
}

export function startStopwatch(state: StopwatchState, now: number): StopwatchState {
  return state.startedAt === null ? { ...state, startedAt: now } : state;
}

export function pauseStopwatch(state: StopwatchState, now: number): StopwatchState {
  return state.startedAt === null ? state : { ...state, startedAt: null, elapsedMs: stopwatchElapsed(state, now) };
}

export function lapStopwatch(state: StopwatchState, now: number): StopwatchState {
  return state.startedAt === null ? state : { ...state, laps: [...state.laps, stopwatchElapsed(state, now)] };
}

/** 83_456 → "1:23.45"; an hour or more → "1:02:03.45". */
export function formatStopwatch(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 10));
  const centis = total % 100;
  const seconds = Math.floor(total / 100) % 60;
  const minutes = Math.floor(total / 6000) % 60;
  const hours = Math.floor(total / 360000);
  const cs = String(centis).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${ss}.${cs}` : `${minutes}:${ss}.${cs}`;
}

let current = idleStopwatch();
const listeners = new Set<() => void>();

export const stopwatchStore = {
  get: () => current,
  set(next: StopwatchState) {
    current = next;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
