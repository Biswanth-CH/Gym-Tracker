import { useMemo, useState, type ReactNode } from 'react';
import { ChevronRight, Crown, Dumbbell, Plus, Users } from 'lucide-react';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { rankByCurrentStreak } from '../utils/leaderboard';
import { EmptyState } from '../components/EmptyState';
import { ProfileCard } from '../components/ProfileCard';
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
  /** Opens the Leaderboard tab (from the streak leader line). */
  onOpenLeaderboard?: () => void;
}

/** "Biswanth leads", "Alex and Jo lead", "3 people lead". */
function leaderSentence(names: string[], days: number): string {
  const who = names.length === 1 ? `${names[0]} leads` : names.length === 2 ? `${names[0]} and ${names[1]} lead` : `${names.length} people lead`;
  return `${who} with a ${days}-day streak`;
}

/** Top of the shared section: the GymTrack mark, account controls and only the streak leader(s). */
function HubHeader({ profiles, streaks, aside, onOpenLeaderboard }: { profiles: Profile[]; streaks: ReturnType<typeof useProfileStreaks>; aside: ReactNode; onOpenLeaderboard?: () => void }) {
  const leaders = useMemo(() => {
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));
    return rankByCurrentStreak(profiles.map((profile) => ({ profileId: profile.id, currentStreak: streaks.get(profile.id)?.currentStreak ?? 0 })))
      .filter((entry) => entry.isLeader)
      .map((entry) => ({ profile: byId.get(entry.profileId)!, days: entry.currentStreak }))
      .filter((entry) => entry.profile);
  }, [profiles, streaks]);

  return (
    <header className="hub-header" data-testid="hub-header">
      <div className="hub-header__top">
        <div className="hub-brand">
          <span className="hub-brand__mark" aria-hidden="true">
            <Dumbbell size={20} strokeWidth={2.6} />
          </span>
          <h1 className="hub-brand__name">GymTrack</h1>
        </div>
        <div className="hub-header__aside">{aside}</div>
      </div>
      {profiles.length > 0 && (
        <button type="button" className="hub-leader" onClick={onOpenLeaderboard} disabled={!onOpenLeaderboard} data-testid="streak-leaders">
          {leaders.length > 0 ? (
            <>
              <span className="hub-leader__faces" aria-hidden="true">
                <Crown size={14} className="hub-leader__crown" />
                {leaders.slice(0, 3).map(({ profile }) => (
                  <ProfileAvatar key={profile.id} seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={30} />
                ))}
              </span>
              <span className="hub-leader__text">{leaderSentence(leaders.map(({ profile }) => profile.name), leaders[0].days)}</span>
            </>
          ) : (
            <span className="hub-leader__text">Mark a gym day to start a streak.</span>
          )}
          <ChevronRight size={16} aria-hidden="true" className="hub-leader__chevron" />
        </button>
      )}
    </header>
  );
}


export function ProfilesPage({
  profiles,
  onOpenProfile,
  onCreateProfile,
  accountControls,
  onOpenLeaderboard,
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

      <HubHeader profiles={profiles} streaks={streaks} aside={accountControls} onOpenLeaderboard={onOpenLeaderboard} />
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
