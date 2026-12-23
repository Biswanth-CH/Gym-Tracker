import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { getSupabase } from '../../lib/supabaseClient';
import { getAppUrl } from '../../lib/supabaseConfig';
import { RECOVERY_LINK_INVALID_MESSAGE, RECOVERY_SESSION_EXPIRED_MESSAGE } from './authRules';
import { CloudError, toCloudError } from './cloudErrors';

/** Email / password authentication via Supabase Auth. */

function friendlyAuthError(error: unknown, fallback: string): CloudError {
  const message = typeof (error as { message?: unknown })?.message === 'string' ? (error as { message: string }).message : '';
  if (/invalid login credentials/i.test(message)) return new CloudError('Incorrect email or password.', 'auth');
  if (/email not confirmed/i.test(message)) return new CloudError('Confirm your email first. The link is in your inbox.', 'auth');
  if (/already registered|already exists/i.test(message)) return new CloudError('An account with this email already exists. Try signing in.', 'conflict');
  if (/rate limit|too many/i.test(message)) return new CloudError('Too many attempts. Please wait a minute and try again.', 'auth');
  if (/password/i.test(message) && /least|weak|short/i.test(message)) return new CloudError(message, 'validation');
  return toCloudError(error, fallback);
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw friendlyAuthError(error, 'Could not sign in.');
}

/** Returns true when the account needs email confirmation before first sign-in. */
export async function signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await getSupabase().auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: getAppUrl() },
  });
  if (error) throw friendlyAuthError(error, 'Could not create the account.');
  return { needsConfirmation: !data.session };
}

/** Signs out on this device only. Other devices stay signed in. */
export async function signOut(): Promise<void> {
  const { error } = await getSupabase().auth.signOut({ scope: 'local' });
  if (error) throw friendlyAuthError(error, 'Could not sign out.');
}

/**
 * Sends the recovery email. The link returns to this app (production or localhost —
 * both must be in Supabase → Authentication → URL Configuration → Redirect URLs).
 * With PKCE the link carries `?code=…` and only works in the browser that asked for it;
 * a `token_hash` email template (see SUPABASE_SETUP.md) works in any browser.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: getAppUrl() });
  if (error) throw friendlyAuthError(error, 'Could not send the reset email.');
}

/** Exchanges a `token_hash` recovery link for a recovery session (emits PASSWORD_RECOVERY). */
export async function verifyRecoveryToken(tokenHash: string): Promise<void> {
  const { error } = await getSupabase().auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
  if (error) throw new CloudError(RECOVERY_LINK_INVALID_MESSAGE, 'auth');
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ password });
  if (!error) return;
  const message = typeof error.message === 'string' ? error.message : '';
  if (/session.*missing|not authenticated|jwt|expired/i.test(message) || error.status === 401 || error.status === 403) {
    throw new CloudError(RECOVERY_SESSION_EXPIRED_MESSAGE, 'auth');
  }
  if (/different from the old|same.*password|should be different/i.test(message)) {
    throw new CloudError('Choose a password that is different from your current one.', 'validation');
  }
  throw friendlyAuthError(error, 'Could not update the password.');
}

export function onAuthChange(callback: (event: AuthChangeEvent, session: Session | null) => void): () => void {
  const { data } = getSupabase().auth.onAuthStateChange(callback);
  return () => data.subscription.unsubscribe();
}

/**
 * Re-checks the account password (Forgot PIN). Signing in again issues a fresh session
 * whose JWT `amr` timestamp the database checks before it allows a PIN reset.
 */
export async function confirmAccountPassword(email: string, password: string): Promise<void> {
  if (!email) throw new CloudError('Your account email is unknown. Sign out and sign in again.', 'auth');
  const { error } = await getSupabase().auth.signInWithPassword({ email, password });
  if (error) {
    const message = typeof error.message === 'string' ? error.message : '';
    if (/invalid login credentials/i.test(message)) throw new CloudError('That password is not correct.', 'auth');
    throw friendlyAuthError(error, 'Could not confirm your password.');
  }
}
