import { afterEach, describe, expect, it, vi } from 'vitest';
import { firstLetter } from './profileUtils';

afterEach(() => vi.unstubAllGlobals());

describe('firstLetter', () => {
  it('takes the first letter as a capital', () => {
    expect(firstLetter('  biswanth')).toBe('B');
    expect(firstLetter('Élodie')).toBe('É');
    expect(firstLetter('')).toBe('');
  });

  it('keeps a Telugu letter with its vowel sign and an emoji whole', () => {
    expect(firstLetter('బిస్వనాథ్')).toBe('బి');
    expect(firstLetter('👨‍👩‍👧 Family')).toBe('👨‍👩‍👧');
  });

  it('still works on phones without Intl.Segmenter', () => {
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined });
    expect(firstLetter('ravi')).toBe('R');
    expect(firstLetter('💪 Ravi')).toBe('💪');
  });
});
