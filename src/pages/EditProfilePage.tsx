import { useMemo } from 'react';
import { ProfileModal } from '../components/ProfileModal';
import { useProfileStreaks } from '../hooks/useProfileStreaks';
import type { Profile, ProfileInput } from '../types/gym';
import { haptic } from '../utils/haptics';

interface EditProfilePageProps {
  profile: Profile;
  /** Opens the form on this step. */
  step?: 'body' | 'look';
  /** Back to Profile settings (after Save, Cancel or the back button). */
  onDone: () => void;
  onSave: (input: ProfileInput) => Promise<void>;
  onDelete: () => Promise<void>;
}

/** Edit profile as a full page (same steps and fields as before, no pop-up). */
export function EditProfilePage({ profile, step, onDone, onSave, onDelete }: EditProfilePageProps) {
  const single = useMemo(() => [profile], [profile]);
  const streaks = useProfileStreaks(single);
  return (
    <div className="page edit-profile-page" data-testid="edit-profile-page">
      <ProfileModal
        isOpen
        profile={profile}
        firstStep={step}
        streakDays={streaks.get(profile.id)?.currentStreak ?? 0}
        onClose={onDone}
        onSave={onSave}
        onSaved={() => {
          haptic('success');
          onDone();
        }}
        onDelete={onDelete}
      />
    </div>
  );
}
