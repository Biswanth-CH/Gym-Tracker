/**
 * Liquid-ink landing: pure geometry for the intro (testable, no DOM).
 * Dark ink bursts from a few seed points, sends out tendrils, merges into one surface that
 * covers the screen, holds while the GymTrack mark shows, then pulls back into the seeds to
 * reveal the app. All times in ms.
 */
export const INK_TIMING = { spread: 940, hold: 360, retract: 560 } as const;
export const INK_TOTAL = INK_TIMING.spread + INK_TIMING.hold + INK_TIMING.retract;

export interface InkTiming {
  spread: number;
  hold: number;
  retract: number;
}

/** Opening a profile: a quicker flood from the tapped card, a short hold, a slower drain that reveals the page. */
export const FLOOD_TIMING: InkTiming = { spread: 620, hold: 160, retract: 720 };

export const inkTotal = (timing: InkTiming) => timing.spread + timing.hold + timing.retract;

export interface InkSeed {
  x: number;
  y: number;
  /** Delay before this seed starts spreading, 0–1 of the spread phase. */
  delay: number;
}

export interface InkBlob {
  seed: number;
  angle: number;
  /** How far the tendril reaches, as a share of the screen diagonal. */
  reach: number;
  size: number;
  wobble: number;
}

/** Small deterministic random source, so every launch looks alive but tests stay stable. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function inkLayout(
  width: number,
  height: number,
  random: () => number,
  origin?: { x: number; y: number },
): { seeds: InkSeed[]; blobs: InkBlob[] } {
  // With an origin (a tapped card) the ink wells up there first; two late seeds make sure the far
  // corners flood too.
  const seeds: InkSeed[] = origin
    ? [
        { x: origin.x, y: origin.y, delay: 0 },
        { x: origin.x < width / 2 ? width * 0.95 : width * 0.05, y: origin.y < height / 2 ? height * 0.92 : height * 0.08, delay: 0.3 },
        { x: width * 0.5, y: origin.y < height / 2 ? height * 0.98 : height * 0.02, delay: 0.42 },
      ]
    : [
        { x: width * 0.12, y: height * 0.9, delay: 0 },
        { x: width * 0.92, y: height * 0.12, delay: 0.08 },
        { x: width * 0.55, y: height * 0.52, delay: 0.16 },
      ];
  const blobs: InkBlob[] = [];
  seeds.forEach((_, seedIndex) => {
    for (let i = 0; i < 9; i++) {
      blobs.push({
        seed: seedIndex,
        angle: (i / 9) * Math.PI * 2 + random() * 0.6,
        reach: 0.35 + random() * 0.45,
        size: 0.05 + random() * 0.07,
        wobble: random() * Math.PI * 2,
      });
    }
  });
  return { seeds, blobs };
}

const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeInCubic = (t: number) => t ** 3;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/**
 * Coverage of the ink at a moment: 0 = none, 1 = fully spread. Rises during the spread, holds,
 * then falls during the retract.
 */
export function inkCoverage(elapsed: number, timing: InkTiming = INK_TIMING): number {
  const { spread, hold, retract } = timing;
  if (elapsed <= 0) return 0;
  if (elapsed < spread) return easeInOutSine(elapsed / spread);
  if (elapsed < spread + hold) return 1;
  return 1 - easeInCubic(clamp01((elapsed - spread - hold) / retract));
}

/** Per-seed progress, staggered by the seed's delay so the bursts don't start at once. */
export function seedProgress(coverage: number, delay: number, rising: boolean): number {
  if (!rising) return coverage;
  return clamp01((coverage - delay) / (1 - delay));
}
