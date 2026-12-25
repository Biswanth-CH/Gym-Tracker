import { describe, expect, it } from 'vitest';
import { placeOne, placeValues, type ValueLabel } from './chartValues';

const SIZE = { width: 222, height: 176 };
const line = (ys: number[]) => ys.map((y, i) => ({ x: 5 + (i / Math.max(1, ys.length - 1)) * 90, y }));
const indexes = (labels: readonly ValueLabel[]) => labels.map((label) => label.index).sort((a, b) => a - b);

describe('placeValues', () => {
  it('shows every number when there is room', () => {
    expect(indexes(placeValues(line([50, 30, 60, 20, 40]), ['72', '74', '71', '75', '73'], SIZE))).toEqual([0, 1, 2, 3, 4]);
  });

  it('shows all numbers of a calm month', () => {
    const coords = line([80, 65, 50, 38, 34, 36, 45, 58, 78]);
    expect(placeValues(coords, coords.map(() => '75.5'), SIZE)).toHaveLength(9);
  });

  it('puts the number of a dip below it', () => {
    expect(placeValues(line([20, 80, 20]), ['1', '2', '3'], SIZE).find((label) => label.index === 1)).toMatchObject({ row: 'below', side: 'middle' });
  });

  it('shows none when not all of them fit, and more with more space', () => {
    const coords = line(Array.from({ length: 14 }, (_, i) => 50 - i));
    const texts = coords.map(() => '172.5');
    expect(placeValues(coords, texts, SIZE)).toEqual([]);
    expect(placeValues(coords, texts, { width: 900, height: 176 })).toHaveLength(14);
  });

  it('copes with nothing and with one point', () => {
    expect(placeValues([], [], SIZE)).toEqual([]);
    expect(placeValues([{ x: 50, y: 50 }], ['80'], SIZE)).toEqual([{ index: 0, row: 'above', side: 'middle' }]);
  });
});

describe('placeOne', () => {
  it('always has a place for the picked number', () => {
    const coords = line(Array.from({ length: 90 }, (_, i) => 50 + 30 * Math.sin(i / 2)));
    const texts = coords.map(() => '74.5');
    for (let picked = 0; picked < 90; picked += 1) expect(placeOne(coords, texts, SIZE, picked).index).toBe(picked);
  });
});
