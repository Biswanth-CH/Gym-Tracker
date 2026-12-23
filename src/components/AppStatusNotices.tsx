import { useState } from 'react';
import { Cloud, CloudOff, Smartphone, Vibrate } from 'lucide-react';
import { useCloudStatus } from '../hooks/useCloudStore';
import { isIosSafari, promptInstall, usePwaState } from '../lib/pwa';
import { hapticsSupported, useHapticsPreference } from '../utils/haptics';
import { SettingsCard, SettingsRow, SwitchRow } from './ui/SettingsRow';

/** Profile → "This device": install the app, haptic feedback and whether the data is up to date. */
export function DeviceSettingsCard() {
  const { canInstall, installed } = usePwaState();
  const { connection, syncing } = useCloudStatus();
  const [hapticsOn, setHapticsOn] = useHapticsPreference();
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const ios = isIosSafari();
  const offline = connection === 'offline';
  const sync = syncing ? 'Syncing…' : connection === 'live' ? 'Synced' : offline ? 'Offline' : 'Connecting…';

  const install = async () => {
    const outcome = await promptInstall();
    setInstallMessage(outcome === 'accepted' ? 'Installing…' : outcome === 'dismissed' ? 'Not installed' : null);
  };

  return (
    <SettingsCard title="This device" testId="device-settings">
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
