import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, RefreshCw, Smartphone, Share, Vibrate, Wifi } from 'lucide-react';
import { applyUpdate, dismissUpdate, isIosSafari, promptInstall, usePwaState } from '../lib/pwa';
import { hapticsSupported, useHapticsPreference } from '../utils/haptics';

/**
 * "Back online" notice (Phase 9). The offline state itself is shown by SyncBanner; this adds a
 * short confirmation when the connection returns, so the change is visible both ways.
 */
export function OnlineAgainNotice() {
  const [visible, setVisible] = useState(false);
  const wasOffline = useRef(typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    let timer: number | undefined;
    const onOffline = () => {
      wasOffline.current = true;
      setVisible(false);
    };
    const onOnline = () => {
      if (!wasOffline.current) return;
      wasOffline.current = false;
      setVisible(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setVisible(false), 4000);
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);
  if (!visible) return null;
  return (
    <div className="sync-banner sync-banner--online" role="status" data-testid="online-notice">
      <Wifi size={14} aria-hidden="true" />
      <span>You’re back online. Syncing your latest data…</span>
    </div>
  );
}

/** "A new version is available" (Phase 9): switches only when the user taps Update, after saves finish. */
export function UpdateBanner() {
  const { updateAvailable, updating } = usePwaState();
  const [stillSaving, setStillSaving] = useState(false);
  if (!updateAvailable) return null;
  return (
    <div className="sync-banner sync-banner--update" role="status" data-testid="update-banner">
      <RefreshCw size={14} aria-hidden="true" />
      <span>{stillSaving ? 'A save is still running. Try again in a moment.' : 'A new version of GymTrack is available.'}</span>
      <button
        type="button"
        className="link-button"
        disabled={updating}
        onClick={async () => {
          setStillSaving(false);
          const switched = await applyUpdate();
          if (!switched) setStillSaving(true);
        }}
        data-testid="update-apply"
      >
        {updating ? (
          <>
            <Loader2 size={14} className="spin" aria-hidden="true" /> Finishing saves…
          </>
        ) : (
          'Update'
        )}
      </button>
      {!updating && (
        <button type="button" className="link-button" onClick={dismissUpdate} data-testid="update-later">
          Later
        </button>
      )}
    </div>
  );
}

/** Profile Overview → "This device": install the app and haptic feedback (device-only settings). */
export function DeviceSettingsCard() {
  const { canInstall, installed } = usePwaState();
  const [hapticsOn, setHapticsOn] = useHapticsPreference();
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const ios = isIosSafari();
  return (
    <section className="detail-card device-settings" aria-labelledby="device-settings-heading" data-testid="device-settings">
      <h2 id="device-settings-heading" className="detail-card__title">
        This device
      </h2>
      <div className="device-settings__row">
        <Smartphone size={18} aria-hidden="true" />
        <div className="device-settings__text">
          <span className="device-settings__label">Install GymTrack</span>
          <span className="photo-picker__hint" data-testid="install-status">
            {installed
              ? 'Installed — open it from your home screen.'
              : canInstall
                ? 'Add GymTrack to your home screen to open it like an app.'
                : ios
                  ? 'On iPhone / iPad: tap Share, then “Add to Home Screen”.'
                  : 'Use your browser menu → “Install app” / “Add to Home screen” (when offered).'}
          </span>
          {installMessage && <span className="photo-picker__hint">{installMessage}</span>}
        </div>
        {canInstall && !installed && (
          <button
            type="button"
            className="button button--primary button--compact"
            onClick={async () => {
              const outcome = await promptInstall();
              setInstallMessage(outcome === 'accepted' ? 'Installing…' : outcome === 'dismissed' ? 'Install cancelled.' : null);
            }}
            data-testid="install-app"
          >
            <Download size={16} aria-hidden="true" /> Install
          </button>
        )}
        {ios && !installed && !canInstall && <Share size={18} className="device-settings__icon" aria-hidden="true" />}
      </div>
      <label className="device-settings__row device-settings__toggle">
        <Vibrate size={18} aria-hidden="true" />
        <span className="device-settings__text">
          <span className="device-settings__label">Haptic feedback</span>
          <span className="photo-picker__hint">
            {hapticsSupported() ? 'Light taps for buttons, sliders, attendance, completed sets and the rest timer. On iPhone this needs iOS 18 or later.' : 'This browser has no haptics (desktop browsers).'}
          </span>
        </span>
        <input type="checkbox" checked={hapticsOn} onChange={(event) => setHapticsOn(event.target.checked)} disabled={!hapticsSupported()} data-testid="haptics-toggle" />
      </label>
    </section>
  );
}
