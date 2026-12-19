/**
 * Loading state: an empty, quiet screen on the page background (no placeholder blocks that don't
 * match the real page). Screen readers still hear "Loading" once.
 */

export type SkeletonVariant = 'profiles' | 'page' | 'list';

export function SkeletonScreen({ variant = 'page', label = 'Loading…' }: { variant?: SkeletonVariant; label?: string }) {
  return (
    <div className="page skeleton-page" role="status" aria-live="polite" aria-busy="true" data-testid={`skeleton-${variant}`}>
      <span className="visually-hidden">{label}</span>
    </div>
  );
}
