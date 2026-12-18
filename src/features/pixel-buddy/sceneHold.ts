/**
 * How long a scene that stands in for a wait stays up, even when the wait is shorter.
 * One import step lasts about 1 second (the mango tosses one file into the machine), so 1.2 seconds
 * always shows a whole toss instead of a mango that flashes past.
 */
export const SCENE_MIN_SHOW_MS = 1200;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** Milliseconds still to wait so a scene started at `startedAt` has been up for `minMs`. */
export function sceneHoldRemaining(startedAt: number, now: number, minMs: number = SCENE_MIN_SHOW_MS): number {
  if (!Number.isFinite(startedAt) || !Number.isFinite(now) || minMs <= 0) return 0;
  return Math.max(0, Math.min(minMs, startedAt + minMs - now));
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION).matches
    : false;
}

/**
 * Resolves once the scene started at `startedAt` has been up for `minMs`. With reduced motion the scene
 * is a still picture with nothing to finish, so it resolves at once and the result is not held back.
 */
export function holdScene(startedAt: number, minMs: number = SCENE_MIN_SHOW_MS): Promise<void> {
  const wait = prefersReducedMotion() ? 0 : sceneHoldRemaining(startedAt, Date.now(), minMs);
  if (wait === 0) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, wait);
  });
}
