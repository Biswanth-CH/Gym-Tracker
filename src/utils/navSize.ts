/** Where the page was at the last look, where the scrolling last turned round, and the size of the bottom bar. */
export interface NavScroll {
  top: number;
  turn: number;
  compact: boolean;
}

const SHRINK_AFTER = 24;
const GROW_AFTER = 12;
const EDGE = 24;
const JUMP = 600;

/**
 * The bottom bar shrinks after 24 px down and grows back after 12 px up. It is always full size near
 * the top and the end of a page, after a jump, and when it should keep `still` (reduced motion).
 */
export function nextNavSize(previous: NavScroll, top: number, end: number, still = false): NavScroll {
  if (still || top <= EDGE || top >= end - EDGE || Math.abs(top - previous.top) > JUMP) return { top, turn: top, compact: false };
  const down = top > previous.top;
  const turned = down ? previous.top < previous.turn : previous.top > previous.turn;
  const turn = turned ? previous.top : previous.turn;
  const compact = down && top - turn > SHRINK_AFTER ? true : !down && turn - top > GROW_AFTER ? false : previous.compact;
  return { top, turn, compact };
}
