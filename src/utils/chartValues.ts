import { heightOnLine, type Point } from './smoothLine';

/** Where the number of a point stands. */
export interface ValueLabel {
  index: number;
  row: 'above' | 'below';
  /** The middle of the number over its point, or its end at the point. */
  side: 'middle' | 'left' | 'right';
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface ChartSize {
  width: number;
  height: number;
}

/** Sizes in px: one character, the height of a number, its distance from the point and from other numbers. */
const CHARACTER = 7;
const LINE = 16;
const AWAY = 10;
const GAP = 3;
/** How far a number may stand outside the chart. */
const OUTSIDE = { top: 20, side: 12 };

const touch = (a: Box, b: Box) => a.left < b.right + GAP && b.left < a.right + GAP && a.top < b.bottom && b.top < a.bottom;

function boxOf({ x, y }: Point, text: string, { row, side }: Pick<ValueLabel, 'row' | 'side'>): Box {
  const width = text.length * CHARACTER;
  const left = x - (side === 'left' ? width : side === 'right' ? 0 : width / 2);
  const top = row === 'above' ? y - AWAY - LINE : y + AWAY;
  return { left, right: left + width, top, bottom: top + LINE };
}

/** The places to try, the free side of the line first. */
function placesFor(points: readonly Point[], i: number): Pick<ValueLabel, 'row' | 'side'>[] {
  const { y } = points[i];
  const before = points[i - 1]?.y ?? y;
  const after = points[i + 1]?.y ?? y;
  // A smaller y is higher up.
  const rising = before >= y && y >= after && before !== after;
  const falling = before <= y && y <= after && before !== after;
  const isDip = before + after < 2 * y;
  if (rising) return [{ row: 'above', side: 'left' }, { row: 'below', side: 'right' }, { row: 'above', side: 'middle' }, { row: 'below', side: 'middle' }];
  if (falling) return [{ row: 'above', side: 'right' }, { row: 'below', side: 'left' }, { row: 'above', side: 'middle' }, { row: 'below', side: 'middle' }];
  return isDip ? [{ row: 'below', side: 'middle' }, { row: 'above', side: 'middle' }] : [{ row: 'above', side: 'middle' }, { row: 'below', side: 'middle' }];
}

/** Finds a free place for a number: on the chart, and touching neither the line nor another number. */
function placeFinder(coords: readonly Point[], texts: readonly string[], size: ChartSize) {
  const points = coords.map(({ x, y }) => ({ x: (x / 100) * size.width, y: (y / 100) * size.height }));
  // The height of the line at every px, so each try is cheap.
  const from = Math.round(points[0].x);
  const line = Array.from({ length: Math.round(points[points.length - 1].x) - from + 1 }, (_, i) => heightOnLine(points, from + i));
  const onLine = (box: Box) => {
    for (let x = Math.max(from, Math.floor(box.left)); x <= Math.min(from + line.length - 1, Math.ceil(box.right)); x += 1) {
      const y = line[x - from];
      if (y > box.top + 1 && y < box.bottom - 1) return true;
    }
    return false;
  };
  const inside = (box: Box) => box.left >= -OUTSIDE.side && box.right <= size.width + OUTSIDE.side && box.top >= -OUTSIDE.top && box.bottom <= size.height;
  return (index: number, taken: readonly Box[]) =>
    placesFor(points, index)
      .map((place) => ({ label: { index, ...place }, box: boxOf(points[index], texts[index], place) }))
      .find(({ box }) => inside(box) && !onLine(box) && !taken.some((other) => touch(box, other)));
}

/**
 * The numbers of a line chart: one at every point when all of them fit, otherwise none, because the scale
 * at the side says enough. `coords` are in % of the chart, `size` is in px.
 */
export function placeValues(coords: readonly Point[], texts: readonly string[], size: ChartSize): ValueLabel[] {
  if (coords.length === 0) return [];
  const find = placeFinder(coords, texts, size);
  const taken: Box[] = [];
  const placed: ValueLabel[] = [];
  for (let index = 0; index < coords.length; index += 1) {
    const found = find(index, taken);
    if (!found) return [];
    taken.push(found.box);
    placed.push(found.label);
  }
  return placed;
}

/** The number of one picked point, on a chart that shows no others. */
export function placeOne(coords: readonly Point[], texts: readonly string[], size: ChartSize, index: number): ValueLabel {
  return placeFinder(coords, texts, size)(index, [])?.label ?? { index, row: 'above', side: 'middle' };
}
