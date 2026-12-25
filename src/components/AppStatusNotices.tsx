import { useState } from 'react';
import { Cloud, CloudOff, RefreshCw, Smartphone, Vibrate } from 'lucide-react';
import { useCloudStatus } from '../hooks/useCloudStore';
import { applyUpdate, isIosSafari, promptInstall, usePwaState } from '../lib/pwa';
import { hapticsSupported, useHapticsPreference } from '../utils/haptics';
import { SettingsCard, SettingsRow, SwitchRow } from './ui/SettingsRow';

/** Profile → "This device": install the app, haptic feedback and whether the data is up to date. */
export function DeviceSettingsCard() {
  const { canInstall, installed, updateWaiting, updating } = usePwaState();
  const { connection, syncing } = useCloudStatus();
  const [hapticsOn, setHapticsOn] = useHapticsPreference();
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const [updateBlocked, setUpdateBlocked] = useState(false);
  const ios = isIosSafari();
  const offline = connection === 'offline';
  const sync = syncing ? 'Syncing…' : connection === 'live' ? 'Synced' : offline ? 'Offline' : 'Connecting…';

  const install = async () => {
    const outcome = await promptInstall();
    setInstallMessage(outcome === 'accepted' ? 'Installing…' : outcome === 'dismissed' ? 'Not installed' : null);
  };

  const update = async () => {
    setUpdateBlocked(false);
    setUpdateBlocked(!(await applyUpdate()));
  };

  return (
    <SettingsCard title="This device" testId="device-settings">
      {updateWaiting && (
        <SettingsRow
          icon={<RefreshCw size={20} />}
          label="App update"
          hint={updateBlocked ? <span role="status">Still saving. Try again.</span> : undefined}
          value={updating ? 'Updating…' : 'Update'}
          onClick={updating ? undefined : () => void update()}
          testId="app-update"
        />
      )}
      {installed ? (
        <SettingsRow icon={<Smartphone size={20} />} label="Install" value={<span data-testid="install-status">Installed</span>} />
      ) : canInstall ? (
        <SettingsRow icon={<Smartphone size={20} />} label="Install" value={installMessage ?? undefined} onClick={() => void install()} testId="install-app" />
      ) : (
        <SettingsRow
          icon={<Smartphone size={20} />}
          label="Install"
          hint={<span data-testid="install-status">{ios ? 'Tap Share, then “Add to Home Screen”' : 'In the browser menu, tap “Install app”'}</span>}
        />
      )}
      <SwitchRow
        icon={<Vibrate size={20} />}
        label="Haptic feedback"
        hint={!hapticsSupported() ? 'Not available in this browser' : ios ? 'Needs iOS 18' : undefined}
        checked={hapticsOn}
        onChange={setHapticsOn}
        disabled={!hapticsSupported()}
        testId="haptics-toggle"
      />
      <SettingsRow icon={offline ? <CloudOff size={20} /> : <Cloud size={20} />} label="Sync" value={<span role="status">{sync}</span>} testId="sync-state" />
    </SettingsCard>
  );
}
