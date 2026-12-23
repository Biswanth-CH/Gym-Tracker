import { Lock } from 'lucide-react';
import type { CardBackgroundSettings, Profile } from '../types/gym';
import { formatStreak } from '../utils/streakDisplay';
import { profileTileThemeStyle } from '../services/documentTheme';
import { DEFAULT_CARD_BACKGROUND_SETTINGS } from '../utils/cardBackground';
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

/**
 * Grid tile: a full-bleed background (card image, else the profile picture, else a big initial), and at the bottom-left the name followed by
 * the streak, with a lock icon when PIN-protected. Editing lives in Profile Settings (Phase 10). `data-theme` gives each tile a subtle accent in its own
 * profile colour without theming the whole Profiles page. An optional background image
 * sits behind everything (image → dim overlay → content).
 */
export function ProfileCard({ profile, streakDays, isLocked, onOpen, background = null, isPreview = false }: ProfileCardProps) {
  // The card shows a background, never the round avatar: its own background image first, the
  // profile picture as the default background, and with neither, the name as the picture.
  const shown = background?.imageUrl
    ? background
    : profile.photoUrl
      ? { imageUrl: profile.photoUrl, settings: DEFAULT_CARD_BACKGROUND_SETTINGS }
      : null;
  const hasBackground = Boolean(shown?.imageUrl);
  return (
    <article
      className={`profile-tile profile-tile--no-photo${hasBackground ? ' has-card-background' : ' profile-tile--name-art'}`}
      data-theme={profile.customThemeColor ? 'custom' : profile.themeKey}
      style={profileTileThemeStyle(profile.customThemeColor)}
      data-testid={isPreview ? 'profile-card-preview' : 'profile-card'}
    >
      {shown?.imageUrl ? (
        <CardBackgroundLayers imageUrl={shown.imageUrl} settings={shown.settings} />
      ) : (
        <span className="profile-tile__name-art" aria-hidden="true">
          {profile.name.trim().slice(0, 1).toUpperCase() || '?'}
        </span>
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
