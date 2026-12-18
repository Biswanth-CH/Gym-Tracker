import { useState, type ReactNode } from 'react';
import { Plus, Users } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ProfileCard } from '../components/ProfileCard';
import { ProfileLeaderboard } from '../components/ProfileLeaderboard';
import { ProfileModal } from '../components/ProfileModal';
import { Toast } from '../components/Toast';
import { useToast } from '../hooks/useToast';
import { useProfileLocks } from '../hooks/useProfileLocks';
import { useProfileStreaks } from '../hooks/useProfileStreaks';
import { useCardBackgrounds } from '../hooks/useCardBackgrounds';
import type { Profile, ProfileInput } from '../types/gym';

interface ProfilesPageProps {
  profiles: Profile[];
  onOpenProfile: (profile: Profile) => void;
  onCreateProfile: (input: ProfileInput) => Promise<void>;
  /** Connection status, import and logout (the app has no top header since Phase 10). */
  accountControls: ReactNode;
}


export function ProfilesPage({
  profiles,
  onOpenProfile,
  onCreateProfile,
  accountControls,
}: ProfilesPageProps) {
  // Phase 10: profiles are only CREATED here; editing lives in each profile's Profile Settings tab.
  const [creating, setCreating] = useState(false);
  const { toast, showToast } = useToast();
  const streaks = useProfileStreaks(profiles);
  const { isProfileLocked } = useProfileLocks();
  const { getCardBackground } = useCardBackgrounds();
  const profileBackground = (profileId: string) => {
    const background = getCardBackground(profileId, 'profile');
    return background ? { imageUrl: background.imageUrl, settings: background } : null;
  };

  const openCreate = () => setCreating(true);
  const closeEditor = () => setCreating(false);

  // Errors propagate to the modal, which shows them inline (nothing is closed on failure).
  const handleSave = async (input: ProfileInput) => {
    await onCreateProfile(input);
    showToast('Profile created');
    closeEditor();
  };

  return (
    <div className="page">

      {profiles.length > 0 ? (
        <ProfileLeaderboard profiles={profiles} streaks={streaks} aside={accountControls} />
      ) : (
        <div className="profiles-account-row">{accountControls}</div>
      )}
      <section className="section profiles-section" aria-labelledby="profiles-heading">
        <div className="section__header">
          <div>
            <h2 id="profiles-heading" className="section__title">
              Profiles
            </h2>
          </div>
          {profiles.length > 0 && (
            <button type="button" className="button button--subtle" onClick={openCreate} data-testid="add-profile">
              <Plus size={18} aria-hidden="true" />
              Add Profile
            </button>
          )}
        </div>

        {profiles.length === 0 ? (
          <EmptyState
            icon={<Users size={28} aria-hidden="true" />}
            title="Create your first profile"
            message="Each profile gets its own weekly workout plan. Add one for yourself or a training partner."
            action={
              <button type="button" className="button button--primary" onClick={openCreate}>
                <Plus size={18} aria-hidden="true" />
                Add Profile
              </button>
            }
          />
        ) : (
          <ul className="profile-grid" data-testid="profile-grid">
            {profiles.map((profile) => (
              <li key={profile.id}>
                <ProfileCard
                  profile={profile}
                  streakDays={streaks.get(profile.id)?.currentStreak ?? 0}
                  isLocked={isProfileLocked(profile.id)}
                  background={profileBackground(profile.id)}
                  onOpen={onOpenProfile}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <ProfileModal isOpen={creating} profile={null} onClose={closeEditor} onSave={handleSave} />
      <Toast toast={toast} />
    </div>
  );
}
