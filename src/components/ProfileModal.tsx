import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ColorWheel } from './ui/ColorWheel';
import { Camera, ChevronRight, Crop as CropIcon, Image as ImageIcon, ImageMinus, Loader2, Palette, Plus, Ruler, Trash2, UserRound } from 'lucide-react';
import { ACCEPTED_IMAGE_TYPES, DEFAULT_GENDER, GENDER_OPTIONS } from '../constants/profileOptions';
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
import { CardBackgroundEditor } from './cardBackground/CardBackgroundEditor';
import { ProfileCard } from './ProfileCard';
import { useCardBackgrounds } from '../hooks/useCardBackgrounds';
import { cardBackgroundService } from '../services/cloud/cardBackgroundService';
import { DEFAULT_PROFILE_THEME, PROFILE_THEMES } from '../constants/profileThemes';
import { profileTileThemeStyle, setPreviewTheme } from '../services/documentTheme';
import { deriveThemePalette, normalizeHexColor } from '../utils/themeColor';
import type { MotionPreference, ProfileThemeKey } from '../types/gym';
import { MOTION_PREFERENCES, systemPrefersReducedMotion } from '../utils/motion';
import { useProblem } from '../hooks/useProblem';
import { useSave } from '../hooks/useSave';
import { refuse } from '../utils/refuse';
import { DragSegmented } from './ui/DragSegmented';
import { FieldError } from './ui/FieldError';
import { NumberInput } from './ui/NumberInput';
import { SaveButton } from './ui/SaveButton';
import { Select } from './ui/Select';

interface ProfileModalProps {
  isOpen: boolean;
  /** Names the page Back goes to. */
  backLabel?: string;
  /** The step the form opens on. */
  firstStep?: Step;
  /** When provided the modal edits this profile; otherwise it creates a new one. */
  profile: Profile | null;
  onClose: () => void;
  /** Rejects with a user-facing Error if saving fails. */
  onSave: (input: ProfileInput) => Promise<void>;
  /** Once saved: leaves the form. */
  onSaved: () => void;
  /**
   * When provided (edit mode only), a "Delete Profile" danger section is shown.
   * Runs only after an explicit confirmation; rejects with a user-facing Error on failure.
   */
  onDelete?: () => Promise<void>;
  /** Current streak, shown on the card background preview. */
  streakDays?: number;
}

type ModalView = 'form' | 'confirm-delete' | 'background';
type Step = 'details' | 'body' | 'look';

const MOTION_OPTIONS = MOTION_PREFERENCES.map((option) => ({ value: option.value, label: `${option.label}: ${option.hint}` }));

/** The two tabs people skip when they add a profile. */
const SKIPPED_STEPS = [
  { id: 'body', label: 'Body', hint: 'Age and height', icon: Ruler },
  { id: 'look', label: 'Look', hint: 'Colour and animations', icon: Palette },
] as const;

/** The profile form as a full page: Add profile and Edit profile. */
export function ProfileModal({ isOpen, profile, firstStep = 'details', onClose, onSave, onSaved, onDelete, streakDays = 0, backLabel = 'Profile' }: ProfileModalProps) {
  const { getCardBackground } = useCardBackgrounds();
  const [backgroundNotice, setBackgroundNotice] = useState<string | null>(null);
  const isEditing = profile !== null;
  const inputId = useId();
  const genderId = useId();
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
  const [step, setStepShown] = useState<Step>(firstStep);
  /** Tabs that were opened. A new profile suggests the others before it is saved. */
  const [opened, setOpened] = useState<ReadonlySet<Step>>(new Set([firstStep]));
  const [nudging, setNudging] = useState(false);
  const setStep = (next: Step) => {
    setStepShown(next);
    setOpened((current) => (current.has(next) ? current : new Set(current).add(next)));
  };
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { state: saveState, busy: saving, run } = useSave();
  const problem = useProblem<'name' | 'start' | 'age' | 'height' | 'weight' | 'form'>();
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
      problem.clear();
      setStep(firstStep);
      setOpened(new Set([firstStep]));
      setNudging(false);
      setThemeKey(profile?.themeKey ?? DEFAULT_PROFILE_THEME);
      setBackgroundNotice(null);
      setCustomThemeColor(profile?.customThemeColor ?? null);
      setShowPhotoOnCard(profile?.showPhotoOnCard ?? true);
      setMotionPreferenceValue(profile?.motionPreference ?? 'system');
      setLastCustomColor(profile?.customThemeColor ?? '#4F46E5');
      setView('form');
      setDeleting(false);
      setDeleteError(null);
      setCropSource(null);
      setPhotoError(null);
    } else {
      releaseOriginal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, profile, firstStep]);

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
      setPhotoError(refuse(validationError));
      return;
    }
    setPhotoError(null);
    releaseOriginal();
    originalUrlRef.current = URL.createObjectURL(file);
    setCropSource(originalUrlRef.current);
  };

  const handleCropError = (message: string) => {
    setCropSource(null);
    setPhotoError(refuse(message));
  };

  const missing = SKIPPED_STEPS.filter((candidate) => !opened.has(candidate.id));

  const save = async (anyway = false) => {
    if (isProcessingPhoto || saving) return;
    if (!name.trim()) {
      setStep('details');
      return problem.show('name', 'Enter a name.');
    }
    const age = parseAgeInput(ageText);
    const height = parseHeightInput(heightText);
    if (!age.ok) {
      setStep('body');
      return problem.show('age', age.error);
    }
    if (!height.ok) {
      setStep('body');
      return problem.show('height', height.error);
    }
    const weightKg = weightText.trim() === '' ? null : parseNumberInput(weightText.replace(',', '.'));
    const shownWeightKg = latestWeightKg === null ? null : Math.round(latestWeightKg * 10) / 10;
    const weightChanged = isEditing && weightKg !== null && weightKg !== shownWeightKg;
    if (isEditing && weightText.trim() !== '') {
      const weightProblem = weightKg === null ? 'Weight must be a number in kg.' : validateBodyWeight(todayKey, weightKg, 'KG');
      if (weightProblem) {
        setStep('body');
        return problem.show('weight', weightProblem);
      }
    }
    if (!isEditing && !anyway && missing.length > 0) {
      setNudging(true);
      return;
    }
    const photo: PhotoChange = !photoTouched
      ? { kind: 'keep' }
      : photoDataUrl && photoDataUrl.startsWith('data:')
        ? { kind: 'replace', dataUrl: photoDataUrl }
        : photoDataUrl
          ? { kind: 'keep' }
          : { kind: 'remove' };
    problem.clear();
    try {
      await run(async () => {
        // Weight first (upsert of today's entry is idempotent, so a retry after a failed profile save is safe).
        if (weightChanged && weightKg !== null) await saveBodyWeight(todayKey, weightKg, 'KG');
        await onSave({ name, gender, trackingStartDate: trackingStart, photo, ageYears: age.value, heightCm: height.value, themeKey, customThemeColor, showPhotoOnCard, motionPreference });
      }, onSaved);
    } catch (saveError) {
      problem.show('form', saveError instanceof Error ? saveError.message : 'Something went wrong. Please try again.');
    }
  };

  const liveHeight = parseHeightInput(heightText);

  const changeFeetInches = (feet: string, inches: string) => {
    setFeetText(feet);
    setInchesText(inches);
    const cm = feetInchesToCm(feet, inches);
    setHeightText(cm === null ? (feet.trim() === '' && inches.trim() === '' ? '' : 'x') : String(cm));
    problem.clear();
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
      setDeleteError(refuse(deleteFailure instanceof Error ? deleteFailure.message : 'Could not delete this profile.'));
      setDeleting(false);
    }
  };

  const confirmingDelete = view === 'confirm-delete' && isEditing;
  const editingBackground = view === 'background' && isEditing && profile !== null;
  const profileBackground = profile ? getCardBackground(profile.id, 'profile') : null;
  const closeView = cropSource ? () => setCropSource(null) : confirmingDelete || editingBackground ? () => setView('form') : onClose;

  let title = isEditing ? 'Edit profile' : 'New profile';
  let description = isEditing ? 'Update the details for this workout space.' : 'A space of its own for plans and progress.';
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
    <Modal isOpen={isOpen} onClose={closeView} placement="page" backLabel={closeView === onClose ? backLabel : isEditing ? 'Edit profile' : 'New profile'} title={title} description={description} icon={icon}>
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
          }}
          onSaved={() => {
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
              {deleting && <Loader2 size={16} className="spin" aria-hidden="true" />}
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
      <form className="form" noValidate
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void save();
        }}
      >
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
          <label htmlFor={inputId} className="field__label" data-required>
            Profile name
          </label>
          <input
            id={inputId}
            data-autofocus
            className="field__input"
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              problem.clear();
            }}
            placeholder="e.g. Alex"
            maxLength={PROFILE_NAME_MAX_LENGTH + 10}
            autoComplete="off"
            enterKeyHint="done"
            {...problem.input('name')}
          />
          <div className="field__meta">
            {problem.message('name') ? <FieldError problem={problem} at="name" /> : <span />}
            <span className="field__count" aria-hidden="true">
              {name.trim().length}/{PROFILE_NAME_MAX_LENGTH}
            </span>
          </div>
        </div>

        <div className="field">
          <label id={`${genderId}-label`} htmlFor={genderId} className="field__label">
            Gender
          </label>
          <Select id={genderId} labelId={`${genderId}-label`} options={GENDER_OPTIONS} value={gender} onChange={setGender} testId="profile-gender" />
        </div>

        <div className="field">
          <label htmlFor={startId} className="field__label" data-required>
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
          <span className="photo-picker__hint">Attendance counts from this day. Set it earlier to log past gym days.</span>
        </div>
        </div>

        <div className="profile-step" hidden={step !== 'look'}>
        <fieldset className="theme-picker" data-testid="theme-picker">
          <legend className="field__label">Colour theme</legend>
          <p className="theme-picker__hint">Pick a colour, or make your own with the last circle.</p>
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
                  title={theme.label}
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
                {!customThemeColor && <Plus size={16} />}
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
                  Made a little lighter so text stays readable.
                </span>
              )}
            </div>
          )}
        </fieldset>

        <div className="field">
          <label id={`${motionId}-label`} className="field__label" htmlFor={motionId}>
            Animations
          </label>
          <Select
            id={motionId}
            labelId={`${motionId}-label`}
            options={MOTION_OPTIONS}
            value={motionPreference}
            onChange={setMotionPreferenceValue}
            describedBy={`${motionId}-hint`}
            testId="profile-motion"
          />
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
              Age <span className="field__optional">optional</span>
            </label>
            <NumberInput
              id={ageId}
              placeholder={`${MIN_AGE_YEARS} to ${MAX_AGE_YEARS}`}
              value={ageText}
              onChange={(text) => {
                setAgeText(text);
                problem.clear();
              }}
              {...problem.input('age')}
              data-testid="profile-age"
            />
            <FieldError problem={problem} at="age" testId="profile-details-error" />
          </div>
          <div className="field height-field">
            <div className="height-field__head">
              <label htmlFor={heightId} className="field__label">
                Height <span className="field__optional">optional</span>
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
              <NumberInput
                id={heightId}
                decimals
                placeholder={`${MIN_HEIGHT_CM} to ${MAX_HEIGHT_CM}`}
                value={heightText}
                onChange={(text) => {
                  setHeightText(text);
                  problem.clear();
                }}
                {...problem.input('height')}
                data-testid="profile-height"
              />
            ) : (
              <div className="height-field__feet">
                <label className="height-field__part">
                  <NumberInput
                    id={heightId}
                    placeholder="5"
                    value={feetText}
                    onChange={(text) => changeFeetInches(text, inchesText)}
                    {...problem.input('height')}
                    aria-label="Height, feet"
                    data-testid="profile-height-ft"
                  />
                  <span>ft</span>
                </label>
                <label className="height-field__part">
                  <NumberInput
                    decimals
                    placeholder="9"
                    value={inchesText}
                    onChange={(text) => changeFeetInches(feetText, text)}
                    {...problem.input('height')}
                    aria-label="Height, inches"
                    data-testid="profile-height-in"
                  />
                  <span>in</span>
                </label>
              </div>
            )}
            <FieldError problem={problem} at="height" testId="profile-details-error" />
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
              <NumberInput
                id={weightId}
                decimals
                placeholder="72.5"
                value={weightText}
                onChange={(text) => {
                  setWeightText(text);
                  problem.clear();
                }}
                {...problem.input('weight')}
                data-testid="profile-weight"
              />
              <FieldError problem={problem} at="weight" testId="profile-details-error" />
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
        {isEditing && <span className="photo-picker__hint">A new weight is saved for today.</span>}
        </div>

        <FieldError problem={problem} at="form" testId="profile-form-error" />

        <div className="modal__actions profile-steps__actions">
          <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <SaveButton state={saveState} label={isEditing ? 'Save changes' : 'Save profile'} disabled={isProcessingPhoto} testId="profile-save" />
        </div>

      </form>
      )}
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
      {!isEditing && (
        <Modal
          isOpen={nudging}
          onClose={() => setNudging(false)}
          title={missing.length > 1 ? 'Add body and look too?' : missing[0]?.id === 'look' ? 'Pick a look too?' : 'Add body too?'}
          description="It takes a few seconds."
          icon={<UserRound size={24} aria-hidden="true" />}
        >
          <div className="profile-nudge" data-testid="profile-nudge">
            {missing.map(({ id, label, hint, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="profile-nudge__option"
                onClick={() => {
                  setNudging(false);
                  setStep(id);
                }}
                data-testid={`profile-nudge-${id}`}
              >
                <span className="empty-line__icon" aria-hidden="true">
                  <Icon size={16} />
                </span>
                <span className="profile-nudge__text">
                  <strong>{label}</strong>
                  <span>{hint}</span>
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setNudging(false);
                void save(true);
              }}
              data-testid="profile-nudge-skip"
            >
              Save anyway
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
