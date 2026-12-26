import { useId, useState, type FormEvent } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useProblem } from '../hooks/useProblem';
import { PasswordField } from '../pages/AuthPage';
import { errorMessage } from '../services/cloud/cloudErrors';
import { FieldError } from './ui/FieldError';
import { Modal } from './Modal';

/** The password, then the button that deletes the account. */
export function DeleteAccountForm({ cancelLabel, onCancel, onBusy }: { cancelLabel: string; onCancel: () => void; onBusy?: (busy: boolean) => void }) {
  const { user, deleteAccount } = useAuth();
  const passwordId = useId();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const problem = useProblem<'password'>();

  const show = (next: boolean) => {
    setBusy(next);
    onBusy?.(next);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!password) return problem.show('password', 'Enter your password.');
    show(true);
    problem.clear();
    try {
      await deleteAccount(password);
    } catch (error) {
      problem.show('password', errorMessage(error, 'Could not delete the account. Try again.'));
      show(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate data-testid="delete-account-form">
      {/* Tells a password manager whose password this is. */}
      <input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
      <PasswordField id={passwordId} label="Your password" value={password} onChange={setPassword} autoComplete="current-password" testId="delete-account-password" invalid={problem.input('password')} />
      <FieldError problem={problem} at="password" testId="delete-account-error" />
      <div className="modal__actions">
        <button type="button" className="button button--ghost" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        <button type="submit" className="button button--danger" disabled={busy} data-testid="delete-account-submit">
          {busy && <Loader2 size={16} className="spin" aria-hidden="true" />}
          {busy ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </form>
  );
}

/** Says what goes and what stays, and asks for the password. */
export function DeleteAccountDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Delete your account?"
      description={`This deletes the login ${user?.email ?? ''} and all its profiles, with every workout, weight and photo. You can’t undo it.`}
      icon={<Trash2 size={24} aria-hidden="true" />}
      placement="top"
    >
      <p className="modal__description">Videos you added stay for everyone, without your name.</p>
      <DeleteAccountForm cancelLabel="Cancel" onCancel={onClose} onBusy={setBusy} />
    </Modal>
  );
}
