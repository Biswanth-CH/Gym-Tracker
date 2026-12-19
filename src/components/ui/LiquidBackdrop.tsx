/**
 * The light behind the glass: three soft, slowly drifting colour fields in the open profile's
 * theme colour. Fixed, behind everything, transform-only animation (GPU composited, no layout
 * or paint per frame), paused when motion is off / reduced or transparency is reduced.
 */
export function LiquidBackdrop() {
  return (
    <div className="liquid-backdrop" aria-hidden="true">
      <span className="liquid-backdrop__blob liquid-backdrop__blob--a" />
      <span className="liquid-backdrop__blob liquid-backdrop__blob--b" />
      <span className="liquid-backdrop__blob liquid-backdrop__blob--c" />
    </div>
  );
}
