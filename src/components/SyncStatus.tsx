import { useState } from 'react';
import { CloudOff, LogOut, RefreshCw, Upload, Wifi } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { Notice } from './Notices';
import { useAuth } from '../auth/AuthProvider';
import { useCloudStatus } from '../hooks/useCloudStore';
import { cloudStore } from '../store/cloudStore';

/** Compact account + sync indicator shown on the profiles screen. */
export function AccountBar({ onImport, showLogout = true }: { onImport?: () => void; showLogout?: boolean }) {
  const { user, signOut } = useAuth();
  const { connection, syncing } = useCloudStatus();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const label = syncing ? 'Syncing…' : connection === 'live' ? 'Synced' : connection === 'offline' ? 'Offline' : 'Connecting…';
  return (
    <div className="account-bar" data-testid="account-bar">
      <span className={`sync-pill sync-pill--${syncing ? 'syncing' : connection}`} title={`Cloud sync: ${label}`}>
        {connection === 'offline' ? <CloudOff size={16} aria-hidden="true" /> : syncing ? <RefreshCw size={16} className="spin" aria-hidden="true" /> : <Wifi size={16} aria-hidden="true" />}
        {label}
      </span>
      <span className="account-bar__email" title={user?.email}>
        {user?.email}
      </span>
      {onImport && (
        <button type="button" className="icon-button" onClick={onImport} aria-label="Import data saved in this browser" title="Import data saved in this browser">
          <Upload size={20} aria-hidden="true" />
        </button>
      )}
      {showLogout && (
        <>
          <button type="button" className="icon-button" onClick={() => setLogoutOpen(true)} aria-label="Logout Account" title="Logout Account" data-testid="sign-out">
            <LogOut size={20} aria-hidden="true" />
          </button>
          <ConfirmDialog
            isOpen={logoutOpen}
            title="Log out of GymTrack?"
            description="You’ll be signed out of this account on this device. Your profiles and workouts stay saved in the cloud."
            confirmLabel="Logout Account"
            icon={<LogOut size={24} aria-hidden="true" />}
            destructive
            onCancel={() => setLogoutOpen(false)}
            onConfirm={() => {
              setLogoutOpen(false);
              signOut().catch(() => undefined);
            }}
          />
        </>
      )}
    </div>
  );
}

/** Problems with reading the account's data (all screens). Without a connection, ConnectionNotice speaks instead. */
export function SyncNotice() {
  const { connection, error, phase } = useCloudStatus();
  if (phase !== 'ready' || connection === 'offline' || !navigator.onLine) return null;
  if (error) {
    return (
      <Notice tone="error">
        <span>{error}</span>
        <button type="button" className="link-button" onClick={() => { cloudStore.clearError(); void cloudStore.refreshAll(); }}>
          Retry
        </button>
      </Notice>
    );
  }
  if (connection === 'reconnecting') {
    return (
      <Notice tone="info">
        <CloudOff size={16} aria-hidden="true" />
        <span>Reconnecting…</span>
      </Notice>
    );
  }
  return null;
}
