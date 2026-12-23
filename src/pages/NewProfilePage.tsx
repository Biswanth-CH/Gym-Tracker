import { ProfileModal } from '../components/ProfileModal';
import type { ProfileInput } from '../types/gym';
import { haptic } from '../utils/haptics';

interface NewProfilePageProps {
  /** Back to Profiles (Cancel or the back button). */
  onDone: () => void;
  /** Creates the profile. Rejects with a message to show in the form. */
  onCreate: (input: ProfileInput) => Promise<void>;
  onCreated: () => void;
}

/** Add profile as a full page: the same form as Edit profile. */
export function NewProfilePage({ onDone, onCreate, onCreated }: NewProfilePageProps) {
  return (
    <div className="page edit-profile-page" data-testid="new-profile-page">
      <ProfileModal
        isOpen
        profile={null}
        backLabel="Profiles"
        onClose={onDone}
        onSave={onCreate}
        onSaved={() => {
          haptic('success');
          onCreated();
        }}
      />
    </div>
  );
}
