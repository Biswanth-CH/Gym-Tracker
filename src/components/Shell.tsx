import { useEffect, useState, type ReactNode } from 'react';
import { parseHash } from '../hooks/useHashRoute';
import { SkeletonScreen } from './ui/Skeleton';

/** Moves keyboard focus to the main content (a button, not a link: links would change the #/route). */
const SkipToContent = () => (
  <button type="button" className="skip-link" onClick={() => document.getElementById('main-content')?.focus()} data-testid="skip-link">
    Skip to main content
  </button>
);

/** `nav`: the bottom bar and what floats with it. Outside <main>, so nothing that moves the page can move the bar. */
export const Shell = ({ children, nav }: { children: ReactNode; nav?: ReactNode }) => (
  <>
    <SkipToContent />
    <main id="main-content" tabIndex={-1} className={nav ? 'app app--with-nav' : 'app'}>
      {children}
    </main>
    {nav}
  </>
);

/** How long the start may stay a plain screen before it says what it is waiting for (ms). */
const PATIENCE_MS = 6000;

/** Start-up loading: a black screen (no theme tint) with grey shapes until the data is in. */
export function Loading({ label }: { label: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.booting = 'true';
    const timer = window.setTimeout(() => setSlow(true), PATIENCE_MS);
    return () => {
      window.clearTimeout(timer);
      delete root.dataset.booting;
    };
  }, []);
  return (
    <Shell>
      <SkeletonScreen page={parseHash(window.location.hash).name} label={label} />
      {slow && <p className="slow-start">Still connecting…</p>}
    </Shell>
  );
}
