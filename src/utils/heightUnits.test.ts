import { describe, expect, it } from 'vitest';
import { cmToFeetInches, feetInchesToCm, formatHeightBoth } from './profileDetails';

describe('height in feet and inches', () => {
  it('converts both ways', () => {
    expect(cmToFeetInches(175)).toEqual({ feet: 5, inches: 9 });
    expect(cmToFeetInches(182.9)).toEqual({ feet: 6, inches: 0 });
    expect(feetInchesToCm('5', '9')).toBe(175.3);
    expect(feetInchesToCm('6', '')).toBe(182.9);
    expect(feetInchesToCm('', '')).toBeNull();
    expect(feetInchesToCm('x', '2')).toBeNull();
  });

  it('shows both units on the profile', () => {
    expect(formatHeightBoth(175)).toBe('175 cm · 5′ 9″');
  });
});
