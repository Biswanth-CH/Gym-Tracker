import { Loader2 } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { DeleteAccountForm } from '../components/DeleteAccountForm';

/** Shown once the data is gone, until the login is gone too. If that fails, it can be finished here. */
export function DeletingAccountPage({ problem }: { problem: string | null }) {
  const { signOut } = useAuth();
  return (
    <div className="page auth-page" data-testid="deleting-account-page">
      <section className="detail-card auth-card" aria-labelledby="deleting-heading">
        <h1 id="deleting-heading" className="auth-card__title">
          {problem ? 'Not finished yet' : 'Deleting your account'}
        </h1>
        {problem ? (
          <>
            <p className="detail-card__text">Your profiles and workouts are deleted, but your login is still there.</p>
            <p className="inline-alert" role="alert">
              {problem}
            </p>
            <DeleteAccountForm cancelLabel="Log out" onCancel={() => void signOut().catch(() => undefined)} />
          </>
        ) : (
          <p className="detail-card__text" role="status">
            <Loader2 size={16} className="spin" aria-hidden="true" /> Keep the app open for a moment.
          </p>
        )}
      </section>
    </div>
  );
}
