/*
 * How the bottom bar moves with the page. Everything that decides how it feels is in NAV_FEEL.
 * `size` is 0 for the full bar, 1 for the smallest one, and below 0 while it bounces past full size.
 */
export const NAV_FEEL = {
  /** Scrolling down this far (px) does nothing yet. */
  start: 24,
  /** From there, this much scrolling (px) takes the bar from full size to its smallest. */
  range: 140,
  /** Its smallest scale. */
  smallest: 0.82,
  /** A finger on the bar, and the strongest bounce, make it this much bigger. More would leave the screen. */
  bigger: 0.035,
  /** The strongest bounce also lifts the bar this far (px). */
  lift: 12,
  /** Reaching the end at this speed (px per ms) or slower doesn't bounce. */
  gentle: 0.3,
  /** At this speed or faster it bounces the most. */
  hard: 2.6,
  /** The push of the hardest arrival, in bar sizes per second. Raise it for a stronger bounce. */
  kick: 12,
  /** How the return settles: nearer 1 is calmer, lower swings more. */
  settleGentle: 0.95,
  settleHard: 0.55,
  /** Pages that scroll less than this (px) leave the bar alone. */
  shortPage: 240,
} as const;

/** Faster than any finger (px per ms): the page was moved, not scrolled. */
const TOO_FAST = 12;
/** The speed on arrival is measured over this time (ms). */
const SPEED_MS = 100;

export interface NavScroll {
  top: number;
  at: number;
  /** How far down the page went since the bar was last full size, up to `start + range`. */
  travel: number;
  atEnd: boolean;
  /** The last places and times, for the speed. */
  trail: ReadonlyArray<{ top: number; at: number }>;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The page as found: full bar, nothing to measure yet. */
export function navAt(top: number, end: number, at: number): NavScroll {
  return { top, at, travel: 0, atEnd: top >= end - 1, trail: [{ top, at }] };
}

export const sizeFor = (nav: NavScroll): number => clamp((nav.travel - NAV_FEEL.start) / NAV_FEEL.range, 0, 1);

/** 0 for a gentle arrival at the end, 1 for a hard one. Bent upwards, so a middling one can be seen too. */
export const bounceFor = (speed: number): number => clamp((speed - NAV_FEEL.gentle) / (NAV_FEEL.hard - NAV_FEEL.gentle), 0, 1) ** 0.6;

/**
 * One step of a scroll by hand. The bar follows the page pixel for pixel in both directions.
 * `bounce` is only set on arriving at the end of the page. iOS reports places past both ends while
 * the page springs back, so those count as the end itself.
 */
export function nextNavScroll(previous: NavScroll, rawTop: number, end: number, at: number): { nav: NavScroll; bounce: number | null } {
  const top = clamp(rawTop, 0, Math.max(0, end));
  const moved = top - previous.top;
  const time = Math.max(1, at - previous.at);
  if (end < NAV_FEEL.shortPage || Math.abs(moved) > TOO_FAST * clamp(time, 16, SPEED_MS)) return { nav: navAt(top, end, at), bounce: null };

  const before = previous.trail.filter((point) => at - point.at <= SPEED_MS);
  const trail = [...before, { top, at }];
  const atEnd = top >= end - 1;
  if (atEnd) {
    if (previous.atEnd) return { nav: { top, at, travel: 0, atEnd, trail }, bounce: null };
    // The last step is cut short by the end, so the steps before it count as well.
    const speed = Math.max(speedOver(before), speedOver(trail));
    return { nav: { top, at, travel: 0, atEnd, trail }, bounce: bounceFor(speed) };
  }
  // Never further than the page itself, so the bar is full size again at the top.
  const travel = clamp(previous.travel + moved, 0, Math.min(top, NAV_FEEL.start + NAV_FEEL.range));
  return { nav: { top, at, travel, atEnd, trail }, bounce: null };
}

function speedOver(trail: NavScroll['trail']): number {
  if (trail.length < 2) return 0;
  const first = trail[0];
  const last = trail[trail.length - 1];
  return Math.max(0, (last.top - first.top) / Math.max(1, last.at - first.at));
}

export interface Spring {
  value: number;
  speed: number;
}

/** Moves a spring on by `ms`. `pull` is how quick it is, `damping` 1 doesn't overshoot by itself. */
export function stepSpring(spring: Spring, target: number, pull: number, damping: number, ms: number): Spring {
  let { value, speed } = spring;
  // Small steps, so a slow frame can't throw it off.
  for (let left = ms; left > 0; left -= 4) {
    const dt = Math.min(4, left) / 1000;
    speed += (pull * pull * (target - value) - 2 * damping * pull * speed) * dt;
    value += speed * dt;
  }
  return { value, speed };
}
