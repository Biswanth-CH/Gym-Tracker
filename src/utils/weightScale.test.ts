import { describe, expect, it } from 'vitest';
import { buildWeightScale } from './weightScale';

describe('buildWeightScale', () => {
  it('uses the smallest round step that fits', () => {
    expect(buildWeightScale(74.6, 76.2)).toEqual([74.5, 75, 75.5, 76, 76.5]);
    expect(buildWeightScale(72.3, 77.1)).toEqual([72, 73, 74, 75, 76, 77, 78]);
    expect(buildWeightScale(70.2, 79.7)).toEqual([70, 72, 74, 76, 78, 80]);
    expect(buildWeightScale(151, 176)).toEqual([150, 155, 160, 165, 170, 175, 180]);
  });

  it('has a line above and below a single weight or equal weights', () => {
    expect(buildWeightScale(75, 75)).toEqual([74.5, 75, 75.5]);
    expect(buildWeightScale(75.2, 75.2)).toEqual([75, 75.5]);
  });

  it('always holds every weight, evenly, in 2 to 7 lines', () => {
    for (let min = 30; min < 200; min += 7.3) {
      for (const range of [0, 0.1, 1, 3, 8, 15, 40, 120, 300]) {
        const scale = buildWeightScale(min, min + range);
        expect(scale.length).toBeGreaterThanOrEqual(2);
        expect(scale.length).toBeLessThanOrEqual(7);
        expect(scale[0]).toBeLessThanOrEqual(min);
        expect(scale[scale.length - 1]).toBeGreaterThanOrEqual(min + range);
      }
    }
  });
});
