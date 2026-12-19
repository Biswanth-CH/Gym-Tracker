/**
 * Rest timer state (Phase 9). Pure functions over timestamps: a running timer stores WHEN it
 * ends, not a counter, so it stays exact while the tab is in the background (timers there are
 * throttled) and after the screen wakes up — the remaining time is always `endsAt − now`.
 */

export type RestTimerStatus = 'idle' | 'running' | 'paused' | 'done';

export interface RestTimerState {
  status: RestTimerStatus;
  /** Chosen rest length. */
  durationMs: number;
  /** Epoch ms when a running timer finishes. */
  endsAt: number | null;
  /** Time left while paused (or the full duration when idle). */
  remainingMs: number;
}

export const REST_PRESETS_SECONDS = [60, 90, 120, 150, 180] as const;
export const MIN_REST_MS = 10_000;
export const MAX_REST_MS = 15 * 60_000;
export const DEFAULT_REST_MS = 90_000;

const clampDuration = (ms: number) => Math.min(MAX_REST_MS, Math.max(MIN_REST_MS, Math.round(ms / 1000) * 1000));

export function idleTimer(durationMs = DEFAULT_REST_MS): RestTimerState {
  const duration = clampDuration(durationMs);
  return { status: 'idle', durationMs: duration, endsAt: null, remainingMs: duration };
}

export function startTimer(state: RestTimerState, now: number): RestTimerState {
  return { status: 'running', durationMs: state.durationMs, endsAt: now + state.durationMs, remainingMs: state.durationMs };
}

export function pauseTimer(state: RestTimerState, now: number): RestTimerState {
  if (state.status !== 'running' || state.endsAt === null) return state;
  const remainingMs = Math.max(0, state.endsAt - now);
  return remainingMs === 0 ? { ...state, status: 'done', endsAt: null, remainingMs: 0 } : { ...state, status: 'paused', endsAt: null, remainingMs };
}

export function resumeTimer(state: RestTimerState, now: number): RestTimerState {
  if (state.status !== 'paused') return state;
  return { ...state, status: 'running', endsAt: now + state.remainingMs };
}

export function resetTimer(state: RestTimerState): RestTimerState {
  return idleTimer(state.durationMs);
}

/** Changes the rest length (idle / done only — a running timer keeps its time). */
export function setTimerDuration(state: RestTimerState, durationMs: number): RestTimerState {
  if (state.status === 'running' || state.status === 'paused') return state;
  return idleTimer(durationMs);
}

/** Adds (or removes) time; on a running timer it moves the end time. */
export function adjustTimer(state: RestTimerState, deltaMs: number, now: number): RestTimerState {
  if (state.status === 'running' && state.endsAt !== null) {
    const endsAt = Math.max(now + 1000, state.endsAt + deltaMs);
    return { ...state, endsAt, durationMs: Math.max(state.durationMs, endsAt - now) };
  }
  if (state.status === 'paused') {
    const remainingMs = Math.max(1000, state.remainingMs + deltaMs);
    return { ...state, remainingMs, durationMs: Math.max(state.durationMs, remainingMs) };
  }
  return idleTimer(state.durationMs + deltaMs);
}

/** Time left right now. */
export function remainingMs(state: RestTimerState, now: number): number {
  if (state.status === 'running' && state.endsAt !== null) return Math.max(0, state.endsAt - now);
  if (state.status === 'done') return 0;
  return state.remainingMs;
}

/** Marks a running timer as done once its end time has passed. */
export function settleTimer(state: RestTimerState, now: number): RestTimerState {
  if (state.status === 'running' && state.endsAt !== null && state.endsAt <= now) return { ...state, status: 'done', endsAt: null, remainingMs: 0 };
  return state;
}

/** 0 → 1 share of the rest that has passed (for the circular progress). */
export function timerProgress(state: RestTimerState, now: number): number {
  if (state.status === 'done') return 1;
  if (state.durationMs <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - remainingMs(state, now) / state.durationMs));
}

/** "1:30", "0:05" — rounded up so it never shows 0:00 while time remains. */
export function formatTimer(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Restores a stored timer defensively (sessionStorage is external data). */
export function parseTimerState(raw: string | null, now: number): RestTimerState {
  if (!raw) return idleTimer();
  try {
    const value = JSON.parse(raw) as Partial<RestTimerState>;
    const durationMs = typeof value.durationMs === 'number' ? clampDuration(value.durationMs) : DEFAULT_REST_MS;
    const status = value.status;
    if (status === 'running' && typeof value.endsAt === 'number') return settleTimer({ status, durationMs, endsAt: value.endsAt, remainingMs: durationMs }, now);
    if (status === 'paused' && typeof value.remainingMs === 'number' && value.remainingMs > 0) {
      return { status, durationMs, endsAt: null, remainingMs: Math.min(value.remainingMs, MAX_REST_MS) };
    }
    if (status === 'done') return { status, durationMs, endsAt: null, remainingMs: 0 };
    return idleTimer(durationMs);
  } catch {
    return idleTimer();
  }
}
