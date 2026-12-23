import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { cloudStore } from '../../store/cloudStore';
import { haptic } from '../../utils/haptics';
import { currentMotionLevel } from '../../utils/motion';
import { scroller } from '../../utils/scroller';
import { PULL_TRIGGER, pullDistance, pullProgress } from '../../utils/pullToRefresh';

/** Shortest time the spinner shows, so a fast refresh still reads as one. */
const MIN_SPIN_MS = 650;

/** True when the touch starts inside something that is itself scrolled down (a list, a sheet). */
function insideScrolledArea(target: EventTarget | null): boolean {
  for (let node = target instanceof Element ? target : null; node && node !== document.body; node = node.parentElement) {
    if (node.scrollTop > 0) return true;
  }
  return false;
}

/**
 * Pull down from the top of any page to re-read your data from the cloud. A glass pill with an
 * arrow follows the finger (with resistance); past the line it ticks, and on release it spins until
 * the refresh finishes. Ignored while a pop-up is open or when the page isn't at the top.
 */
export function PullToRefresh() {
  const [distance, setDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);

  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    let pulling = false;
    let armed = false;
    let current = 0;

    const reset = () => {
      start = null;
      pulling = false;
      armed = false;
    };

    const onStart = (event: TouchEvent) => {
      if (refreshingRef.current || event.touches.length !== 1) return;
      if (scroller().scrollTop > 0 || document.querySelector('.modal-backdrop')) return;
      if (document.documentElement.dataset.intro === 'playing') return;
      const target = event.target as Element | null;
      if (target?.closest('.bottom-nav, input, textarea, select, [data-no-pull]') || insideScrolledArea(target)) return;
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    };

    const onMove = (event: TouchEvent) => {
      if (!start) return;
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (!pulling) {
        // Wait for a clear downward pull; sideways or upward movement is someone else's gesture.
        if (Math.abs(dx) > 12 && Math.abs(dx) > dy) return reset();
        if (dy < -4 || scroller().scrollTop > 0) return reset();
        if (dy < 10) return;
        pulling = true;
      }
      current = pullDistance(dy - 10);
      setDistance(current);
      const nowArmed = current >= PULL_TRIGGER;
      if (nowArmed !== armed) {
        armed = nowArmed;
        if (armed) haptic('tap');
      }
    };

    const onEnd = () => {
      if (!start) return;
      const shouldRefresh = pulling && armed;
      reset();
      if (!shouldRefresh) {
        setDistance(0);
        return;
      }
      refreshingRef.current = true;
      setRefreshing(true);
      setDistance(PULL_TRIGGER * 0.8);
      const started = Date.now();
      void cloudStore
        .refreshAll()
        .catch(() => undefined)
        .finally(() => {
          window.setTimeout(() => {
            refreshingRef.current = false;
            setRefreshing(false);
            setDistance(0);
            haptic('success');
          }, Math.max(0, MIN_SPIN_MS - (Date.now() - started)));
        });
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  const progress = pullProgress(distance);
  const visible = distance > 0 || refreshing;
  const still = currentMotionLevel() !== 'full';
  return (
    <div
      className={`pull-refresh${visible ? ' is-visible' : ''}${refreshing ? ' is-refreshing' : ''}${progress >= 1 ? ' is-armed' : ''}`}
      style={{ transform: `translate(-50%, ${distance - 56}px)`, opacity: visible ? Math.max(0.35, progress) : 0 }}
      aria-hidden={!refreshing}
      role="status"
      data-testid="pull-refresh"
    >
      <RotateCw size={20} aria-hidden="true" style={refreshing || still ? undefined : { transform: `rotate(${progress * 270}deg)` }} />
      <span className="visually-hidden">{refreshing ? 'Refreshing your data' : ''}</span>
    </div>
  );
}
