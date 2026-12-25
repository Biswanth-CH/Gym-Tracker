import { Lock } from 'lucide-react';
import { CardArt } from './art/CardArt';
import type { CardBackgroundSettings, Profile } from '../types/gym';
import { DEFAULT_CARD_BACKGROUND_SETTINGS } from '../utils/cardBackground';
import { firstLetter } from '../utils/profileUtils';
import { formatStreak } from '../utils/streakDisplay';
import { profileTileThemeStyle } from '../services/documentTheme';
import { CardBackgroundLayers } from './cardBackground/CardBackgroundLayers';
import { AnimatedNumber } from './ui/AnimatedNumber';

interface ProfileCardProps {
  profile: Profile;
  /** Current gym streak (shared consistency calculation). null: not known yet. */
  streakDays: number | null;
  /** The profile has a PIN lock. */
  isLocked: boolean;
  onOpen: (profile: Profile) => void;
  /** Phase 7: the profile card's own background image (independent of the avatar). */
  background?: { imageUrl: string | null; settings: CardBackgroundSettings } | null;
  /** Renders a non-interactive copy (Customize Card Background preview). */
  isPreview?: boolean;
}

const PHOTO_SETTINGS: CardBackgroundSettings = { ...DEFAULT_CARD_BACKGROUND_SETTINGS, dimPercent: 0 };

/**
 * Grid tile: the card's own background image, else the profile picture, else the first letter of the name, large and in the profile's colour.
 * At the bottom-left the name followed by the streak, with a lock icon when PIN-protected. Editing lives in Profile Settings (Phase 10). `data-theme` gives each tile a subtle accent in its own
 * profile colour without theming the whole Profiles page. An optional background image
 * sits behind everything (image → dim overlay → content).
 */
export function ProfileCard({ profile, streakDays, isLocked, onOpen, background = null, isPreview = false }: ProfileCardProps) {
  // The chosen background wins, then the profile picture. Its shade at the bottom comes from the style sheet.
  const photo = !background && profile.photoUrl ? { imageUrl: profile.photoUrl, settings: PHOTO_SETTINGS } : null;
  const picture = background ?? photo;
  const hasPicture = Boolean(picture?.imageUrl);
  return (
    <article
      className={`profile-tile profile-tile--no-photo${hasPicture ? ` has-card-background${photo ? ' profile-tile--photo' : ''}` : ' thing thing--member'}`}
      data-theme={profile.customThemeColor ? 'custom' : profile.themeKey}
      style={profileTileThemeStyle(profile.customThemeColor)}
      data-testid={isPreview ? 'profile-card-preview' : 'profile-card'}
    >
      {picture?.imageUrl ? (
        <CardBackgroundLayers imageUrl={picture.imageUrl} settings={picture.settings} />
      ) : (
        <>
          <span className="profile-tile__letter" aria-hidden="true" data-testid="profile-letter">
            {firstLetter(profile.name)}
          </span>
          <CardArt kind="member" />
        </>
      )}
      <h3 className="profile-tile__name">
        {isPreview ? (
          <span className="profile-tile__open">
            {isLocked && <Lock size={16} className="profile-tile__lock" aria-hidden="true" />}
            <span className="profile-tile__name-text">{profile.name}</span>
            {streakDays === null ? (
              <span className="profile-tile__streak">{'\u00a0'}</span>
            ) : (
              <AnimatedNumber className="profile-tile__streak" value={formatStreak(streakDays)} data-testid="profile-streak" />
            )}
          </span>
        ) : (
          <button
            type="button"
            className="profile-tile__open"
            onClick={() => onOpen(profile)}
            aria-label={`Open ${profile.name}'s weekly workout plan${isLocked ? ' (PIN locked)' : ''}`}
          >
            {isLocked && <Lock size={16} className="profile-tile__lock" aria-hidden="true" data-testid="profile-lock-icon" />}
            <span className="profile-tile__name-text">{profile.name}</span>
            {streakDays === null ? (
              <span className="profile-tile__streak">{'\u00a0'}</span>
            ) : (
              <AnimatedNumber className="profile-tile__streak" value={formatStreak(streakDays)} data-testid="profile-streak" />
            )}
          </button>
        )}
      </h3>
    </article>
  );
}
