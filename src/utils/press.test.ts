import { describe, expect, it } from 'vitest';
import { pressDepth } from './press';

describe('pressDepth', () => {
  it('presses small controls more than wide ones', () => {
    expect(pressDepth(44)).toBe(0.92);
    expect(pressDepth(160)).toBeCloseTo(0.956, 3);
    expect(pressDepth(390)).toBeCloseTo(0.982, 3);
    expect(pressDepth(2000)).toBe(0.985);
    expect(pressDepth(0)).toBe(0.92);
  });
});
