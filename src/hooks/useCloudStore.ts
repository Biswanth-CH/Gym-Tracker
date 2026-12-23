import { useEffect, useSyncExternalStore } from 'react';
import { cloudStore, type CloudSnapshot, type LoadKey } from '../store/cloudStore';

/** Subscribes to one slice of the cloud store (re-renders only when it changes). */
export function useCloudSlice<T>(selector: (snapshot: CloudSnapshot) => T): T {
  return useSyncExternalStore(cloudStore.subscribe, () => selector(cloudStore.getSnapshot()));
}

export function useCloudStatus() {
  const phase = useCloudSlice((s) => s.phase);
  const connection = useCloudSlice((s) => s.connection);
  const syncing = useCloudSlice((s) => s.syncing);
  const error = useCloudSlice((s) => s.error);
  return { phase, connection, syncing, error };
}

/** True once everything named is in the store. Anything still missing is requested. */
export function useLoaded(...keys: LoadKey[]): boolean {
  const ready = useCloudSlice((s) => keys.every((key) => s.loaded.has(key)));
  const wanted = keys.join();
  useEffect(() => {
    if (!ready) void cloudStore.ensure(wanted.split(',') as LoadKey[]);
  }, [ready, wanted]);
  return ready;
}
