import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, Timer, Trophy, Users } from 'lucide-react';
import type { Profile, Route } from '../types/gym';
import { haptic } from '../utils/haptics';
import { HUB_TABS, NAV_TABS, activeHubTab, activeNavTab, isHubRoute, nearestTabForOffset, pillOffsetAt, type HubTabId, type NavTabId } from '../utils/navTabs';
import { ProfileAvatar } from './ProfileAvatar';

interface BottomNavProps {
  route: Route;
  /** The open profile. With none open (the shared Profiles section) the bar shows the section's own tabs. */
  profile: Profile | null;
  onSelect: (tab: NavTabId) => void;
  onSelectHub: (tab: HubTabId) => void;
}

type AnyTab = NavTabId | HubTabId;

const LABEL: Record<AnyTab, string> = {
  profiles: 'Profiles',
  weekly: 'Plan',
  consistency: 'Track',
  library: 'Exercises',
  settings: 'Profile',
  leaderboard: 'Leaderboard',
  'shared-exercises': 'Exercises',
  'shared-timer': 'Timer',
};
const ICON = {
  profiles: Users,
  weekly: CalendarDays,
  consistency: ChartNoAxesColumnIncreasing,
  library: BookOpen,
  leaderboard: Trophy,
  'shared-exercises': BookOpen,
  'shared-timer': Timer,
} as const;

/** Inner padding of the bar (px) — the pill's track starts and ends this far inside the bar. */
const TRACK_INSET = 5;

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
  offset: number;
  lastX: number;
  lastT: number;
  velocity: number;
}

/**
 * Floating Liquid Glass tab bar. Tap a tab, or press anywhere on the bar and slide: the glass pill
 * follows the finger 1:1 (no React render per frame), stretches with the speed of the slide,
 * lights up the tab under it, and when the finger lifts it springs onto the nearest tab and
 * opens it. Keyboard and screen readers use the tabs as normal buttons.
 */
export function BottomNav({ route, profile, onSelect, onSelectHub }: BottomNavProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<DragState | null>(null);
  const frame = useRef(0);
  const suppressClick = useRef(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const hovered = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // After the finger lifts, the pill glides home slowly instead of snapping.
  const [settling, setSettling] = useState(false);
  const settleTimer = useRef(0);
  const hub = isHubRoute(route);
  const tabs: readonly AnyTab[] = hub ? HUB_TABS : NAV_TABS;
  const count = tabs.length;
  const active: AnyTab = isHubRoute(route) ? activeHubTab(route) : activeNavTab(route);
  const activeIndex = tabs.indexOf(active);
  // After a drag lands on a tab, hold the pill there until the route catches up.
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  useEffect(() => setPendingIndex(null), [activeIndex]);

  // Droplet stretch when the pill travels after a tap (a drag already moved it with the finger).
  const [moving, setMoving] = useState<'left' | 'right' | null>(null);
  const lastIndex = useRef(activeIndex);
  const fromDrag = useRef(false);
  useEffect(() => {
    if (lastIndex.current === activeIndex) return undefined;
    const direction = activeIndex > lastIndex.current ? 'right' : 'left';
    lastIndex.current = activeIndex;
    if (fromDrag.current) {
      fromDrag.current = false;
      return undefined;
    }
    setMoving(direction);
    const timer = window.setTimeout(() => setMoving(null), 460);
    return () => window.clearTimeout(timer);
  }, [activeIndex]);

  useEffect(
    () => () => {
      window.cancelAnimationFrame(frame.current);
      window.clearTimeout(settleTimer.current);
    },
    [],
  );

  if (!hub && !profile) return null;

  const shownIndex = hoverIndex ?? pendingIndex ?? activeIndex;

  const select = (tab: AnyTab) => {
    if (tab !== active) haptic('tap');
    else window.scrollTo({ top: 0, behavior: 'smooth' }); // tapping the open tab returns to the top
    if (hub) onSelectHub(tab as HubTabId);
    else onSelect(tab as NavTabId);
  };

  const track = () => {
    const bar = barRef.current;
    if (!bar) return null;
    const rect = bar.getBoundingClientRect();
    return { left: rect.left + TRACK_INSET, width: rect.width - TRACK_INSET * 2 };
  };

  /** Paint the pill at `offset` px with a speed-based stretch — straight to the DOM, once per frame. */
  const paint = () => {
    frame.current = 0;
    const state = drag.current;
    const pill = pillRef.current;
    if (!state || !pill) return;
    const stretch = Math.min(0.28, Math.abs(state.velocity) * 0.18);
    pill.style.transform = `translate3d(${state.offset}px, 0, 0)`;
    pill.style.scale = `${1.06 + stretch} ${1.1 - stretch * 0.45}`;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
      offset: 0,
      lastX: event.clientX,
      lastT: event.timeStamp,
      velocity: 0,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    if (!state.dragging) {
      if (Math.abs(dx) < 6) return;
      if (Math.abs(dx) < Math.abs(event.clientY - state.startY)) {
        drag.current = null; // a vertical gesture belongs to the page
        return;
      }
      state.dragging = true;
      try {
        barRef.current?.setPointerCapture?.(event.pointerId);
      } catch {
        // The pointer may already be gone (fast flick); moves still arrive while over the bar.
      }
      setDragging(true);
    }
    const bounds = track();
    if (!bounds) return;
    const dt = Math.max(1, event.timeStamp - state.lastT);
    state.velocity = state.velocity * 0.6 + ((event.clientX - state.lastX) / dt) * 0.4; // px per ms, smoothed
    state.lastX = event.clientX;
    state.lastT = event.timeStamp;
    state.offset = pillOffsetAt(event.clientX, bounds.left, bounds.width, count);
    const index = nearestTabForOffset(state.offset, bounds.width, count);
    if (hovered.current !== index) {
      hovered.current = index;
      haptic('tap');
      setHoverIndex(index);
    }
    if (!frame.current) frame.current = window.requestAnimationFrame(paint);
  };

  const finish = (commit: boolean) => {
    const state = drag.current;
    drag.current = null;
    window.cancelAnimationFrame(frame.current);
    frame.current = 0;
    // Switch to the slow glide BEFORE releasing the pill, so the browser animates from the
    // finger's spot (while dragging there is no transform transition, so it would jump).
    if (state?.dragging && barRef.current) {
      barRef.current.classList.remove('is-dragging');
      barRef.current.classList.add('is-settling');
    }
    const pill = pillRef.current;
    // Hand the pill back to CSS: it springs from where the finger left it to its tab.
    if (pill) {
      pill.style.transform = '';
      pill.style.scale = '';
    }
    if (state?.dragging) {
      window.clearTimeout(settleTimer.current);
      setSettling(true);
      settleTimer.current = window.setTimeout(() => setSettling(false), 1000);
    }
    setDragging(false);
    setHoverIndex(null);
    hovered.current = null;
    if (!state?.dragging) return;
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
    if (!commit) return;
    const bounds = track();
    const target = bounds ? nearestTabForOffset(state.offset, bounds.width, count) : activeIndex;
    if (target !== activeIndex) {
      fromDrag.current = true;
      setPendingIndex(target);
      select(tabs[target]);
    }
  };

  return (
    <nav className={`bottom-nav${hub ? ' bottom-nav--hub' : ''}`} aria-label="Primary" data-testid="bottom-nav">
      <div
        className={`bottom-nav__inner${dragging ? ' is-dragging' : ''}${settling ? ' is-settling' : ''}${moving ? ` is-moving is-moving--${moving}` : ''}`}
        ref={barRef}
        style={{ ['--active-index' as string]: shownIndex, ['--tab-count' as string]: count }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => finish(true)}
        onPointerCancel={() => finish(false)}
        onClickCapture={(event) => {
          if (suppressClick.current) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        data-active-index={activeIndex}
      >
        <span className="bottom-nav__pill" ref={pillRef} aria-hidden="true" data-testid="nav-pill" />
        {tabs.map((tab, index) => {
          const isActive = index === activeIndex;
          const isHighlighted = index === shownIndex;
          if (tab === 'settings' && profile) {
            return (
              <button
                key={tab}
                type="button"
                className={`bottom-nav__item bottom-nav__item--profile${isHighlighted ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-label={`Profile: ${profile.name}`}
                onClick={() => select(tab)}
                data-testid="nav-settings"
              >
                <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={24} />
                <span className="bottom-nav__label">{LABEL.settings}</span>
              </button>
            );
          }
          const Icon = ICON[tab as keyof typeof ICON];
          return (
            <button
              key={tab}
              type="button"
              className={`bottom-nav__item${isHighlighted ? ' is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => select(tab)}
              data-testid={`nav-${tab}`}
            >
              <Icon size={22} aria-hidden="true" />
              <span className="bottom-nav__label">{LABEL[tab]}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
