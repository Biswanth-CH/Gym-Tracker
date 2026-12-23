import { describe, expect, it } from 'vitest';
import { parseHash, routeToHash } from '../hooks/useHashRoute';
import { activeNavTab } from '../utils/navTabs';
import { parentRoute } from '../utils/routeParent';
import { parseLockChoices, tabLocks } from './tabLocks';

describe('parseLockChoices', () => {
  it('reads a clean list of tabs in the order of the bar', () => {
    expect(parseLockChoices('{"a":["library","weekly"]}').get('a')).toEqual(['weekly', 'library']);
  });
  it.each([null, '', '{"a', 'null', '[]', '{"a":[]}', '{"a":"weekly"}', '{"a":["weekly","other"]}', '{"a":{"0":"weekly"}}'])('locks the whole profile for %s', (stored) => {
    expect(parseLockChoices(stored).has('a')).toBe(false);
  });
  it('leaves other profiles alone when one is damaged', () => {
    expect([...parseLockChoices('{"a":["x"],"b":["settings"]}').keys()]).toEqual(['b']);
  });
});

describe('tabLocks', () => {
  it('locks the whole profile until tabs are chosen, and again when none are left', () => {
    expect(tabLocks.choiceFor('p')).toBe('profile');
    tabLocks.choose('p', ['consistency']);
    expect(tabLocks.choiceFor('p')).toEqual(['consistency']);
    tabLocks.choose('p', []);
    expect(tabLocks.choiceFor('p')).toBe('profile');
  });
  it('opens one area of one profile, and closes Security on its own', () => {
    tabLocks.open('p', 'security', 'settings');
    expect([tabLocks.isOpen('p', 'settings'), tabLocks.isOpen('p', 'weekly'), tabLocks.isOpen('q', 'settings')]).toEqual([true, false, false]);
    tabLocks.closeSecurity();
    expect([tabLocks.isOpen('p', 'security'), tabLocks.isOpen('p', 'settings')]).toEqual([false, true]);
    tabLocks.closeAll();
    expect(tabLocks.isOpen('p', 'settings')).toBe(false);
  });
});

describe('Security and Look addresses', () => {
  it.each(['#/profile/abc/overview/security', '#/profile/abc/overview/edit/look'])('%s belongs to Profile', (hash) => {
    const route = parseHash(hash);
    expect(routeToHash(route)).toBe(hash);
    expect(activeNavTab(route)).toBe('settings');
    expect(parentRoute(route)).toEqual({ name: 'overview', profileId: 'abc' });
  });
});
