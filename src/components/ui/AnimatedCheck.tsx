/** A check mark that draws itself (stroke animation) each time it appears. Decorative. */
export function AnimatedCheck({ size = 16 }: { size?: number }) {
  return (
    <svg className="animated-check" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" data-testid="animated-check">
      <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
    </svg>
  );
}
