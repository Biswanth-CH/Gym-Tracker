import { useEffect, useState, type ReactNode } from 'react';
import { CloudOff } from 'lucide-react';
import { useCloudSlice } from '../hooks/useCloudStore';
import { cloudStore, type LoadKey } from '../store/cloudStore';
import type { Route } from '../types/gym';
import { EmptyState } from './EmptyState';
import { SkeletonScreen } from './ui/Skeleton';

/** Draws a page once its data is there. Until then its grey shapes, or a way to try again. */
export function DataGate({ page, needs, children }: { page: Route['name']; needs: readonly LoadKey[]; children: () => ReactNode }) {
  const ready = useCloudSlice((s) => needs.every((key) => s.loaded.has(key)));
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const wanted = needs.join();
  useEffect(() => {
    if (ready) return;
    let current = true;
    setFailed(false);
    void cloudStore.ensure(wanted.split(',') as LoadKey[]).then((loaded) => current && setFailed(!loaded));
    return () => {
      current = false;
    };
  }, [ready, wanted, attempt]);
  if (ready) return <>{children()}</>;
  if (!failed) return <SkeletonScreen page={page} />;
  return (
    <div className="page page--center">
      <EmptyState
        icon={<CloudOff size={28} aria-hidden="true" />}
        title="Couldn’t load this page"
        message="Check your connection and try again."
        action={
          <button type="button" className="button button--primary" onClick={() => setAttempt((count) => count + 1)}>
            Try again
          </button>
        }
      />
    </div>
  );
}
