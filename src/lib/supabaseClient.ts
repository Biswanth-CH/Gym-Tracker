import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AUTH_STORAGE_KEY, SUPABASE_CONFIG } from './supabaseConfig';
import { keepSession, onlySignedIn } from './keepSession';
import { trackedFetch } from './pendingWrites';
import { requestLimit, withTimeout } from './withTimeout';

/** Name of the private Storage bucket for profile photos. */
export const PROFILE_PHOTO_BUCKET = 'gym-profile-photos';

let client: SupabaseClient | null = null;

/**
 * The single Supabase client for the app. Only services under
 * `src/services/cloud` and the cloud store should call this — UI components
 * go through those services and hooks.
 */
export function getSupabase(): SupabaseClient {
  if (!SUPABASE_CONFIG.ok) throw new Error('Supabase is not configured.');
  if (!client) {
    client = createClient(SUPABASE_CONFIG.config.url, SUPABASE_CONFIG.config.publishableKey, {
      auth: {
        // PKCE puts the auth code in ?code=… so it never collides with our #/hash routes.
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: AUTH_STORAGE_KEY,
      },
      // Counts saves in flight (an app update never reloads in the middle of one), gives every request
      // a time limit, and lets only a clear refusal end the session.
      global: { fetch: onlySignedIn(keepSession(withTimeout(trackedFetch, requestLimit)), SUPABASE_CONFIG.config.publishableKey) },
    });
  }
  return client;
}
