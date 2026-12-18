/**
 * Skeleton loading screens (Phase 10): grey blocks in the shape of the page that is loading,
 * with a soft shimmer (no shimmer when animations are off). Announced once as "Loading".
 */

export type SkeletonVariant = 'profiles' | 'page' | 'list';

export function SkeletonScreen({ variant = 'page', label = 'Loading…' }: { variant?: SkeletonVariant; label?: string }) {
  return (
    <div className="page skeleton-page" role="status" aria-live="polite" aria-busy="true" data-testid={`skeleton-${variant}`}>
      <span className="visually-hidden">{label}</span>
      <div aria-hidden="true">
        {variant === 'profiles' ? (
          <>
            <div className="skeleton skeleton--row" />
            <div className="skeleton skeleton--title" />
            <div className="skeleton-grid">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="skeleton skeleton--tile" />
              ))}
            </div>
          </>
        ) : variant === 'list' ? (
          <>
            <div className="skeleton skeleton--title" />
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="skeleton skeleton--line-card" />
            ))}
          </>
        ) : (
          <>
            <div className="skeleton skeleton--back" />
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--card" />
            <div className="skeleton-grid skeleton-grid--two">
              <div className="skeleton skeleton--tile-short" />
              <div className="skeleton skeleton--tile-short" />
            </div>
            <div className="skeleton skeleton--card" />
          </>
        )}
      </div>
    </div>
  );
}
