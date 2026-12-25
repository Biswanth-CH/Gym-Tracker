import { BackButton } from '../components/BackButton';
import { PageArt } from '../components/art/CardArt';
import { ProfileLockSettings } from '../components/profileLock/ProfileLockSettings';
import type { Profile } from '../types/gym';

interface SecurityPageProps {
  profile: Profile;
  onBack: () => void;
}

/** The PIN of a profile and what it locks. With a PIN set, it is only shown after the PIN (see ProfileScreens). */
export function SecurityPage({ profile, onBack }: SecurityPageProps) {
  return (
    <div className="page security-page" data-testid="security-page">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label="Profile" onClick={onBack} />
      </nav>
      <header className="dashboard-header">
        <PageArt kind="lock-plate" />
        <h1 className="page-title">Security</h1>
      </header>
      <ProfileLockSettings profileId={profile.id} profileName={profile.name} />
    </div>
  );
}
