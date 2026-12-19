import { useMemo } from 'react';
import { ProfileModal } from '../components/ProfileModal';
import { useProfileStreaks } from '../hooks/useProfileStreaks';
import type { Profile, ProfileInput } from '../types/gym';
import { haptic } from '../utils/haptics';

interface EditProfilePageProps {
  profile: Profile;
  /** Back to Profile settings (after Save, Cancel or the back button). */
  onDone: () => void;
  onSave: (input: ProfileInput) => Promise<void>;
  onDelete: () => Promise<void>;
}

/** Edit profile as a full page (same steps and fields as before, no pop-up). */
export function EditProfilePage({ profile, onDone, onSave, onDelete }: EditProfilePageProps) {
  const single = useMemo(() => [profile], [profile]);
  const streaks = useProfileStreaks(single);
  return (
    <div className="page edit-profile-page" data-testid="edit-profile-page">
      <ProfileModal
        isOpen
        presentation="page"
        profile={profile}
        streakDays={streaks.get(profile.id)?.currentStreak ?? 0}
        onClose={onDone}
        onSave={async (input) => {
          await onSave(input);
          haptic('success');
          onDone();
        }}
        onDelete={onDelete}
      />
    </div>
  );
}
