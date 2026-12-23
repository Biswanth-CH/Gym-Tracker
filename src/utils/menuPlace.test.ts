import { describe, expect, it } from 'vitest';
import { menuPlace } from './menuPlace';

const at = (top: number) => ({ left: 16, width: 288, top, bottom: top + 48 });

describe('menuPlace', () => {
  it('opens under its button', () => expect(menuPlace(at(100), 4, 800)).toMatchObject({ top: 152, maxHeight: 186, transformOrigin: '50% 0' }));
  it('opens above when there is no room below', () => expect(menuPlace(at(700), 4, 800)).toMatchObject({ bottom: 104, transformOrigin: '50% 100%' }));
  it('never gets higher than the room it has', () => {
    expect(menuPlace(at(100), 40, 800).maxHeight).toBe(640);
    expect(menuPlace(at(700), 40, 800).maxHeight).toBe(688);
  });
});
