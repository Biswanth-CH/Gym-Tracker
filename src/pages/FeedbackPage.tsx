import { useId, useState, type KeyboardEvent } from 'react';
import { CardArt, PageArt } from '../components/art/CardArt';
import { Heart, Star } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { EmptyState } from '../components/EmptyState';
import { FieldError } from '../components/ui/FieldError';
import { SaveButton } from '../components/ui/SaveButton';
import { useProblem } from '../hooks/useProblem';
import { useSave } from '../hooks/useSave';
import { errorMessage } from '../services/cloud/cloudErrors';
import { FEEDBACK_MAX_LENGTH, sendFeedback, type Feedback } from '../services/cloud/feedbackService';
import { generateId } from '../utils/profileUtils';

const STARS = [1, 2, 3, 4, 5];

/** Kept while the app is open, so leaving the page and trying again sends the same feedback, not a second one. */
let draft: Feedback | null = null;

export function FeedbackPage({ onBack }: { onBack: () => void }) {
  const messageId = useId();
  const [feedback, setFeedback] = useState<Feedback>(() => draft ?? { id: generateId(), rating: 0, message: '' });
  const [sent, setSent] = useState(false);
  const { state, busy, run } = useSave();
  const problem = useProblem<'rating' | 'form'>();

  const change = (changes: Partial<Feedback>) => {
    draft = { ...feedback, ...changes };
    setFeedback(draft);
    problem.clear();
  };

  const onStarKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const rating = Math.min(5, Math.max(1, feedback.rating + step));
    change({ rating });
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[rating - 1]?.focus();
  };

  const send = async () => {
    if (busy) return;
    if (feedback.rating === 0) return problem.show('rating', 'Tap a star first.');
    problem.clear();
    try {
      await run(
        async () => {
          await sendFeedback(feedback);
          draft = null;
        },
        () => setSent(true),
      );
    } catch (error) {
      problem.show('form', errorMessage(error, 'Could not send it. Try again.'));
    }
  };

  return (
    <div className="page feedback-page" data-testid="feedback-page">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label="Profile" onClick={onBack} />
      </nav>
      <header className="dashboard-header">
        <PageArt kind="stamp" />
        <h1 className="page-title">Feedback</h1>
      </header>
      {sent ? (
        <div role="status">
          <EmptyState
            icon={<Heart size={28} />}
            title="Thanks for your feedback"
            action={
              <button type="button" className="button button--primary" onClick={onBack}>
                Done
              </button>
            }
            testId="feedback-thanks"
          />
        </div>
      ) : (
        <form
          className="detail-card form feedback-form thing thing--envelope"
          noValidate
          data-unsaved={feedback.rating > 0 || feedback.message !== '' || undefined}
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <CardArt kind="envelope" />
          <div className="feedback-stars" role="radiogroup" aria-label="Your rating" aria-required="true" onKeyDown={onStarKey} {...problem.input('rating')}>
            {STARS.map((star) => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={feedback.rating === star}
                aria-label={star === 1 ? '1 star' : `${star} stars`}
                tabIndex={star === (feedback.rating || 1) ? 0 : -1}
                className={`feedback-star${star <= feedback.rating ? ' is-on' : ''}`}
                onClick={() => change({ rating: star })}
                data-testid={`feedback-star-${star}`}
              >
                <Star size={32} aria-hidden="true" />
              </button>
            ))}
          </div>
          <FieldError problem={problem} at="rating" testId="feedback-error" />
          <div className="field">
            <label htmlFor={messageId} className="field__label">
              What should be better? <span className="field__optional">optional</span>
            </label>
            <textarea
              id={messageId}
              className="field__input field__textarea"
              rows={5}
              maxLength={FEEDBACK_MAX_LENGTH}
              value={feedback.message}
              onChange={(event) => change({ message: event.target.value })}
              data-testid="feedback-message"
            />
          </div>
          <p className="feedback-form__note">Your email is sent with it.</p>
          <FieldError problem={problem} at="form" testId="feedback-error" />
          <SaveButton state={state} label="Send" testId="feedback-send" />
        </form>
      )}
    </div>
  );
}
