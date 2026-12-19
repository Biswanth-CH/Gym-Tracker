import { Lock } from 'lucide-react';
import type { CardBackgroundSettings, Profile } from '../types/gym';
import { formatStreak } from '../utils/streakDisplay';
import { profileTileThemeStyle } from '../services/documentTheme';
import { CardBackgroundLayers } from './cardBackground/CardBackgroundLayers';
import { ProfileAvatar } from './ProfileAvatar';
import { AnimatedNumber } from './ui/AnimatedNumber';

interface ProfileCardProps {
  profile: Profile;
  /** Current gym streak (shared consistency calculation). */
  streakDays: number;
  /** The profile has a PIN lock. */
  isLocked: boolean;
  onOpen: (profile: Profile) => void;
  /** Phase 7: the profile card's own background image (independent of the avatar). */
  background?: { imageUrl: string | null; settings: CardBackgroundSettings } | null;
  /** Renders a non-interactive copy (Customize Card Background preview). */
  isPreview?: boolean;
}

/**
 * Grid tile: picture (unless hidden for the card), and at the bottom-left the name followed by
 * the streak, with a lock icon when PIN-protected. Editing lives in Profile Settings (Phase 10). `data-theme` gives each tile a subtle accent in its own
 * profile colour without theming the whole Profiles page. An optional background image
 * sits behind everything (image → dim overlay → content).
 */
export function ProfileCard({ profile, streakDays, isLocked, onOpen, background = null, isPreview = false }: ProfileCardProps) {
  const hasBackground = Boolean(background?.imageUrl);
  return (
    <article
      className={`profile-tile${hasBackground ? ' has-card-background' : ''}${profile.showPhotoOnCard ? '' : ' profile-tile--no-photo'}`}
      data-theme={profile.customThemeColor ? 'custom' : profile.themeKey}
      style={profileTileThemeStyle(profile.customThemeColor)}
      data-testid={isPreview ? 'profile-card-preview' : 'profile-card'}
    >
      {background?.imageUrl && <CardBackgroundLayers imageUrl={background.imageUrl} settings={background.settings} />}

      {profile.showPhotoOnCard && <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={72} className="profile-tile__avatar" />}
      <h3 className="profile-tile__name">
        {isPreview ? (
          <span className="profile-tile__open">
            {isLocked && <Lock size={13} className="profile-tile__lock" aria-hidden="true" />}
            <span className="profile-tile__name-text">{profile.name}</span>
            <AnimatedNumber className="profile-tile__streak" value={formatStreak(streakDays)} data-testid="profile-streak" />
          </span>
        ) : (
          <button
            type="button"
            className="profile-tile__open"
            onClick={() => onOpen(profile)}
            aria-label={`Open ${profile.name}'s weekly workout plan${isLocked ? ' (PIN locked)' : ''}`}
          >
            {isLocked && <Lock size={13} className="profile-tile__lock" aria-hidden="true" data-testid="profile-lock-icon" />}
            <span className="profile-tile__name-text">{profile.name}</span>
            <AnimatedNumber className="profile-tile__streak" value={formatStreak(streakDays)} data-testid="profile-streak" />
          </button>
        )}
      </h3>
    </article>
  );
}
