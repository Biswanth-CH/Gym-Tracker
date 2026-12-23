import { useRef, useState, type FormEvent } from 'react';
import { BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, CheckCircle2, CircleHelp, KeyRound, Lock, LockOpen, UserRound } from 'lucide-react';
import { FieldError } from '../ui/FieldError';
import { SaveButton } from '../ui/SaveButton';
import { SettingsCard, SettingsRow, SwitchRow } from '../ui/SettingsRow';
import { useProblem } from '../../hooks/useProblem';
import { useSave } from '../../hooks/useSave';
import { useProfileLocks } from '../../hooks/useProfileLocks';
import { errorMessage } from '../../services/cloud/cloudErrors';
import { describePinFailure, isValidPin, profilePinService, type PinCheckResult } from '../../services/cloud/profilePinService';
import { LOCKABLE_TABS, tabLocks, type LockChoice, type LockableTab } from '../../services/tabLocks';
import { refuse } from '../../utils/refuse';
import { ForgotPinPanel } from './ForgotPinPanel';
import { PinInput } from './PinInput';

type LockMode = 'idle' | 'enable' | 'change' | 'remove' | 'forgot';

interface ProfileLockSettingsProps {
  profileId: string;
  profileName: string;
}

const TABS: Record<LockableTab, { label: string; icon: typeof CalendarDays }> = {
  weekly: { label: 'Plan', icon: CalendarDays },
  consistency: { label: 'Track', icon: ChartNoAxesColumnIncreasing },
  library: { label: 'Exercises', icon: BookOpen },
  settings: { label: 'Profile', icon: UserRound },
};

/**
 * The PIN (saved on the server, hashed) and what it locks on this device. PIN digits only live in
 * component state while typing.
 */
export function ProfileLockSettings({ profileId, profileName }: ProfileLockSettingsProps) {
  const { isProfileLocked, lockChoice, openArea } = useProfileLocks();
  const locked = isProfileLocked(profileId);
  const [mode, setMode] = useState<LockMode>('idle');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  /** What the new PIN is going to lock. */
  const [wanted, setWanted] = useState<LockChoice>('profile');
  const { state: saveState, busy, run: save } = useSave();
  const problem = useProblem<'current' | 'new' | 'confirm' | 'form'>();
  const [success, setSuccess] = useState<string | null>(null);
  const [lastTab, setLastTab] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  // Without a PIN nothing is locked. The switches then show what the new PIN is going to lock.
  const enabling = mode === 'enable';
  const choice: LockChoice | null = locked ? lockChoice(profileId) : enabling ? wanted : null;
  const whole = choice === 'profile';
  const tabs = choice === null || choice === 'profile' ? [] : choice;

  const reset = (next: LockMode) => {
    setMode(next);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    problem.clear();
    setSuccess(null);
  };

  const askForNewPin = (lock: LockChoice) => {
    setWanted(lock);
    if (enabling) return;
    reset('enable');
    window.setTimeout(() => {
      formRef.current?.querySelector('input')?.focus({ preventScroll: true });
      formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };

  const choose = (next: LockChoice) => {
    setLastTab(false);
    if (!locked) {
      if (next.length === 0) reset('idle');
      else askForNewPin(next);
      return;
    }
    if (next.length === 0) {
      setLastTab(refuse(true));
      return;
    }
    tabLocks.choose(profileId, next);
    // The PIN was entered to get here, so nothing closes behind the owner's back.
    openArea(profileId, 'security');
  };

  const run = async (action: () => Promise<PinCheckResult>, successMessage: string) => {
    if (busy) return;
    problem.clear();
    setSuccess(null);
    let refused: PinCheckResult | null = null;
    try {
      await save(
        async () => {
          const result = await action();
          if (!result.ok) {
            refused = result;
            throw new Error('refused');
          }
        },
        () => {
          reset('idle');
          setSuccess(successMessage);
        },
      );
    } catch (actionError) {
      if (enabling) tabLocks.choose(profileId, 'profile');
      if (refused) problem.show(enabling ? 'form' : 'current', describePinFailure(refused));
      else problem.show('form', errorMessage(actionError, 'Could not update the PIN.'));
    }
  };

  const submitNewPin = (event: FormEvent) => {
    event.preventDefault();
    if (mode === 'change' && !isValidPin(currentPin)) return problem.show('current', 'Enter the current 4-digit PIN.');
    if (!isValidPin(newPin)) return problem.show('new', 'The PIN must be exactly 4 digits.');
    if (newPin !== confirmPin) return problem.show('confirm', 'The PINs don’t match.');
    if (enabling) {
      // Before the lock exists, so the page stays open for the person who sets it.
      tabLocks.choose(profileId, wanted);
      openArea(profileId, 'security');
    }
    void run(() => profilePinService.setProfilePin(profileId, newPin, mode === 'change' ? currentPin : null), mode === 'change' ? 'PIN changed.' : 'PIN set.');
  };

  const removePin = (event: FormEvent) => {
    event.preventDefault();
    if (!isValidPin(currentPin)) return problem.show('current', 'Enter the current 4-digit PIN.');
    void run(async () => {
      const result = await profilePinService.removeProfilePin(profileId, currentPin);
      if (result.ok) tabLocks.choose(profileId, 'profile');
      return result;
    }, 'PIN removed.');
  };

  return (
    <>
      <SettingsCard title="PIN" value={<span data-testid="pin-state">{locked ? 'On' : 'Off'}</span>} testId="profile-lock">
        {success && (
          <p className="inline-success settings-card__note" role="status">
            <CheckCircle2 size={16} aria-hidden="true" /> {success}
          </p>
        )}

        {mode === 'idle' && !locked && (
          <SettingsRow icon={<KeyRound size={20} />} label="Set a PIN" hint="4 digits, asked before you see this profile" onClick={() => askForNewPin('profile')} testId="pin-enable" />
        )}
        {mode === 'idle' && locked && (
          <>
            <SettingsRow icon={<KeyRound size={20} />} label="Change PIN" onClick={() => reset('change')} testId="pin-change" />
            <SettingsRow icon={<CircleHelp size={20} />} label="Forgot PIN" onClick={() => reset('forgot')} testId="pin-forgot" />
            <SettingsRow icon={<LockOpen size={20} />} label="Remove PIN" tone="danger" onClick={() => reset('remove')} testId="pin-remove" />
          </>
        )}

        <div ref={formRef}>
          {(enabling || mode === 'change') && (
            <form className="form settings-card__form" onSubmit={submitNewPin} noValidate>
              {mode === 'change' && (
                <div>
                  <PinInput label="Current PIN" value={currentPin} onChange={setCurrentPin} testId="pin-current" invalid={problem.input('current')} />
                  <FieldError problem={problem} at="current" testId="pin-error" />
                </div>
              )}
              <div className="pin-pair">
                <div>
                  <PinInput label="New PIN" value={newPin} onChange={setNewPin} testId="pin-new" invalid={problem.input('new')} />
                  <FieldError problem={problem} at="new" testId="pin-error" />
                </div>
                <div>
                  <PinInput label="Repeat PIN" value={confirmPin} onChange={setConfirmPin} testId="pin-confirm" invalid={problem.input('confirm')} />
                  <FieldError problem={problem} at="confirm" testId="pin-error" />
                </div>
              </div>
              <FieldError problem={problem} at="form" testId="pin-error" />
              <div className="modal__actions">
                <button type="button" className="button button--ghost" onClick={() => reset('idle')} disabled={busy}>
                  Cancel
                </button>
                <SaveButton state={saveState} label={mode === 'change' ? 'Change PIN' : 'Save PIN'} testId="pin-save" />
              </div>
            </form>
          )}

          {mode === 'remove' && (
            <form className="form settings-card__form" onSubmit={removePin} noValidate>
              <div>
                <PinInput label="Current PIN" value={currentPin} onChange={setCurrentPin} testId="pin-remove-current" invalid={problem.input('current')} />
                <FieldError problem={problem} at="current" testId="pin-error" />
              </div>
              <FieldError problem={problem} at="form" testId="pin-error" />
              <div className="modal__actions">
                <button type="button" className="button button--ghost" onClick={() => reset('idle')} disabled={busy}>
                  Cancel
                </button>
                <button type="submit" className="button button--danger" disabled={busy} data-testid="pin-remove-confirm">
                  Remove PIN
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="settings-card__form">
              <ForgotPinPanel
                profileId={profileId}
                profileName={profileName}
                onCancel={() => reset('idle')}
                onReset={() => {
                  tabLocks.choose(profileId, 'profile');
                  reset('idle');
                  setSuccess('PIN removed. You can set a new one now.');
                }}
              />
            </div>
          )}
        </div>
      </SettingsCard>

      <SettingsCard title="What to lock" testId="lock-choice">
        <SwitchRow
          icon={<Lock size={20} />}
          label="Whole profile"
          checked={whole}
          // Off starts with every tab still locked, so nothing opens by accident.
          onChange={(on) => choose(on ? 'profile' : locked ? [...LOCKABLE_TABS] : [])}
          disabled={busy}
          testId="lock-profile"
        />
        {!whole &&
          LOCKABLE_TABS.map((tab) => {
            const { label, icon: Icon } = TABS[tab];
            return (
              <SwitchRow
                key={tab}
                icon={<Icon size={20} />}
                label={label}
                checked={tabs.includes(tab)}
                onChange={(on) => choose(on ? [...tabs, tab] : tabs.filter((other) => other !== tab))}
                disabled={busy}
                testId={`lock-${tab}`}
              />
            );
          })}
        {lastTab && (
          <p className="field__error settings-card__note" role="alert">
            Keep one tab locked, or remove the PIN.
          </p>
        )}
        <p className="settings-card__note">{whole ? 'Turn this off to lock only some tabs. ' : ''}This choice is kept on this device. Other devices lock the whole profile.</p>
      </SettingsCard>
    </>
  );
}
