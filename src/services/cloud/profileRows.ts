import { DEFAULT_GENDER, isGender } from '../../constants/profileOptions';
import { DEFAULT_PROFILE_THEME, isProfileThemeKey } from '../../constants/profileThemes';
import { isCardBackgroundKey, isDayId, normalizeBackgroundSettings } from '../../utils/cardBackground';
import { isMotionPreference } from '../../utils/motion';
import { normalizeHexColor } from '../../utils/themeColor';
import type { BackgroundImage, CardBackground, Profile, SplitDayBackground } from '../../types/gym';
import type { BackgroundImageRow, CardBackgroundRow, ProfileRow, SplitBackgroundRow } from './tables';

/* Mappers the Profiles page needs. The rest (plans, sets, videos) are in rows.ts and load later. */

/** numeric columns arrive as strings from PostgREST; missing columns are undefined. */
function toOptionalNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toProfile(row: ProfileRow, photoUrl: string | null): Profile {
  return {
    id: row.id,
    name: row.name,
    gender: isGender(row.gender) ? row.gender : DEFAULT_GENDER,
    trackingStartDate: row.tracking_start_date,
    photoPath: row.photo_path,
    photoUrl,
    ageYears: toOptionalNumber(row.age_years),
    heightCm: toOptionalNumber(row.height_cm),
    themeKey: isProfileThemeKey(row.theme_key) ? row.theme_key : DEFAULT_PROFILE_THEME,
    customThemeColor: normalizeHexColor(row.custom_theme_color),
    showPhotoOnCard: row.show_photo_on_card !== false,
    motionPreference: isMotionPreference(row.motion_preference) ? row.motion_preference : 'system',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toCardBackground(row: CardBackgroundRow, imageUrl: string | null): CardBackground | null {
  if (!isCardBackgroundKey(row.card_key) || typeof row.storage_path !== 'string' || !row.storage_path.includes('/backgrounds/')) return null;
  return {
    id: row.id,
    profileId: row.profile_id,
    cardKey: row.card_key,
    storagePath: row.storage_path,
    imageUrl,
    updatedAt: row.updated_at,
    ...normalizeBackgroundSettings({ dimPercent: row.dim_percent, blurPx: row.blur_px, zoomPercent: row.zoom_percent, focalX: row.focal_x, focalY: row.focal_y }),
  };
}

export function toBackgroundImage(row: BackgroundImageRow, imageUrl: string | null): BackgroundImage | null {
  if (typeof row.storage_path !== 'string' || !row.storage_path.includes('/backgrounds/')) return null;
  return { id: row.id, uploaderProfileId: row.uploader_profile_id ?? null, storagePath: row.storage_path, imageUrl, createdAt: row.created_at };
}

export function toSplitBackground(row: SplitBackgroundRow, imageUrl: string | null): SplitDayBackground | null {
  if (!isDayId(row.day_id) || typeof row.storage_path !== 'string' || !row.storage_path.includes('/backgrounds/')) return null;
  return {
    id: row.id,
    splitId: row.split_id,
    dayId: row.day_id,
    storagePath: row.storage_path,
    imageUrl,
    updatedAt: row.updated_at,
    ...normalizeBackgroundSettings({ dimPercent: row.dim_percent, blurPx: row.blur_px, zoomPercent: row.zoom_percent, focalX: row.focal_x, focalY: row.focal_y }),
  };
}
