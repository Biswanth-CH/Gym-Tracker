import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { AUTH_STORAGE_KEY } from '../lib/supabaseConfig';
import { clearActiveProfileSelection } from '../services/activeProfileSession';
import {
  INITIAL_AUTH_REDIRECT,
  PASSWORD_UPDATED_MESSAGE,
  RECOVERY_SESSION_EXPIRED_MESSAGE,
  RECOVERY_WRONG_BROWSER_MESSAGE,
  cleanAuthParamsFromUrl,
  isRecoveryPending,
  setRecoveryPending,
} from '../services/cloud/authRules';
import { errorMessage } from '../services/cloud/cloudErrors';
import { profileUnlockSession } from '../services/profileUnlockSession';
import { tabLocks } from '../services/tabLocks';
import { whenIdle } from '../utils/whenIdle';

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in' | 'recovery';

export interface AuthUser {
  id: string;
  email: string;
}

/** One-off message for the sign-in screen (e.g. "session expired", "password updated"). */
export interface AuthNotice {
  tone: 'error' | 'success';
  message: string;
}

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  notice: AuthNotice | null;
  /** The account's data is deleted, its login not yet. `problem` says why it stopped. */
  deletion: { problem: string | null } | null;
}

/*
 * Who is signed in, kept outside React and read with useSyncExternalStore. It starts listening
 * before the first render, so an answer that comes early is never missed.
 *
 * The Supabase client is a separate download. Without a stored session or an email link there is
 * nothing to ask it, so the sign-in form shows straight away and the client loads behind it.
 *
 * Password recovery
 *  - PKCE link (`?code=`): supabase-js exchanges it and emits PASSWORD_RECOVERY.
 *  - token-hash link (`?token_hash=…&type=recovery`): verified here with verifyOtp,
 *    which also emits PASSWORD_RECOVERY. Works in any browser.
 *  - A per-tab flag keeps the Reset Password screen after a reload.
 *  - Expired / reused / other-browser links end on Sign In with a clear message.
 */

let state: AuthState = {
  status: 'loading',
  user: null,
  notice: INITIAL_AUTH_REDIRECT.errorMessage ? { tone: 'error', message: INITIAL_AUTH_REDIRECT.errorMessage } : null,
  deletion: null,
};
const listeners = new Set<() => void>();
let started = false;
let manualSignOut = false;
/** A token-hash link is being checked: stay on the loading screen until that is decided. */
let verifyingLink = false;
/** What the status is while `verifyingLink` hides it. */
let settledStatus: AuthStatus = 'loading';

type Backend = typeof import('./backend');
let backend: Promise<Backend> | null = null;
export function loadBackend(): Promise<Backend> {
  backend ??= import('./backend').catch(() => {
    backend = null; // try again next time
    throw new TypeError('Failed to fetch');
  });
  return backend;
}

function setState(patch: Partial<AuthState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function setStatus(status: AuthStatus, user: AuthUser | null, notice = state.notice): void {
  if (backend && settledStatus === status && state.user?.id === user?.id && state.user?.email === user?.email && notice === state.notice) return;
  settledStatus = status;
  setState({ status: verifyingLink && status !== 'recovery' ? 'loading' : status, user, notice, deletion: user ? state.deletion : null });
  if (backend) void backend.then(followAccount, () => undefined);
}

/** Cloud sync follows the signed-in account (never during password recovery). */
function followAccount({ cloudStore }: Backend): void {
  if (settledStatus === 'signed-in' && state.user) void cloudStore.start(state.user.id);
  else if (settledStatus !== 'loading') cloudStore.stop();
}

/** The account of the session kept on this device, whether or not it can be renewed right now. */
export function storedUser(): AuthUser | null {
  try {
    const session = JSON.parse(window.localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null') as { user?: { id?: unknown; email?: unknown } } | null;
    return typeof session?.user?.id === 'string' ? { id: session.user.id, email: typeof session.user.email === 'string' ? session.user.email : '' } : null;
  } catch {
    return null;
  }
}

function onAuthChange(event: AuthChangeEvent, session: Session | null): void {
  const user = session?.user ? { id: session.user.id, email: session.user.email ?? '' } : null;
  if (event === 'PASSWORD_RECOVERY' && user) {
    setRecoveryPending(true);
    setStatus('recovery', user);
  } else if (user) {
    const recovering = settledStatus === 'recovery' || isRecoveryPending();
    setStatus(recovering ? 'recovery' : 'signed-in', user);
    // The session was renewed after a time without connection: get what couldn't be read then.
    if (event === 'TOKEN_REFRESHED' && !recovering) {
      void loadBackend().then(({ cloudStore }) => {
        if (cloudStore.getSnapshot().phase === 'error') void cloudStore.refreshAll();
      });
    }
  } else if (event === 'INITIAL_SESSION' && !isRecoveryPending() && storedUser()) {
    // Still signed in, but the session can't be renewed without a connection. supabase-js keeps trying.
    setStatus('signed-in', storedUser());
  } else {
    let notice = state.notice;
    if (event === 'SIGNED_OUT' && !manualSignOut) {
      if (settledStatus === 'recovery' || isRecoveryPending()) notice = { tone: 'error', message: RECOVERY_SESSION_EXPIRED_MESSAGE };
      else if (settledStatus === 'signed-in') notice = { tone: 'error', message: 'Your session has ended. Please sign in again.' };
    }
    if (event === 'INITIAL_SESSION' && INITIAL_AUTH_REDIRECT.hasAuthCode && !INITIAL_AUTH_REDIRECT.errorMessage && !INITIAL_AUTH_REDIRECT.recoveryTokenHash) {
      // A `?code=` that produced no session: the PKCE verifier lives in another browser,
      // or the link was already used.
      notice = { tone: 'error', message: RECOVERY_WRONG_BROWSER_MESSAGE };
    }
    setRecoveryPending(false);
    profileUnlockSession.clearUnlockedProfiles();
    tabLocks.closeAll();
    manualSignOut = false;
    setStatus('signed-out', null, notice);
  }
  window.setTimeout(cleanAuthParamsFromUrl, 0);
}

async function listen(): Promise<void> {
  const loaded = await loadBackend();
  const { onAuthChange: subscribe, verifyRecoveryToken } = loaded;
  followAccount(loaded);
  // Never call Supabase from inside this callback (it can deadlock the client).
  subscribe(onAuthChange);
  const tokenHash = INITIAL_AUTH_REDIRECT.recoveryTokenHash;
  if (!tokenHash) return;
  try {
    await verifyRecoveryToken(tokenHash);
  } catch (error) {
    setState({ notice: { tone: 'error', message: errorMessage(error, 'This password reset link could not be used.') } });
  } finally {
    verifyingLink = false;
    setState({ status: settledStatus });
    window.setTimeout(cleanAuthParamsFromUrl, 0);
  }
}

/** Call once, before the first render. */
export function startAuth(): void {
  if (started) return;
  started = true;
  const { hasAuthCode, recoveryTokenHash } = INITIAL_AUTH_REDIRECT;
  verifyingLink = recoveryTokenHash !== null;
  const fromLink = hasAuthCode || recoveryTokenHash !== null || isRecoveryPending();
  const user = storedUser();
  const nothingToAsk = !user && !fromLink;
  // The session kept here decides what is drawn first. Only the sign-in server can end it, and every
  // request for data still needs a valid one.
  if (nothingToAsk) setStatus('signed-out', null);
  else if (user && !fromLink) setStatus('signed-in', user);
  const begin = (attempt = 0) => {
    listen().catch(() => {
      // The client didn't load (no connection yet). The form is usable, so keep trying quietly.
      window.setTimeout(() => begin(attempt + 1), Math.min(30_000, 1000 * 2 ** attempt));
    });
  };
  if (nothingToAsk) whenIdle(() => begin()); // the form first
  else begin();
}

async function endSession(nextNotice: AuthNotice | null): Promise<void> {
  manualSignOut = true;
  clearActiveProfileSelection();
  profileUnlockSession.clearUnlockedProfiles();
  tabLocks.closeAll();
  setRecoveryPending(false);
  const { cloudStore, signOut } = await loadBackend();
  cloudStore.stop();
  try {
    await signOut();
  } finally {
    setStatus('signed-out', null, nextNotice);
  }
}

/**
 * Deletes the signed-in account for good. Rejects while nothing is deleted yet (a wrong password, no
 * connection). From then on `deletion` says how it goes, and calling it again finishes the rest.
 */
async function deleteAccount(password: string): Promise<void> {
  const { user } = state;
  if (!user) return;
  const { cloudStore, confirmAccountPassword, deleteAccountData, deleteAccountPictures, deleteLogin, forgetAccount } = await loadBackend();
  await confirmAccountPassword(user.email, password);
  const profileIds = cloudStore.getSnapshot().profiles.map((profile) => profile.id);
  await deleteAccountData();
  setState({ deletion: { problem: null } });
  cloudStore.stop();
  forgetAccount(user.id, profileIds);
  try {
    await deleteAccountPictures(user.id);
    await deleteLogin();
  } catch (error) {
    setState({ deletion: { problem: errorMessage(error, 'Something went wrong. Try again.') } });
    return;
  }
  // The server no longer knows this session, so only the copy on this phone is left to remove.
  await endSession({ tone: 'success', message: 'Your account is deleted. You can create a new one with the same email.' }).catch(() => undefined);
}

export const authStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: (): AuthState => state,
  setNotice: (notice: AuthNotice | null) => setState({ notice }),
  /** Logout Account: stops sync, clears the active profile, signs out of Supabase on this device. */
  signOut: () => endSession(null),
  deleteAccount,
  /** After the new password is saved: sign out and return to Sign In with a success message. */
  completePasswordRecovery: () => endSession({ tone: 'success', message: PASSWORD_UPDATED_MESSAGE }).catch(() => undefined),
  /** Leave the Reset Password screen without changing the password. */
  cancelPasswordRecovery: (reason?: 'expired') =>
    endSession(reason === 'expired' ? { tone: 'error', message: RECOVERY_SESSION_EXPIRED_MESSAGE } : null).catch(() => undefined),
};
