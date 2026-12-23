import { Component, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { EmptyState } from './EmptyState';

/** Shown when a page can't be opened, mostly because its file couldn't be downloaded. */
export class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page page--center">
        <EmptyState
          icon={<RefreshCw size={28} aria-hidden="true" />}
          title="This page didn’t open"
          message="Check your connection and try again."
          action={
            <button type="button" className="button button--primary" onClick={() => this.setState({ failed: false })}>
              Try again
            </button>
          }
        />
      </div>
    );
  }
}
