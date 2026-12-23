import { useState, type FormEvent } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { ForgotPinPanel } from '../components/profileLock/ForgotPinPanel';
import { PinInput } from '../components/profileLock/PinInput';
import { FieldError } from '../components/ui/FieldError';
import { useProblem } from '../hooks/useProblem';
import { useProfileLocks } from '../hooks/useProfileLocks';
import { errorMessage } from '../services/cloud/cloudErrors';
import { describePinFailure, isValidPin, profilePinService } from '../services/cloud/profilePinService';
import type { LockedArea } from '../services/tabLocks';
import type { Profile } from '../types/gym';

interface ProfilePinGatePageProps {
  profile: Profile;
  /** What the PIN opens. The whole profile when that is what is locked. */
  area: LockedArea;
  backLabel: string;
  onBack: () => void;
  onUnlocked: () => void;
}

const AREA_NAME: Record<LockedArea, string> = { weekly: 'Plan', consistency: 'Track', library: 'Exercises', settings: 'Profile', security: 'Security' };

/** Shown instead of everything that is locked until the PIN is verified on the server. */
export function ProfilePinGatePage({ profile, area, backLabel, onBack, onUnlocked }: ProfilePinGatePageProps) {
  const { lockChoice } = useProfileLocks();
  // With the whole profile locked, its name says enough.
  const names = area === 'security' || lockChoice(profile.id) !== 'profile';
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const problem = useProblem<'pin'>();
  const [forgotOpen, setForgotOpen] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!isValidPin(pin)) return problem.show('pin', 'Enter the 4 digits.');
    setBusy(true);
    problem.clear();
    try {
      const result = await profilePinService.verifyProfilePin(profile.id, pin);
      setPin('');
      if (result.ok) onUnlocked();
      else problem.show('pin', describePinFailure(result));
    } catch (verifyError) {
      problem.show('pin', errorMessage(verifyError, 'Could not check the PIN.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page pin-gate" data-testid="pin-gate">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label={backLabel} onClick={onBack} />
      </nav>
      <section className="detail-card pin-gate__card" aria-labelledby="pin-gate-title">
        <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={72} />
        <h1 id="pin-gate-title" className="pin-gate__title">
          <Lock size={20} aria-hidden="true" /> {names ? AREA_NAME[area] : profile.name}
        </h1>
        {names && <p className="pin-gate__name">{profile.name}</p>}
        {forgotOpen ? (
          <ForgotPinPanel
            profileId={profile.id}
            profileName={profile.name}
            onCancel={() => setForgotOpen(false)}
            onReset={() => {
              setForgotOpen(false);
              onUnlocked();
            }}
          />
        ) : (
          <form className="form pin-gate__form" onSubmit={submit} noValidate>
            <PinInput
              label="Enter the 4-digit PIN"
              value={pin}
              onChange={(next) => {
                setPin(next);
                problem.clear();
              }}
              testId="pin-gate-input"
              autoFocus
              invalid={problem.input('pin')}
            />
            <FieldError problem={problem} at="pin" testId="pin-gate-error" />
            <button type="submit" className="button button--primary" disabled={busy} data-testid="pin-gate-submit">
              {busy && <Loader2 size={16} className="spin" aria-hidden="true" />} Unlock
            </button>
            <button type="button" className="link-button" onClick={() => setForgotOpen(true)} data-testid="pin-gate-forgot">
              Forgot PIN?
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
