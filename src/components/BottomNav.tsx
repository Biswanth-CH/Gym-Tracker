import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, Users } from 'lucide-react';
import type { Profile, Route } from '../types/gym';
import { haptic } from '../utils/haptics';
import { NAV_TABS, activeNavTab, swipeTarget, tabIndexAt, type NavTabId } from '../utils/navTabs';
import { ProfileAvatar } from './ProfileAvatar';

interface BottomNavProps {
  route: Route;
  /** The open profile; the bar is hidden when none is selected (Profiles page). */
  profile: Profile | null;
  onSelect: (tab: NavTabId) => void;
}

const LABEL: Record<Exclude<NavTabId, 'settings'>, string> = { profiles: 'Profiles', weekly: 'Weekly Plan', consistency: 'Consistency', library: 'Library' };
const ICON = { profiles: Users, weekly: CalendarDays, consistency: ChartNoAxesColumnIncreasing, library: BookOpen } as const;

/**
 * Floating pill navigation (Phase 10). A highlight pill glides to the active tab; the pill can
 * be dragged (or the bar swiped) to another tab — tapping, keyboard and screen readers work as
 * normal buttons. The last tab is Profile Settings, shown as the profile's picture and name.
 */
export function BottomNav({ route, profile, onSelect }: BottomNavProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startY: number; pointerId: number; moved: boolean; onPill: boolean } | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  if (!profile) return null;

  const active = activeNavTab(route);
  const activeIndex = NAV_TABS.indexOf(active);
  const shownIndex = dragIndex ?? activeIndex;

  const select = (tab: NavTabId) => {
    if (tab !== active) haptic('tap');
    onSelect(tab);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const bar = barRef.current;
    if (!bar || event.pointerType === 'mouse' && event.button !== 0) return;
    const rect = bar.getBoundingClientRect();
    drag.current = {
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      moved: false,
      onPill: tabIndexAt(event.clientX, rect.left, rect.width) === activeIndex,
    };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    const bar = barRef.current;
    if (!state || !bar || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    if (!state.moved && Math.abs(dx) < 10) return;
    if (!state.moved && Math.abs(dx) < Math.abs(event.clientY - state.startY)) {
      drag.current = null; // vertical gesture: leave it to the page
      return;
    }
    state.moved = true;
    if (state.onPill) {
      const rect = bar.getBoundingClientRect();
      setDragIndex(tabIndexAt(event.clientX, rect.left, rect.width));
    }
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    drag.current = null;
    if (!state || !state.moved) {
      setDragIndex(null);
      return;
    }
    // Dragged the pill: go where it was dropped. Swiped elsewhere: one tab left / right.
    const target = state.onPill && dragIndex !== null ? dragIndex : swipeTarget(activeIndex, event.clientX - state.startX, event.clientY - state.startY);
    setDragIndex(null);
    if (target !== activeIndex) select(NAV_TABS[target]);
  };

  return (
    <nav className="bottom-nav" aria-label="Primary" data-testid="bottom-nav">
      <div
        className={`bottom-nav__inner${dragIndex !== null ? ' is-dragging' : ''}`}
        ref={barRef}
        style={{ ['--active-index' as string]: shownIndex, ['--tab-count' as string]: NAV_TABS.length }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={() => {
          drag.current = null;
          setDragIndex(null);
        }}
        data-active-index={activeIndex}
      >
        <span className="bottom-nav__pill" aria-hidden="true" data-testid="nav-pill" />
        {NAV_TABS.map((tab, index) => {
          const isActive = index === activeIndex;
          const isHighlighted = index === shownIndex;
          if (tab === 'settings') {
            return (
              <button
                key={tab}
                type="button"
                className={`bottom-nav__item bottom-nav__item--profile${isHighlighted ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-label={`Profile settings: ${profile.name}`}
                onClick={() => select(tab)}
                data-testid="nav-settings"
              >
                <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={24} />
                <span className="bottom-nav__label">{profile.name}</span>
              </button>
            );
          }
          const Icon = ICON[tab];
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
