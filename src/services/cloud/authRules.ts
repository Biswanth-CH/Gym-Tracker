/*
 * The part of signing in that needs no connection: field checks, messages and what an email link
 * left in the address bar. Kept apart from authService, so the sign-in form shows before the
 * Supabase client has loaded.
 */

export const MIN_PASSWORD_LENGTH = 8;

export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

export function validateCredentials(email: string, password: string): string | null {
  if (!isEmail(email)) return 'Please enter a valid email address.';
  if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  return null;
}

/* ---------- Password recovery callback handling ---------- */

export const RECOVERY_LINK_INVALID_MESSAGE =
  'This email link is invalid, has expired or was already used. Request a new password reset link and open the newest email.';
export const RECOVERY_SESSION_EXPIRED_MESSAGE = 'Your reset session has expired. Request a new password reset link and try again.';
export const RECOVERY_WRONG_BROWSER_MESSAGE =
  'That email link was already used, or was opened in a different browser from the one that requested it. Resetting your password? Request a new link and open it in this browser. Confirming your email? You can sign in now.';
export const PASSWORD_UPDATED_MESSAGE = 'Password updated. Sign in with your new password.';

/** What an auth redirect put in the URL. Never contains tokens beyond the one-time token hash. */
export interface AuthRedirectInfo {
  /** `?code=` (PKCE confirmation or recovery link). */
  hasAuthCode: boolean;
  /** `token_hash` from a recovery link built with the token-hash email template. */
  recoveryTokenHash: string | null;
  /** `type=recovery` was present. */
  isRecoveryLink: boolean;
  /** Friendly message for an error Supabase put in the query string or the hash. */
  errorMessage: string | null;
}

const AUTH_QUERY_PARAMS = ['code', 'token_hash', 'type', 'error', 'error_code', 'error_description', 'sb_flow_id'];

/** The hash is normally a `#/` route; Supabase may instead put `#error=…` (or tokens) there. */
function authHashParams(hash: string): URLSearchParams {
  const body = hash.replace(/^#/, '');
  if (body === '' || body.startsWith('/')) return new URLSearchParams();
  return new URLSearchParams(body);
}

function friendlyRedirectError(code: string | null, description: string | null): string | null {
  if (!code && !description) return null;
  if (code === 'otp_expired' || /expired|invalid/i.test(description ?? '')) return RECOVERY_LINK_INVALID_MESSAGE;
  return description ? description.replace(/\+/g, ' ') : 'That link could not be used. Please try again.';
}

/** Pure parser (unit-tested). Reads both the query string and a non-route hash. */
export function readAuthRedirect(href: string): AuthRedirectInfo {
  const url = new URL(href);
  const hash = authHashParams(url.hash);
  const read = (name: string) => url.searchParams.get(name) ?? hash.get(name);
  const type = read('type');
  const tokenHash = read('token_hash');
  return {
    hasAuthCode: url.searchParams.has('code'),
    recoveryTokenHash: tokenHash && type === 'recovery' ? tokenHash : null,
    isRecoveryLink: type === 'recovery',
    errorMessage: friendlyRedirectError(read('error_code') ?? read('error'), read('error_description')),
  };
}

/**
 * Captured once when the app loads — before Supabase removes `?code=` — so the auth
 * provider can explain failures (expired, reused or other-browser links).
 */
export const INITIAL_AUTH_REDIRECT: AuthRedirectInfo =
  typeof window === 'undefined'
    ? { hasAuthCode: false, recoveryTokenHash: null, isRecoveryLink: false, errorMessage: null }
    : readAuthRedirect(window.location.href);

const RECOVERY_PENDING_KEY = 'gymtrack-password-recovery-pending';

/** Per-tab flag so a reload of the Reset Password screen does not skip the reset. */
export function setRecoveryPending(pending: boolean): void {
  try {
    if (pending) window.sessionStorage.setItem(RECOVERY_PENDING_KEY, '1');
    else window.sessionStorage.removeItem(RECOVERY_PENDING_KEY);
  } catch {
    // Storage blocked (private mode): the in-memory status still drives this tab.
  }
}

export function isRecoveryPending(): boolean {
  try {
    return window.sessionStorage.getItem(RECOVERY_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

/** Removes auth codes, token hashes and auth errors from the address bar (query and hash). */
export function cleanAuthParamsFromUrl(): void {
  const url = new URL(window.location.href);
  const hasQueryParams = AUTH_QUERY_PARAMS.some((param) => url.searchParams.has(param));
  const hashParams = authHashParams(url.hash);
  const hasHashParams = [...hashParams.keys()].some((key) => AUTH_QUERY_PARAMS.includes(key) || key === 'access_token' || key === 'refresh_token');
  if (!hasQueryParams && !hasHashParams) return;
  AUTH_QUERY_PARAMS.forEach((param) => url.searchParams.delete(param));
  const hash = hasHashParams ? '#/' : url.hash;
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${hash}`);
}
