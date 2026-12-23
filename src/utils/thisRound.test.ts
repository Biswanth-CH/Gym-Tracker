import { describe, expect, it, vi } from 'vitest';
import { parseHash, routeToHash } from '../hooks/useHashRoute';
import { keepSession } from '../lib/keepSession';
import { withTimeout } from '../lib/withTimeout';
import { nearestIndex } from './chartSlide';
import { nextNavSize, type NavScroll } from './navSize';
import { typedNumber, typedNumberAt } from './typedNumber';

describe('nextNavSize', () => {
  const END = 2000;
  const scroll = (tops: number[], still = false) =>
    tops.reduce<NavScroll>((nav, top) => nextNavSize(nav, top, END, still), { top: 100, turn: 100, compact: false }).compact;
  it('shrinks after 24 px down and grows after 12 px up', () => {
    expect(scroll([110, 124])).toBe(false);
    expect(scroll([110, 125])).toBe(true);
    expect(scroll([200, 188])).toBe(true);
    expect(scroll([200, 187])).toBe(false);
  });
  it('is full size at the top, at the end, after a jump and with reduced motion', () => {
    expect(scroll([200, 20])).toBe(false);
    expect(scroll([500, 1000, 1500, 1980])).toBe(false);
    expect(scroll([200, 900])).toBe(false);
    expect(scroll([200, 300], true)).toBe(false);
  });
});

describe('typedNumber', () => {
  it('keeps digits, and one decimal point where decimals are allowed', () => {
    expect(typedNumber('12a3')).toBe('123');
    expect(typedNumber('72,5 kg', true)).toBe('72.5');
    expect(typedNumber('7.2.5', true)).toBe('7.25');
    expect(typedNumber('7.5')).toBe('75');
    expect(typedNumber('-e')).toBe('');
  });
  it('keeps the cursor where it was', () => {
    expect(typedNumberAt('1x23', 2)).toEqual({ text: '123', cursor: 1 });
    expect(typedNumberAt('72.5', 2, true)).toEqual({ text: '72.5', cursor: 2 });
  });
});

describe('chart slide', () => {
  it('picks the nearest day', () => {
    expect(nearestIndex([0, 10, 30], -5)).toBe(0);
    expect(nearestIndex([0, 10, 30], 14)).toBe(1);
    expect(nearestIndex([0, 10, 30], 99)).toBe(2);
  });
});

describe('keepSession', () => {
  const refresh = 'https://example.test/auth/v1/token?grant_type=refresh_token';
  const answer = (status: number, body: string, type = 'application/json') =>
    keepSession(async () => new Response(body, { status, headers: { 'content-type': type } }))(refresh);
  it('lets a clear refusal through', async () => {
    for (const status of [400, 401, 403]) expect((await answer(status, '{"error_code":"refresh_token_not_found"}')).status).toBe(status);
  });
  it('treats everything else as no connection', async () => {
    await expect(answer(429, '{"error_code":"over_request_rate_limit"}')).rejects.toThrow('Failed to fetch');
    await expect(answer(503, '{}')).rejects.toThrow('Failed to fetch');
    await expect(answer(403, '<html>Wi-Fi login</html>', 'text/html')).rejects.toThrow('Failed to fetch');
    await expect(answer(200, '<html>Wi-Fi login</html>', 'text/html')).rejects.toThrow('Failed to fetch');
  });
});

describe('withTimeout', () => {
  it('gives up after the limit', async () => {
    vi.useFakeTimers();
    const hangs: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)));
    const request = withTimeout(hangs, () => 1000)('https://example.test/x');
    const failed = expect(request).rejects.toBeTruthy();
    await vi.advanceTimersByTimeAsync(1001);
    await failed;
    vi.useRealTimers();
  });
});

describe('new pages have an address', () => {
  it('goes there and back', () => {
    for (const hash of ['#/new-profile', '#/profile/abc/overview/feedback']) expect(routeToHash(parseHash(hash))).toBe(hash);
  });
});
