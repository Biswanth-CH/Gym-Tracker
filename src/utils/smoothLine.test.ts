import { describe, expect, it } from 'vitest';
import { heightOnLine, smoothLine, type Point } from './smoothLine';

/** Repeatable random numbers from 0 to 1. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

const numbers = (path: string) => [...path.matchAll(/-?[\d.]+(?:e-?\d+)?/g)].map((match) => Number(match[0]));

describe('smoothLine', () => {
  it('draws nothing without points and a dot for one', () => {
    expect(smoothLine([])).toBe('');
    expect(smoothLine([{ x: 5, y: 7 }])).toBe('M5,7');
  });

  it('keeps zeros flat', () => {
    const path = smoothLine([0, 1, 2, 3].map((x) => ({ x, y: 0 })));
    expect(numbers(path).filter((_, i) => i % 2 === 1).every((y) => y === 0)).toBe(true);
  });

  it('meets every value and stays between two neighbours, also with big jumps', () => {
    const random = randomFrom(7);
    for (let run = 0; run < 2000; run += 1) {
      let x = 0;
      const points: Point[] = Array.from({ length: 2 + Math.floor(random() * 9) }, () => {
        x += 0.2 + random() * 30;
        return { x, y: random() < 0.3 ? 0 : Math.round(random() * (random() < 0.2 ? 1000 : 10)) };
      });
      const path = numbers(smoothLine(points));
      points.slice(1).forEach((to, i) => {
        const from = points[i];
        expect(path.slice(6 + i * 6, 8 + i * 6)).toEqual([to.x, to.y]);
        expect(heightOnLine(points, to.x)).toBeCloseTo(to.y, 6);
        const [low, high] = [Math.min(from.y, to.y), Math.max(from.y, to.y)];
        for (let step = 1; step < 12; step += 1) {
          const y = heightOnLine(points, from.x + ((to.x - from.x) * step) / 12);
          expect(y).toBeGreaterThanOrEqual(low - 1e-6);
          expect(y).toBeLessThanOrEqual(high + 1e-6);
        }
      });
    }
  });

  it('keeps the height of the nearest point outside the line', () => {
    const points = [{ x: 0, y: 10 }, { x: 10, y: 20 }];
    expect([heightOnLine(points, -5), heightOnLine(points, 5), heightOnLine(points, 50)]).toEqual([10, 15, 20]);
  });
});
