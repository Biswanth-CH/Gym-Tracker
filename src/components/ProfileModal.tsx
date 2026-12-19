import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ColorWheel } from './ui/ColorWheel';
import { Camera, Crop as CropIcon, Image as ImageIcon, ImageMinus, Loader2, Plus, Trash2, UserRound } from 'lucide-react';
import { ACCEPTED_IMAGE_TYPES, DEFAULT_GENDER, GENDER_OPTIONS, isGender } from '../constants/profileOptions';
import { PROFILE_NAME_MAX_LENGTH } from '../constants/storageKeys';
import type { Gender, PhotoChange, Profile, ProfileInput } from '../types/gym';
import { toDateKey } from '../utils/dateUtils';
import { useBodyWeight } from '../hooks/useBodyWeight';
import { useToday } from '../hooks/useToday';
import { validateBodyWeight } from '../services/cloud/bodyWeightService';
import {
  MAX_AGE_YEARS,
  MAX_HEIGHT_CM,
  MIN_AGE_YEARS,
  MIN_HEIGHT_CM,
  calculateBmi,
  formatBmi,
  parseAgeInput,
  parseHeightInput,
  cmToFeetInches,
  feetInchesToCm,
  formatHeightBoth,
} from '../utils/profileDetails';
import { formatNumber, parseNumberInput } from '../utils/workoutUtils';
import { validateImageFile } from '../utils/imageUtils';
import { ImageCropper } from './ImageCropper';
import { Modal } from './Modal';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileLockSettings } from './profileLock/ProfileLockSettings';
import { CardBackgroundEditor } from './cardBackground/CardBackgroundEditor';
import { ProfileCard } from './ProfileCard';
import { useCardBackgrounds } from '../hooks/useCardBackgrounds';
import { cardBackgroundService } from '../services/cloud/cardBackgroundService';
import { DEFAULT_PROFILE_THEME, PROFILE_THEMES } from '../constants/profileThemes';
import { profileTileThemeStyle, setPreviewTheme } from '../services/documentTheme';
import { deriveThemePalette, normalizeHexColor } from '../utils/themeColor';
import type { MotionPreference, ProfileThemeKey } from '../types/gym';
import { MOTION_PREFERENCES, isMotionPreference, systemPrefersReducedMotion } from '../utils/motion';
import { DragSegmented } from './ui/DragSegmented';

interface ProfileModalProps {
  isOpen: boolean;
  /** When provided the modal edits this profile; otherwise it creates a new one. */
  profile: Profile | null;
  onClose: () => void;
  /** Rejects with a user-facing Error if saving fails. */
  onSave: (input: ProfileInput) => Promise<void>;
  /**
   * When provided (edit mode only), a "Delete Profile" danger section is shown.
   * Runs only after an explicit confirmation; rejects with a user-facing Error on failure.
   */
  onDelete?: () => Promise<void>;
  /** Current streak, shown on the card background preview. */
  streakDays?: number;
  /** `page`: shown as a full page (Edit profile from Profile settings) instead of a pop-up. */
  presentation?: 'dialog' | 'page';
}

type ModalView = 'form' | 'confirm-delete' | 'background';

export function ProfileModal({ isOpen, profile, onClose, onSave, onDelete, streakDays = 0, presentation = 'dialog' }: ProfileModalProps) {
  const { getCardBackground } = useCardBackgrounds();
  const [backgroundNotice, setBackgroundNotice] = useState<string | null>(null);
  const isEditing = profile !== null;
  const inputId = useId();
  const genderId = useId();
  const errorId = useId();
  const startId = useId();
  const photoErrorId = useId();
  const ageId = useId();
  const heightId = useId();
  const weightId = useId();
  const dangerHeadingId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender>(DEFAULT_GENDER);
  /** Image shown in the preview: the saved photo's signed URL, or a newly cropped data URL. */
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  /** True once the picture was replaced or removed in this session. */
  const [photoTouched, setPhotoTouched] = useState(false);
  const [trackingStart, setTrackingStart] = useState(() => toDateKey(new Date()));
  const [ageText, setAgeText] = useState('');
  const [heightText, setHeightText] = useState('');
  // Height can be typed in cm or ft + in; it is always kept (and saved) in cm.
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');
  const [feetText, setFeetText] = useState('');
  const [inchesText, setInchesText] = useState('');
  const [weightText, setWeightText] = useState('');
  // Weight is not a profile column: it is the latest body_weight_entries row (Edit writes today's entry).
  const todayKey = useToday();
  const { entries: weightEntries, save: saveBodyWeight } = useBodyWeight(profile?.id ?? '');
  const latestWeightKg = weightEntries.length > 0 ? weightEntries[weightEntries.length - 1].weightKg : null;
  const latestWeightRef = useRef(latestWeightKg);
  latestWeightRef.current = latestWeightKg;
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [themeKey, setThemeKey] = useState<ProfileThemeKey>(DEFAULT_PROFILE_THEME);
  /** Exact custom colour (#RRGGBB) or null when a preset is chosen. */
  const [customThemeColor, setCustomThemeColor] = useState<string | null>(null);
  /** Phase 8: picture shown on the Profiles page card (the photo itself is never deleted by this). */
  const [showPhotoOnCard, setShowPhotoOnCard] = useState(true);
  /** Phase 9: animation intensity for this profile. */
  const [motionPreference, setMotionPreferenceValue] = useState<MotionPreference>('system');
  const motionId = useId();
  /** Last custom colour picked in this dialog, so the colour input reopens on it. */
  const [lastCustomColor, setLastCustomColor] = useState('#4F46E5');
  const [hexText, setHexText] = useState('');
  const customPalette = useMemo(() => (customThemeColor ? deriveThemePalette(customThemeColor) : null), [customThemeColor]);
  const [view, setView] = useState<ModalView>('form');
  // Liquid Glass: the long form is split into three short steps (all fields stay mounted, so nothing resets).
  const [step, setStep] = useState<'details' | 'body' | 'look'>('details');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  /** Image currently being cropped (object URL of the upload, or the saved avatar). */
  const [cropSource, setCropSource] = useState<string | null>(null);
  /** Object URL of the latest upload in this session, so "Adjust" can re-crop from the original. Never stored. */
  const originalUrlRef = useRef<string | null>(null);
  const isProcessingPhoto = cropSource !== null;

  const releaseOriginal = () => {
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    originalUrlRef.current = null;
  };

  useEffect(() => {
    if (isOpen) {
      setName(profile?.name ?? '');
      setGender(profile?.gender ?? DEFAULT_GENDER);
      setPhotoDataUrl(profile?.photoUrl ?? null);
      setPhotoTouched(false);
      setTrackingStart(profile?.trackingStartDate ?? toDateKey(new Date()));
      setAgeText(profile?.ageYears != null ? String(profile.ageYears) : '');
      setHeightText(profile?.heightCm != null ? String(profile.heightCm) : '');
      setHeightUnit('cm');
      setFeetText('');
      setInchesText('');
      setWeightText(latestWeightRef.current !== null ? formatNumber(Math.round(latestWeightRef.current * 10) / 10) : '');
      setDetailsError(null);
      setStep('details');
      setThemeKey(profile?.themeKey ?? DEFAULT_PROFILE_THEME);
      setBackgroundNotice(null);
      setCustomThemeColor(profile?.customThemeColor ?? null);
      setShowPhotoOnCard(profile?.showPhotoOnCard ?? true);
      setMotionPreferenceValue(profile?.motionPreference ?? 'system');
      setLastCustomColor(profile?.customThemeColor ?? '#4F46E5');
      setView('form');
      setDeleting(false);
      setDeleteError(null);
      setSaving(false);
      setCropSource(null);
      setError(null);
      setPhotoError(null);
    } else {
      releaseOriginal();
    }
  }, [isOpen, profile]);

  useEffect(() => releaseOriginal, []);

  // Live theme preview while the dialog is open; closing (Save or Cancel) drops the preview,
  // so the saved theme (or the previous one) is shown again.
  useEffect(() => {
    if (!isOpen) return;
    setPreviewTheme({ themeKey, customThemeColor });
    return () => setPreviewTheme(null);
  }, [isOpen, themeKey, customThemeColor]);

  // Keep the HEX field in step with the colour input (typing a partial value doesn't reset it).
  useEffect(() => {
    if (customThemeColor && normalizeHexColor(hexText) !== customThemeColor) setHexText(customThemeColor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customThemeColor]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow re-selecting the same file later
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setPhotoError(validationError);
      return;
    }
    setPhotoError(null);
    releaseOriginal();
    originalUrlRef.current = URL.createObjectURL(file);
    setCropSource(originalUrlRef.current);
  };

  const handleCropError = (message: string) => {
    setCropSource(null);
    setPhotoError(message);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isProcessingPhoto || saving) return;
    if (!name.trim()) {
      setStep('details');
      setError('Please enter a profile name.');
      return;
    }
    const age = parseAgeInput(ageText);
    const height = parseHeightInput(heightText);
    if (!age.ok) {
      setStep('body');
      return setDetailsError(age.error);
    }
    if (!height.ok) {
      setStep('body');
      return setDetailsError(height.error);
    }
    const weightKg = weightText.trim() === '' ? null : parseNumberInput(weightText.replace(',', '.'));
    const shownWeightKg = latestWeightKg === null ? null : Math.round(latestWeightKg * 10) / 10;
    const weightChanged = isEditing && weightKg !== null && weightKg !== shownWeightKg;
    if (isEditing && weightText.trim() !== '') {
      const weightProblem = weightKg === null ? 'Weight must be a number in kg.' : validateBodyWeight(todayKey, weightKg, 'KG');
      if (weightProblem) {
        setStep('body');
        return setDetailsError(weightProblem);
      }
    }
    const photo: PhotoChange = !photoTouched
      ? { kind: 'keep' }
      : photoDataUrl && photoDataUrl.startsWith('data:')
        ? { kind: 'replace', dataUrl: photoDataUrl }
        : photoDataUrl
          ? { kind: 'keep' }
          : { kind: 'remove' };
    setSaving(true);
    setError(null);
    try {
      // Weight first (upsert of today's entry is idempotent, so a retry after a failed profile save is safe).
      if (weightChanged && weightKg !== null) await saveBodyWeight(todayKey, weightKg, 'KG');
      await onSave({ name, gender, trackingStartDate: trackingStart, photo, ageYears: age.value, heightCm: height.value, themeKey, customThemeColor, showPhotoOnCard, motionPreference });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const liveHeight = parseHeightInput(heightText);

  const changeFeetInches = (feet: string, inches: string) => {
    setFeetText(feet);
    setInchesText(inches);
    const cm = feetInchesToCm(feet, inches);
    setHeightText(cm === null ? (feet.trim() === '' && inches.trim() === '' ? '' : 'x') : String(cm));
    setDetailsError(null);
  };

  const switchHeightUnit = (unit: 'cm' | 'ft') => {
    if (unit === heightUnit) return;
    if (unit === 'ft') {
      const parsed = parseHeightInput(heightText);
      if (parsed.ok && parsed.value !== null) {
        const { feet, inches } = cmToFeetInches(parsed.value);
        setFeetText(String(feet));
        setInchesText(String(inches));
      } else {
        setFeetText('');
        setInchesText('');
      }
    }
    setHeightUnit(unit);
  };
  const liveBmi = calculateBmi(liveHeight.ok ? liveHeight.value : null, parseNumberInput(weightText.replace(',', '.')));

  const confirmDelete = async () => {
    if (!onDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete();
    } catch (deleteFailure) {
      setDeleteError(deleteFailure instanceof Error ? deleteFailure.message : 'Could not delete this profile.');
      setDeleting(false);
    }
  };

  const confirmingDelete = view === 'confirm-delete' && isEditing;
  const editingBackground = view === 'background' && isEditing && profile !== null;
  const profileBackground = profile ? getCardBackground(profile.id, 'profile') : null;
  const closeView = cropSource ? () => setCropSource(null) : confirmingDelete || editingBackground ? () => setView('form') : onClose;

  let title = isEditing ? 'Edit profile' : 'New profile';
  let description = isEditing ? 'Update the details for this workout space.' : 'Create a personal space to plan your training week.';
  let icon = <UserRound size={24} aria-hidden="true" />;
  if (cropSource) {
    title = 'Adjust photo';
    description = 'Drag and zoom so your face sits inside the circle.';
    icon = <CropIcon size={24} aria-hidden="true" />;
  } else if (confirmingDelete) {
    title = `Delete “${profile?.name ?? ''}”?`;
    description =
      'This permanently deletes the profile and all of its attendance, workout splits, set plans, daily progress, personal records, body-weight entries and photo on every device. This can’t be undone.';
    icon = <Trash2 size={24} aria-hidden="true" />;
  } else if (editingBackground) {
    title = 'Customize Card Background';
    description = 'This image appears behind this profile’s card on the Profiles page. Your profile picture stays as it is.';
    icon = <ImageIcon size={24} aria-hidden="true" />;
  }

  return (
    <Modal isOpen={isOpen} onClose={closeView} placement={presentation === 'page' ? 'page' : 'top'} backLabel={closeView === onClose ? 'Profile' : 'Edit profile'} title={title} description={description} icon={icon}>
      {editingBackground && profile ? (
        <CardBackgroundEditor
          actingProfileId={profile.id}
          background={profileBackground ? { storagePath: profileBackground.storagePath, imageUrl: profileBackground.imageUrl, settings: profileBackground } : null}
          renderPreview={(preview) => (
            <ProfileCard
              profile={{ ...profile, showPhotoOnCard }}
              streakDays={streakDays}
              isLocked={false}
              onOpen={() => undefined}
              background={preview}
              isPreview
            />
          )}
          onSave={async (image, settings) => {
            await cardBackgroundService.save({ profileId: profile.id, cardKey: 'profile', storagePath: image.storagePath, settings, existing: profileBackground });
            setView('form');
            setBackgroundNotice('Card background saved');
          }}
          onRemove={async () => {
            if (profileBackground) await cardBackgroundService.remove(profileBackground);
            setView('form');
            setBackgroundNotice('Card background removed');
          }}
          onCancel={() => setView('form')}
        />
      ) : confirmingDelete ? (
        <div data-testid="profile-delete-confirm">
          {deleteError && (
            <p className="field__error" role="alert">
              {deleteError}
            </p>
          )}
          <div className="modal__actions">
            <button type="button" className="button button--ghost" onClick={() => setView('form')} disabled={deleting} data-autofocus>
              Cancel
            </button>
            <button
              type="button"
              className="button button--danger"
              onClick={() => void confirmDelete()}
              disabled={deleting}
              data-testid="profile-delete-confirm-button"
            >
              {deleting && <Loader2 size={18} className="spin" aria-hidden="true" />}
              {deleting ? 'Deleting…' : 'Delete Profile'}
            </button>
          </div>
        </div>
      ) : cropSource ? (
        <ImageCropper
          sourceUrl={cropSource}
          onCancel={() => setCropSource(null)}
          onConfirm={(dataUrl) => {
            setPhotoDataUrl(dataUrl);
            setPhotoTouched(true);
            setCropSource(null);
          }}
          onError={handleCropError}
        />
      ) : (
      <form className="form" onSubmit={handleSubmit} noValidate>
        <DragSegmented
          className="profile-steps"
          kind="tabs"
          label="Profile sections"
          options={[
            { id: 'details', label: 'Details', testId: 'profile-step-details' },
            { id: 'body', label: 'Body', testId: 'profile-step-body' },
            { id: 'look', label: 'Look', testId: 'profile-step-look' },
          ]}
          value={step}
          onChange={setStep}
        />
        <div className="profile-step" hidden={step !== 'details'}>
        <div className="photo-picker">
          <div className="photo-picker__preview" aria-busy={isProcessingPhoto}>
            {photoDataUrl || name.trim() ? (
              <ProfileAvatar seed={profile?.id ?? 'new-profile'} name={name || '?'} photoUrl={photoDataUrl} size={88} />
            ) : (
              <span className="photo-picker__placeholder" aria-hidden="true">
                <UserRound size={36} />
              </span>
            )}
            {isProcessingPhoto && (
              <span className="photo-picker__busy" aria-hidden="true">
                <Loader2 size={24} className="spin" />
              </span>
            )}
          </div>
          <div className="photo-picker__body">
            <span className="field__label">Profile picture</span>
            <div className="photo-picker__actions">
              <button
                type="button"
                className="button button--ghost button--compact"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessingPhoto}
                aria-describedby={photoError ? photoErrorId : undefined}
              >
                <Camera size={16} aria-hidden="true" />
                {photoDataUrl ? 'Change' : 'Upload'}
              </button>
              {photoDataUrl && (
                <button
                  type="button"
                  className="button button--ghost button--compact"
                  onClick={() => setCropSource(originalUrlRef.current ?? photoDataUrl)}
                >
                  <CropIcon size={16} aria-hidden="true" />
                  Adjust
                </button>
              )}
              {photoDataUrl && (
                <button
                  type="button"
                  className="button button--ghost button--compact button--danger-text"
                  onClick={() => {
                    setPhotoDataUrl(null);
                    setPhotoTouched(true);
                    setPhotoError(null);
                  }}
                  disabled={isProcessingPhoto}
                >
                  <ImageMinus size={16} aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>
            <span className="photo-picker__hint">JPG, PNG or WebP</span>
            <input
              ref={fileInputRef}
              className="visually-hidden"
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              onChange={handleFileChange}
              tabIndex={-1}
              aria-label="Upload profile picture"
              data-testid="photo-input"
            />
          </div>
        </div>
        {photoError && (
          <p id={photoErrorId} className="field__error photo-picker__error" role="alert">
            {photoError}
          </p>
        )}

        <div className="field">
          <label htmlFor={inputId} className="field__label">
            Profile name
          </label>
          <input
            id={inputId}
            data-autofocus
            className={`field__input${error ? ' field__input--invalid' : ''}`}
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Alex"
            maxLength={PROFILE_NAME_MAX_LENGTH + 10}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          <div className="field__meta">
            {error ? (
              <p id={errorId} className="field__error" role="alert">
                {error}
              </p>
            ) : (
              <span />
            )}
            <span className="field__count" aria-hidden="true">
              {name.trim().length}/{PROFILE_NAME_MAX_LENGTH}
            </span>
          </div>
        </div>

        <div className="field">
          <label htmlFor={genderId} className="field__label">
            Gender
          </label>
          <div className="select-wrapper">
            <select
              id={genderId}
              className="field__input field__select"
              value={gender}
              onChange={(event) => {
                if (isGender(event.target.value)) setGender(event.target.value);
              }}
            >
              {GENDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor={startId} className="field__label">
            Tracking start date
          </label>
          <input
            id={startId}
            className="field__input"
            type="date"
            value={trackingStart}
            max={toDateKey(new Date())}
            onChange={(event) => event.target.value && setTrackingStart(event.target.value)}
            data-testid="profile-tracking-start"
          />
          <span className="photo-picker__hint">Attendance and consistency are counted from this date. Set it earlier to log past gym days.</span>
        </div>
        </div>

        <div className="profile-step" hidden={step !== 'look'}>
        <fieldset className="theme-picker" data-testid="theme-picker">
          <legend className="field__label">Colour theme</legend>
          <p className="theme-picker__hint">Pick a colour, or tap the last circle to choose your own on the colour wheel.</p>
          <div className="theme-picker__options" role="radiogroup" aria-label="Colour theme">
            {PROFILE_THEMES.map((theme) => {
              const isSelected = customThemeColor === null && themeKey === theme.key;
              return (
                <button
                  key={theme.key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`theme-swatch${isSelected ? ' is-selected' : ''}`}
                  data-theme={theme.key}
                  onClick={() => {
                    // Choosing a preset clears the custom colour.
                    setThemeKey(theme.key);
                    setCustomThemeColor(null);
                  }}
                  title={`${theme.label} – ${theme.description}`}
                  aria-label={theme.label}
                  data-testid={`theme-${theme.key}`}
                >
                  <span className="theme-swatch__dot" aria-hidden="true" />
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={customThemeColor !== null}
              className={`theme-swatch theme-swatch--custom${customThemeColor ? ' is-selected' : ''}`}
              data-theme={customThemeColor ? 'custom' : undefined}
              style={profileTileThemeStyle(customThemeColor)}
              title="Custom colour"
              aria-label="Custom colour: opens the colour wheel"
              onClick={() => setCustomThemeColor(customThemeColor ?? lastCustomColor)}
              data-testid="theme-custom-input"
            >
              <span className="theme-swatch__dot theme-swatch__dot--custom" aria-hidden="true">
                {!customThemeColor && <Plus size={16} strokeWidth={2.6} />}
              </span>
            </button>
          </div>
          {customThemeColor && (
            <div className="theme-picker__custom">
              <ColorWheel
                value={customThemeColor}
                onChange={(next) => {
                  setCustomThemeColor(next);
                  setLastCustomColor(next);
                }}
              />
              <label className="theme-picker__hex">
                <span>HEX</span>
                <input
                  className="field__input"
                  value={hexText}
                  maxLength={7}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => {
                    setHexText(event.target.value);
                    const next = normalizeHexColor(event.target.value);
                    if (next) {
                      setCustomThemeColor(next);
                      setLastCustomColor(next);
                    }
                  }}
                  data-testid="theme-custom-hex"
                />
              </label>
              {customPalette?.adjusted && (
                <span className="photo-picker__hint" data-testid="theme-custom-adjusted">
                  Lightened slightly on dark screens so text stays readable.
                </span>
              )}
            </div>
          )}
        </fieldset>

        <div className="field">
          <label className="field__label" htmlFor={motionId}>
            Animations
          </label>
          <select
            id={motionId}
            className="field__input field__select"
            value={motionPreference}
            onChange={(event) => {
              if (isMotionPreference(event.target.value)) setMotionPreferenceValue(event.target.value);
            }}
            aria-describedby={`${motionId}-hint`}
            data-testid="profile-motion"
          >
            {MOTION_PREFERENCES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label} — {option.hint}
              </option>
            ))}
          </select>
          <span id={`${motionId}-hint`} className="photo-picker__hint">
            {systemPrefersReducedMotion()
              ? 'This device asks for reduced motion, so animations stay reduced even with “Full”.'
              : 'Applies when this profile is open, on every device.'}
          </span>
        </div>

        {isEditing && profile && (
          <section className="card-bg-setting" aria-label="Card background" data-testid="profile-card-background-setting">
            <div className="card-bg-setting__text">
              <span className="field__label">Card background</span>
              <span className="photo-picker__hint">
                {getCardBackground(profile.id, 'profile') ? 'Custom image on the Profiles page card.' : 'Default card design.'}
              </span>
            </div>
            <button
              type="button"
              className="button button--ghost button--compact"
              onClick={() => {
                setBackgroundNotice(null);
                setView('background');
              }}
              disabled={saving}
              data-testid="profile-customize-background"
            >
              <ImageIcon size={16} aria-hidden="true" /> Customize Card Background
            </button>
            {backgroundNotice && (
              <p className="inline-success" role="status" data-testid="profile-background-notice">
                {backgroundNotice}
              </p>
            )}
          </section>
        )}
        </div>

        <div className="profile-step" hidden={step !== 'body'}>
        <div className="profile-details-row">
          <div className="field">
            <label htmlFor={ageId} className="field__label">
              Age <span className="muted">(optional)</span>
            </label>
            <input
              id={ageId}
              className="field__input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder={`${MIN_AGE_YEARS}–${MAX_AGE_YEARS}`}
              value={ageText}
              onChange={(event) => {
                setAgeText(event.target.value);
                setDetailsError(null);
              }}
              data-testid="profile-age"
            />
          </div>
          <div className="field height-field">
            <div className="height-field__head">
              <label htmlFor={heightId} className="field__label">
                Height <span className="muted">(optional)</span>
              </label>
              <DragSegmented
                className="segmented--compact height-field__units"
                label="Height unit"
                options={[
                  { id: 'cm', label: 'cm', testId: 'height-unit-cm' },
                  { id: 'ft', label: 'ft', testId: 'height-unit-ft' },
                ]}
                value={heightUnit}
                onChange={switchHeightUnit}
              />
            </div>
            {heightUnit === 'cm' ? (
              <input
                id={heightId}
                className="field__input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={`${MIN_HEIGHT_CM}–${MAX_HEIGHT_CM} cm`}
                value={heightText}
                onChange={(event) => {
                  setHeightText(event.target.value);
                  setDetailsError(null);
                }}
                data-testid="profile-height"
              />
            ) : (
              <div className="height-field__feet">
                <label className="height-field__part">
                  <input
                    id={heightId}
                    className="field__input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="5"
                    value={feetText}
                    onChange={(event) => changeFeetInches(event.target.value, inchesText)}
                    aria-label="Height, feet"
                    data-testid="profile-height-ft"
                  />
                  <span>ft</span>
                </label>
                <label className="height-field__part">
                  <input
                    className="field__input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="9"
                    value={inchesText}
                    onChange={(event) => changeFeetInches(feetText, event.target.value)}
                    aria-label="Height, inches"
                    data-testid="profile-height-in"
                  />
                  <span>in</span>
                </label>
              </div>
            )}
            {liveHeight.ok && liveHeight.value !== null && (
              <span className="height-field__both" data-testid="profile-height-both">
                {formatHeightBoth(liveHeight.value)}
              </span>
            )}
          </div>
          {isEditing && (
            <div className="field">
              <label htmlFor={weightId} className="field__label">
                Weight, kg <span className="muted">(today)</span>
              </label>
              <input
                id={weightId}
                className="field__input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="e.g. 72.5"
                value={weightText}
                onChange={(event) => {
                  setWeightText(event.target.value);
                  setDetailsError(null);
                }}
                data-testid="profile-weight"
              />
            </div>
          )}
          {isEditing && (
            <div className="field">
              <span className="field__label">BMI</span>
              <output className="profile-bmi" data-bmi={liveBmi?.category.toLowerCase()} htmlFor={`${heightId} ${weightId}`} data-testid="profile-bmi">
                {liveBmi ? formatBmi(liveBmi) : 'Add height and weight'}
              </output>
            </div>
          )}
        </div>
        {isEditing && <span className="photo-picker__hint">A changed weight is saved as today’s body-weight entry and appears in your weight graph.</span>}
        {detailsError && (
          <p className="field__error" role="alert" data-testid="profile-details-error">
            {detailsError}
          </p>
        )}
        </div>

        <div className="modal__actions profile-steps__actions">
          <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="button button--primary" disabled={isProcessingPhoto || saving} data-testid="profile-save">
            {saving && <Loader2 size={18} className="spin" aria-hidden="true" />}
            {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Save profile'}
          </button>
        </div>

      </form>
      )}
      {isEditing && profile && view === 'form' && !cropSource && step === 'details' && <ProfileLockSettings profileId={profile.id} profileName={profile.name} />}
      {isEditing && onDelete && view === 'form' && !cropSource && step === 'details' && (
        <section className="danger-zone" aria-labelledby={dangerHeadingId}>
          <h3 id={dangerHeadingId} className="danger-zone__title">
            Danger zone
          </h3>
          <p className="danger-zone__text">Deleting removes this profile and all of its training data from your account.</p>
          <button
            type="button"
            className="button button--ghost button--danger-text danger-zone__button"
            onClick={() => {
              setDeleteError(null);
              setView('confirm-delete');
            }}
            disabled={saving}
            data-testid="profile-delete"
          >
            <Trash2 size={16} aria-hidden="true" /> Delete Profile
          </button>
        </section>
      )}
    </Modal>
  );
}
