/** D major pentatonic. Every step agrees with the others, so a generated line stays pleasant. */
export const PENTATONIC = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880];

/** A short arch that wanders and returns, instead of jumping at random. */
const CONTOUR = [0, 2, 4, 7, 4, 5, 2, 0, 3, 5, 8, 5, 4, 2, 1, 0];

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function clampIndex(index: number): number {
  if (index < 0) return 0;
  if (index >= PENTATONIC.length) return PENTATONIC.length - 1;
  return index;
}

/** Calm answers leave a long rest. A fast run brings the next note in quickly. */
export function noteGapMs(tempo: number): number {
  return Math.round(2100 - clamp01(tempo) * 1680);
}

export interface MelodyNote {
  hz: number;
  harmonyHz: number | null;
}

/**
 * Slow lines stay in the lower octave. Faster lines climb and add a soft second note.
 * `step` walks the contour so the tune repeats with a shape you can follow.
 */
export function melodyNote(step: number, tempo: number, tierLevel = 1): MelodyNote {
  const speed = clamp01(tempo);
  const degree = CONTOUR[step % CONTOUR.length] ?? 0;
  const lift = (speed > 0.66 ? 0 : speed > 0.33 ? -2 : -4) + (tierLevel >= 2 ? 1 : 0);
  const index = clampIndex(degree + lift);
  const hz = PENTATONIC[index] ?? 440;
  const harmonyIndex = clampIndex(index - 2);
  const harmonyHz = speed > 0.45 && step % 2 === 0 ? PENTATONIC[harmonyIndex] ?? null : null;
  return { hz, harmonyHz: harmonyHz !== hz ? harmonyHz : null };
}

/** Two open chords in the same key. The bed swaps between them as the phrase moves on. */
export function padChord(phrase: number): number[] {
  return phrase % 2 === 0 ? [293.66, 369.99, 440] : [392, 493.88, 587.33];
}
