import { describe, expect, it, vi } from 'vitest';
import { parseHash, routeToHash } from '../hooks/useHashRoute';
import { keepSession } from '../lib/keepSession';
import { withTimeout } from '../lib/withTimeout';
import { nearestIndex } from './chartSlide';
import { NAV_FEEL, navAt, nextNavScroll, sizeFor, stepSpring } from './navSize';
import { typedNumber, typedNumberAt } from './typedNumber';

describe('the bottom bar follows the page', () => {
  const END = 2000;
  /** Scrolls through `tops`, one every 16 ms. */
  const scroll = (tops: number[], from = 100, end = END) => {
    let nav = navAt(from, end, 0);
    let bounce: number | null = null;
    tops.forEach((top, index) => {
      const next = nextNavScroll(nav, top, end, (index + 1) * 16);
      nav = next.nav;
      bounce = next.bounce ?? bounce;
    });
    return { size: sizeFor(nav), bounce: bounce as number | null };
  };
  const steps = (from: number, to: number, by: number) => Array.from({ length: Math.ceil(Math.abs(to - from) / by) }, (_, i) => (to > from ? Math.min(to, from + by * (i + 1)) : Math.max(to, from - by * (i + 1))));
  const half = 100 + NAV_FEEL.start + NAV_FEEL.range / 2;

  it('starts after a little scrolling, stops partway and comes back the same way', () => {
    expect(scroll([110, 124]).size).toBe(0);
    expect(scroll(steps(100, half, 2)).size).toBeCloseTo(0.5, 2);
    expect(scroll(steps(100, half, 30)).size).toBeCloseTo(0.5, 2);
    expect(scroll(steps(100, 900, 20)).size).toBe(1);
    expect(scroll([...steps(100, 900, 20), ...steps(900, 900 - NAV_FEEL.range / 2, 5)]).size).toBeCloseTo(0.5, 2);
  });
  it('is full size at the top, after a jump and on a short page', () => {
    expect(scroll([...steps(100, 600, 20), ...steps(600, 0, 20), -40, -10, 0]).size).toBe(0);
    expect(scroll([...steps(100, 600, 20), 1500]).size).toBe(0);
    expect(scroll(steps(0, 199, 10), 0, 200)).toEqual({ size: 0, bounce: null });
  });
  it('bounces at the end by the speed of the arrival, once', () => {
    const soft = scroll(steps(1500, END, 4), 1500).bounce;
    const middle = scroll(steps(1500, END, 24), 1500).bounce!;
    expect(soft).toBe(0);
    expect(middle).toBeGreaterThan(0.2);
    expect(middle).toBeLessThan(0.9);
    expect(scroll(steps(1100, END, 60), 1100).bounce).toBe(1);
    // iOS runs past the end and comes back: no second bounce.
    let nav = navAt(END, END, 0);
    for (const [index, top] of [2040, 2060, 2030, 2000].entries()) {
      const next = nextNavScroll(nav, top, END, (index + 1) * 16);
      expect(next.bounce).toBeNull();
      nav = next.nav;
    }
  });
  it('comes to rest whatever the frame rate', () => {
    for (const ms of [8, 16, 64]) {
      let spring = { value: 1, speed: -9 };
      for (let time = 0; time < 1600; time += ms) spring = stepSpring(spring, 0, 15, 0.55, ms);
      expect(Math.abs(spring.value)).toBeLessThan(0.01);
    }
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
