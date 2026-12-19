import { useEffect, useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { currentMotionLevel } from '../../utils/motion';
import { FLOOD_TIMING, INK_TIMING, inkCoverage, inkLayout, inkTotal, seedProgress, seededRandom, type InkTiming } from '../../utils/inkIntro';

/** Fired when the ink starts pulling back, so the page's entrance animations play as it is revealed. */
export const INK_REVEAL_EVENT = 'gymtrack:ink-reveal';

interface FloodRequest {
  origin: { x: number; y: number };
  /** Runs once the screen is fully covered: switch the page here. */
  onCovered: () => void;
}

let requestFlood: ((request: FloodRequest) => void) | null = null;
/** Where the last tap landed, so the ink wells up under the finger. */
let lastTap: { x: number; y: number } | null = null;

/**
 * Opening a profile: ink wells up from the tapped card, floods the screen, the page changes
 * underneath, then the ink drains away and the new page's cards come in one after another.
 * Returns false (and does nothing) when motion is reduced or off, so the caller navigates itself.
 */
export function floodToPage(onCovered: () => void, origin = lastTap ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }): boolean {
  if (!requestFlood || currentMotionLevel() !== 'full') return false;
  requestFlood({ origin, onCovered });
  return true;
}

type RunConfig = { kind: 'intro' } | ({ kind: 'flood' } & FloodRequest);

/**
 * Landing animation: glossy dark ink bursts from three points, reaches out in tendrils, swallows
 * the screen, shows the GymTrack mark, then retracts and the page's cards drop in behind it.
 * Plays on launch and when the connection comes back. Decorative only (never blocks taps),
 * about 1.7 s, a short fade when motion is reduced, skipped when motion is off.
 *
 * Rendering: SVG circles moved once per animation frame inside a "goo" filter (blur + alpha
 * threshold), which melts them into one liquid surface.
 */
export function InkIntro() {
  const [run, setRun] = useState(0);
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<RunConfig>({ kind: 'intro' });
  const wasOffline = useRef(typeof navigator !== 'undefined' && navigator.onLine === false);

  useEffect(() => {
    const play = () => {
      if (currentMotionLevel() === 'off') return;
      setConfig({ kind: 'intro' });
      setRun((count) => count + 1);
      setVisible(true);
    };
    play();
    const onPointerDown = (event: PointerEvent) => {
      lastTap = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    requestFlood = (request) => {
      setConfig({ kind: 'flood', ...request });
      setRun((count) => count + 1);
      setVisible(true);
    };
    const onOffline = () => {
      wasOffline.current = true;
    };
    const onOnline = () => {
      if (!wasOffline.current) return;
      wasOffline.current = false;
      play();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      requestFlood = null;
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
    };
  }, []);

  if (!visible) return null;
  return <InkRun key={run} config={config} onDone={() => setVisible(false)} />;
}

function InkRun({ config, onDone }: { config: RunConfig; onDone: () => void }) {
  const flood = config.kind === 'flood';
  const timing: InkTiming = flood ? FLOOD_TIMING : INK_TIMING;
  const origin = flood ? config.origin : undefined;
  const groupRef = useRef<SVGGElement>(null);
  const reduced = currentMotionLevel() === 'reduced';
  const [size] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.intro = 'playing';
    let revealed = false;
    let covered = false;
    const cover = () => {
      if (covered) return;
      covered = true;
      if (!flood) return;
      // Mark the arrival only now, so the page being covered keeps its look and only the new one
      // comes in piece by piece.
      root.dataset.ink = 'flood';
      config.onCovered();
    };
    const reveal = () => {
      if (revealed) return;
      cover();
      revealed = true;
      delete root.dataset.intro;
      window.dispatchEvent(new Event(INK_REVEAL_EVENT));
    };
    const finish = () => {
      delete root.dataset.ink;
      onDone();
    };

    if (reduced) {
      const revealTimer = window.setTimeout(reveal, 120);
      const doneTimer = window.setTimeout(finish, 460);
      return () => {
        window.clearTimeout(revealTimer);
        window.clearTimeout(doneTimer);
        reveal();
      };
    }

    const { width, height } = size;
    const diagonal = Math.hypot(width, height);
    const { seeds, blobs } = inkLayout(width, height, seededRandom(Math.floor(Math.random() * 1e9)), origin);
    const total = inkTotal(timing);
    const group = groupRef.current;
    const coreNodes = Array.from(group?.querySelectorAll<SVGCircleElement>('[data-core]') ?? []);
    const blobNodes = Array.from(group?.querySelectorAll<SVGCircleElement>('[data-blob]') ?? []);
    const start = performance.now();
    let frame = 0;

    const draw = (now: number) => {
      const elapsed = now - start;
      const coverage = inkCoverage(elapsed, timing);
      const rising = elapsed < timing.spread;
      seeds.forEach((seed, index) => {
        const p = seedProgress(coverage, seed.delay, rising);
        // The core swells slowly (p²) so the tendrils visibly lead the flood.
        coreNodes[index]?.setAttribute('r', String(p * p * diagonal * 0.66));
      });
      blobs.forEach((blob, index) => {
        const seed = seeds[blob.seed];
        const p = seedProgress(coverage, seed.delay, rising);
        // Tendrils run slightly ahead of the core and wobble as they travel.
        const reach = Math.min(1, Math.sqrt(p) * 1.15) * blob.reach * diagonal;
        const angle = blob.angle + Math.sin(elapsed / 180 + blob.wobble) * 0.12;
        const node = blobNodes[index];
        if (!node) return;
        node.setAttribute('cx', String(seed.x + Math.cos(angle) * reach));
        node.setAttribute('cy', String(seed.y + Math.sin(angle) * reach));
        node.setAttribute('r', String(Math.max(0, p) * blob.size * diagonal * (0.8 + 0.2 * Math.sin(elapsed / 120 + blob.wobble))));
      });
      if (elapsed >= timing.spread) cover();
      if (elapsed >= timing.spread + timing.hold) reveal();
      if (elapsed < total) frame = window.requestAnimationFrame(draw);
      else finish();
    };
    frame = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(frame);
      reveal();
      delete root.dataset.ink;
    };
    // Runs once per launch; `onDone` is stable enough for a one-off run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (reduced) {
    return (
      <div className="ink-intro ink-intro--reduced" aria-hidden="true" data-testid="welcome-wipe">
        <InkMark />
      </div>
    );
  }

  const { width, height } = size;
  const layout = inkLayout(width, height, seededRandom(1), origin);
  return (
    <div className={`ink-intro${flood ? ' ink-intro--flood' : ''}`} aria-hidden="true" data-testid={flood ? 'ink-flood' : 'welcome-wipe'}>
      <svg className="ink-intro__svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <filter id="ink-goo" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -11" result="goo" />
            {/* A wet, glossy highlight along the ink's swells, so black ink still reads on a black screen. */}
            <feGaussianBlur in="goo" stdDeviation="7" result="soft" />
            <feSpecularLighting in="soft" surfaceScale="7" specularConstant="1.1" specularExponent="24" lightingColor="#c9d3ff" result="spec">
              <feDistantLight azimuth="235" elevation="38" />
            </feSpecularLighting>
            <feComposite in="spec" in2="goo" operator="in" result="gloss" />
            <feMerge>
              <feMergeNode in="goo" />
              <feMergeNode in="gloss" />
            </feMerge>
          </filter>
          <radialGradient id="ink-fill" gradientUnits="userSpaceOnUse" cx={width * 0.3} cy={height * 0.2} r={Math.hypot(width, height)}>
            <stop offset="0" stopColor="#1b1e26" />
            <stop offset="0.35" stopColor="#0a0b0f" />
            <stop offset="1" stopColor="#020203" />
          </radialGradient>
        </defs>
        <g ref={groupRef} filter="url(#ink-goo)" fill="url(#ink-fill)">
          {layout.seeds.map((seed, index) => (
            <circle key={`core-${index}`} data-core="" cx={seed.x} cy={seed.y} r={0} />
          ))}
          {layout.blobs.map((_, index) => (
            <circle key={`blob-${index}`} data-blob="" cx={0} cy={0} r={0} />
          ))}
        </g>
      </svg>
      {!flood && <InkMark />}
    </div>
  );
}

function InkMark() {
  return (
    <div className="ink-intro__mark">
      <span className="ink-intro__logo">
        <Dumbbell size={26} strokeWidth={2.6} />
      </span>
      <span className="ink-intro__name">
        Gym<span>Track</span>
      </span>
    </div>
  );
}
