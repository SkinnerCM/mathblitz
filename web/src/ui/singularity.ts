/**
 * Singularity tease. The suck fires once, the first time play reaches it.
 * Leaving for the menu clears the in-topic count only. The latch stays set,
 * and the save keeps it across a reload. It does not arm again.
 */

export const TEASE_AT = 35;
export const SINGULARITY_SUCK_MS = 4000;
export const SINGULARITY_SPIT_MS = 2000;

export interface SuckFrame {
  scale: number;
  rotateDeg: number;
  pinch: number;
  opacity: number;
  blurPx: number;
}

/** Bulk of the fall. The last eighth collapses the remaining speck. */
const FALL_END = 0.875;

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function easeIn(p: number): number {
  return p * p * p;
}

/**
 * One pose of the fall. `t` is 0 at rest and 1 at the point.
 * The layer only scales, so every edge travels straight in.
 * The spiral is the pinch map, not a spin of the whole screen.
 * Scale and opacity never rise. Opacity stays 1 through 0.7.
 * The return plays `suckFrame(1 - t)`.
 */
export function suckFrame(t: number): SuckFrame {
  const u = clamp01(t);
  let scale: number;
  let pinch: number;
  if (u <= FALL_END) {
    const along = u / FALL_END;
    const eased = along * along;
    scale = 1 - 0.96 * eased;
    pinch = eased;
  } else {
    const along = (u - FALL_END) / (1 - FALL_END);
    scale = Math.max(0, 0.04 * (1 - along));
    pinch = 1;
  }
  const opacity = u <= 0.7 ? 1 : Math.max(0, 1 - easeIn((u - 0.7) / 0.3));
  const blurPx = u <= 0.75 ? 0 : 16 * easeIn((u - 0.75) / 0.25);
  return { scale, rotateDeg: 0, pinch, opacity, blurPx };
}

export interface TeaseState {
  /** Correct answers since the last menu visit or reload. */
  correct: number;
  /** True once the suck has fired. Later topics do not fire again. */
  teased: boolean;
}

export function createTease(seen = false): TeaseState {
  return { correct: 0, teased: seen };
}

/** Clears the in-topic count. A suck that already fired stays fired. */
export function resetTease(state: TeaseState = createTease()): TeaseState {
  return { correct: 0, teased: state.teased };
}

/**
 * Count one correct answer.
 * `fire` is true only on the call that reaches TEASE_AT while the latch is still open.
 * The count keeps climbing after that so a later answer cannot look like a new arrival.
 */
export function noteCorrect(state: TeaseState): { state: TeaseState; fire: boolean } {
  const correct = state.correct + 1;
  if (state.teased || correct < TEASE_AT) {
    return { state: { correct, teased: state.teased }, fire: false };
  }
  return { state: { correct, teased: true }, fire: true };
}

export type TeaseChoice = "done" | "stay";

/** "Don't take it away" continues the same play. "I'm done" leaves for the menu. */
export function teaseKeepsPlaying(choice: TeaseChoice): boolean {
  return choice === "stay";
}
