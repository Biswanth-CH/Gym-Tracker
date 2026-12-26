import { useSyncExternalStore } from 'react';
import { authStore } from './authStore';

export type { AuthNotice, AuthStatus, AuthUser } from './authStore';

/** Who is signed in, and what can be done about it. See authStore. */
export function useAuth() {
  const state = useSyncExternalStore(authStore.subscribe, authStore.getSnapshot);
  const { setNotice, signOut, deleteAccount, completePasswordRecovery, cancelPasswordRecovery } = authStore;
  return { ...state, setNotice, signOut, deleteAccount, completePasswordRecovery, cancelPasswordRecovery };
}
