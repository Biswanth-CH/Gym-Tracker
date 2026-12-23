/**
 * What the PIN of a profile locks on this device: the whole profile, or only some of its tabs.
 *
 * The choice is kept on this device. Only tab names are kept, never a PIN. Without a choice, or with
 * one that can't be read, the whole profile is locked. It is read when the app starts, before the
 * first screen is drawn. This is a privacy lock inside a signed-in account: the server protects the data.
 */
export const LOCKABLE_TABS = ['weekly', 'consistency', 'library', 'settings'] as const;
export type LockableTab = (typeof LOCKABLE_TABS)[number];
export type LockChoice = 'profile' | readonly LockableTab[];

/** What a PIN opens: a tab, or the Security page, which always asks. */
export type LockedArea = LockableTab | 'security';

const CHOICES_KEY = 'gymtrack-tab-locks';
/** Away for longer than this and the opened tabs are locked again (ms). */
export const RELOCK_AFTER_MS = 60_000;

const isTab = (value: unknown): value is LockableTab => (LOCKABLE_TABS as readonly unknown[]).includes(value);

/** The stored choices. Anything that is not a clean list of tabs is left out, so it locks the whole profile. */
export function parseLockChoices(stored: string | null): ReadonlyMap<string, readonly LockableTab[]> {
  const choices = new Map<string, readonly LockableTab[]>();
  try {
    const parsed: unknown = JSON.parse(stored ?? '{}');
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return choices;
    for (const [profileId, tabs] of Object.entries(parsed)) {
      if (Array.isArray(tabs) && tabs.length > 0 && tabs.every(isTab)) choices.set(profileId, LOCKABLE_TABS.filter((tab) => tabs.includes(tab)));
    }
  } catch {
    // Damaged: every profile is locked as a whole.
  }
  return choices;
}

function readChoices(): ReadonlyMap<string, readonly LockableTab[]> {
  try {
    return parseLockChoices(window.localStorage.getItem(CHOICES_KEY));
  } catch {
    return new Map();
  }
}

export interface TabLockState {
  choices: ReadonlyMap<string, readonly LockableTab[]>;
  /** Areas opened with the PIN during this visit, as `<profile>:<area>`. Never stored, so a reload asks again. */
  open: ReadonlySet<string>;
}

let state: TabLockState = { choices: typeof window === 'undefined' ? new Map() : readChoices(), open: new Set() };
const listeners = new Set<() => void>();

function set(next: Partial<TabLockState>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

const areaKey = (profileId: string, area: LockedArea) => `${profileId}:${area}`;

export const tabLocks = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: (): TabLockState => state,
  choiceFor: (profileId: string): LockChoice => state.choices.get(profileId) ?? 'profile',
  isOpen: (profileId: string, area: LockedArea): boolean => state.open.has(areaKey(profileId, area)),
  choose(profileId: string, choice: LockChoice): void {
    const choices = new Map(state.choices);
    if (choice === 'profile' || choice.length === 0) choices.delete(profileId);
    else choices.set(profileId, LOCKABLE_TABS.filter((tab) => choice.includes(tab)));
    try {
      if (choices.size === 0) window.localStorage.removeItem(CHOICES_KEY);
      else window.localStorage.setItem(CHOICES_KEY, JSON.stringify(Object.fromEntries(choices)));
    } catch {
      // Storage blocked: the choice holds until the app is closed, then the whole profile is locked.
    }
    set({ choices });
  },
  open(profileId: string, ...areas: LockedArea[]): void {
    set({ open: new Set([...state.open, ...areas.map((area) => areaKey(profileId, area))]) });
  },
  /** The Security page was left: it asks again next time. */
  closeSecurity(): void {
    const open = [...state.open].filter((key) => !key.endsWith(':security'));
    if (open.length < state.open.size) set({ open: new Set(open) });
  },
  closeAll(): void {
    if (state.open.size > 0) set({ open: new Set() });
  },
};

/** Locks every opened tab again once the app was in the background for a minute. Call once at the start. */
export function relockInBackground(): void {
  let hiddenAt: number | null = null;
  let timer = 0;
  const check = () => {
    window.clearTimeout(timer);
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      // A phone may pause this, so the time is also checked on the way back.
      timer = window.setTimeout(tabLocks.closeAll, RELOCK_AFTER_MS);
      return;
    }
    if (hiddenAt !== null && Date.now() - hiddenAt >= RELOCK_AFTER_MS) tabLocks.closeAll();
    hiddenAt = null;
  };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', check);
}
