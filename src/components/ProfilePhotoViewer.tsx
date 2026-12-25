import { useEffect, useRef, useState } from 'react';
import { Camera, ImageMinus } from 'lucide-react';
import { ACCEPTED_IMAGE_TYPES } from '../constants/profileOptions';
import { validateImageFile } from '../utils/imageUtils';
import { errorMessage } from '../services/cloud/cloudErrors';
import { DEFAULT_PROFILE_THEME } from '../constants/profileThemes';
import type { PhotoChange, Profile, ProfileInput } from '../types/gym';
import { ImageCropper } from './ImageCropper';
import { Modal } from './Modal';
import { ProfileAvatar } from './ProfileAvatar';

interface ProfilePhotoViewerProps {
  profile: Profile;
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: ProfileInput) => Promise<void>;
  onSaved: (message: string) => void;
}

/** The profile picture, large, with Update and Remove. Only the picture changes. */
export function ProfilePhotoViewer({ profile, isOpen, onClose, onSave, onSaved }: ProfilePhotoViewerProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSource(null);
    setError(null);
  }, [isOpen]);
  useEffect(() => () => void (source && URL.revokeObjectURL(source)), [source]);

  const change = async (photo: PhotoChange, done: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const { name, gender, trackingStartDate, ageYears, heightCm, themeKey, customThemeColor, showPhotoOnCard, motionPreference } = profile;
    try {
      await onSave({ name, gender, trackingStartDate, photo, ageYears, heightCm, themeKey: themeKey ?? DEFAULT_PROFILE_THEME, customThemeColor, showPhotoOnCard, motionPreference });
      onSaved(done);
    } catch (failure) {
      setError(errorMessage(failure, 'Could not save the picture.'));
    } finally {
      setBusy(false);
      setSource(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={source ? 'Adjust photo' : profile.name} placement="top">
      {source ? (
        <ImageCropper
          sourceUrl={source}
          onCancel={() => setSource(null)}
          onConfirm={(dataUrl) => void change({ kind: 'replace', dataUrl }, 'Picture updated')}
          onError={(message) => {
            setSource(null);
            setError(message);
          }}
        />
      ) : (
        <div className="photo-viewer" data-testid="photo-viewer">
          <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={264} />
          {error && (
            <p className="field__error" role="alert">
              {error}
            </p>
          )}
          <div className="modal__actions">
            {profile.photoUrl && (
              <button type="button" className="button button--ghost button--danger-text" onClick={() => void change({ kind: 'remove' }, 'Picture removed')} disabled={busy} data-testid="photo-remove">
                <ImageMinus size={16} aria-hidden="true" /> Remove
              </button>
            )}
            <button type="button" className="button button--primary" onClick={() => fileRef.current?.click()} disabled={busy} data-testid="photo-update">
              <Camera size={16} aria-hidden="true" /> Update
            </button>
          </div>
          <input
            ref={fileRef}
            className="visually-hidden"
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            tabIndex={-1}
            aria-label="Choose a profile picture"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              const wrong = validateImageFile(file);
              setError(wrong);
              if (!wrong) setSource(URL.createObjectURL(file));
            }}
          />
        </div>
      )}
    </Modal>
  );
}
