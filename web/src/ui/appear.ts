/** How long the circles and the music take to arrive, in seconds. */
export const APPEAR_SECONDS = 20;

/**
 * Presence of the session, from 0 to 1.
 * The first half stays nearly absent, so the start is hard to pin down.
 */
export function appearAmount(elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return 0;
  const t = Math.min(1, elapsedSeconds / APPEAR_SECONDS);
  return t * t * t * t;
}
