import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { CloudOff, RefreshCw, Wifi } from 'lucide-react';
import { applyUpdate, dismissUpdate, usePwaState } from '../lib/pwa';
import { entryInProgress } from '../utils/entryInProgress';

const ONLINE_AGAIN_MS = 4000;

/** A slim line at the very top. Pages move down a little while it shows. */
export function Notice({ tone, children }: { tone: 'info' | 'error' | 'online'; children: ReactNode }) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.notice = tone;
    return () => void delete root.dataset.notice;
  }, [tone]);
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : 'status'} data-testid={`notice-${tone}`}>
      {children}
    </div>
  );
}

/** The phone's connection: nothing while all is well, and a short word when it comes back. */
export function useConnection(): 'online' | 'offline' | 'again' {
  const [connection, setConnection] = useState<'online' | 'offline' | 'again'>(() => (navigator.onLine === false ? 'offline' : 'online'));
  useEffect(() => {
    let timer = 0;
    const onOffline = () => {
      window.clearTimeout(timer);
      setConnection('offline');
    };
    const onOnline = () => {
      setConnection((before) => (before === 'offline' ? 'again' : before));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setConnection('online'), ONLINE_AGAIN_MS);
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);
  return connection;
}

export function ConnectionNotice() {
  const connection = useConnection();
  if (connection === 'offline') {
    return (
      <Notice tone="info">
        <CloudOff size={16} aria-hidden="true" />
        <span>You’re offline. Changes can’t be saved right now.</span>
      </Notice>
    );
  }
  if (connection === 'again') {
    return (
      <Notice tone="online">
        <Wifi size={16} aria-hidden="true" />
        <span>Back online.</span>
      </Notice>
    );
  }
  return null;
}

/** "Update available": waits for a quiet moment, and only switches when the user taps Update. */
export function UpdatePopup() {
  const { updateAvailable, updating } = usePwaState();
  const [quiet, setQuiet] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!updateAvailable) return undefined;
    const look = () => setQuiet(!entryInProgress());
    look();
    const timer = window.setInterval(look, 1500);
    return () => window.clearInterval(timer);
  }, [updateAvailable]);
  if (!updateAvailable || (!quiet && !updating)) return null;
  return (
    <div className="update-pop" role="status" data-testid="update-popup">
      <span className="update-pop__text">{updating ? 'Updating…' : busy ? 'Still saving. Try again.' : 'Update available'}</span>
      {updating ? (
        <RefreshCw size={20} className="spin" aria-hidden="true" />
      ) : (
        <>
          <button type="button" className="button button--ghost" onClick={dismissUpdate} data-testid="update-later">
            Later
          </button>
          <button type="button" className="button button--primary" onClick={async () => setBusy(!(await applyUpdate()))} data-testid="update-apply">
            Update
          </button>
        </>
      )}
    </div>
  );
}
