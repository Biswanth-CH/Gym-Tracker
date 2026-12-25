import type { ReactNode } from 'react';

interface EmptyStateProps {
  /** Left out on a card that is drawn as a thing. */
  icon?: ReactNode;
  title: string;
  message?: string;
  /** A button, where one helps. */
  action?: ReactNode;
  /** `line`: one row inside a card. `section`: centred, for a whole part of a page. */
  size?: 'line' | 'section';
  testId?: string;
}

/** Nothing here yet: a tinted icon, a few words, and a button where one helps. */
export function EmptyState({ icon, title, message, action, size = 'section', testId }: EmptyStateProps) {
  if (size === 'line') {
    return (
      <div className="empty-line" data-testid={testId}>
        {icon && (
          <span className="empty-line__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className="empty-line__title">{title}</span>
        {action}
      </div>
    );
  }
  return (
    <div className="empty-state" data-testid={testId}>
      <div className="empty-state__icon" aria-hidden="true">
        {icon}
      </div>
      <h3 className="empty-state__title">{title}</h3>
      {message && <p className="empty-state__message">{message}</p>}
      {action}
    </div>
  );
}
