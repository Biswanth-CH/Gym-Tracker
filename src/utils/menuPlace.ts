const OPTION_HEIGHT = 44;
/** Padding and edge of the menu, and the space to its button and to the edge of the screen (px). */
const FRAME = 10;
const GAP = 4;
const EDGE = 8;

export interface MenuPlace {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
  transformOrigin: string;
}

/** Under its button, or above it when there is more room. It always fits on the screen and scrolls when it must. */
export function menuPlace(button: { left: number; top: number; bottom: number; width: number }, options: number, screenHeight: number): MenuPlace {
  const wanted = options * OPTION_HEIGHT + FRAME;
  const below = screenHeight - button.bottom - GAP - EDGE;
  const above = button.top - GAP - EDGE;
  const side = { left: button.left, width: button.width };
  if (wanted <= below || below >= above) return { ...side, top: button.bottom + GAP, maxHeight: Math.min(wanted, below), transformOrigin: '50% 0' };
  return { ...side, bottom: screenHeight - button.top + GAP, maxHeight: Math.min(wanted, above), transformOrigin: '50% 100%' };
}
