/** Count from the first answer. The HUD stays blank until this. */
export const STREAK_SHOW_AT = 15;

/** How long the word stays up once a run first appears. */
export const STREAK_WORD_HOLD_MS = 5000;

/** Slow fade of the word after that hold. */
export const STREAK_WORD_FADE_MS = 2000;

/** True once the count is allowed on screen. */
export function streakIsShown(value: number): boolean {
  const n = Number.isFinite(value) ? value : 0;
  return n >= STREAK_SHOW_AT;
}

export interface StreakHeat {
  /** Lowercase hex, continuous between the anchor colors. */
  color: string;
  /** Soft halo size in px. Zero means no emphasis. */
  glow: number;
  /** Static bolts only once the streak is white-hot. */
  lightning: boolean;
}

interface Stop {
  t: number;
  r: number;
  g: number;
  b: number;
  glow: number;
}

/**
 * One continuous heat ramp. The HUD hides counts under STREAK_SHOW_AT; the early
 * stops still cover that range so the glow has no step when the number fades in.
 * Exact white at 100. Bluish-white at 120, then that color holds while the halo
 * keeps widening until the black-hole collapse.
 */
const STOPS: readonly Stop[] = [
  { t: 0, r: 48, g: 6, b: 8, glow: 0 },
  { t: 15, r: 132, g: 16, b: 14, glow: 16 },
  { t: 30, r: 255, g: 32, b: 20, glow: 28 },
  { t: 45, r: 255, g: 140, b: 28, glow: 38 },
  { t: 60, r: 255, g: 214, b: 40, glow: 46 },
  { t: 80, r: 255, g: 248, b: 206, glow: 56 },
  { t: 100, r: 255, g: 255, b: 255, glow: 68 },
  { t: 120, r: 204, g: 228, b: 255, glow: 80 },
];

let streak = 0;

function hexByte(value: number): string {
  const byte = Math.max(0, Math.min(255, Math.round(value)));
  return byte.toString(16).padStart(2, "0");
}

function hex(r: number, g: number, b: number): string {
  return `#${hexByte(r)}${hexByte(g)}${hexByte(b)}`;
}

function mix(left: Stop, right: Stop, t: number): StreakHeat {
  const span = right.t - left.t;
  const u = span === 0 ? 0 : (t - left.t) / span;
  return {
    color: hex(
      left.r + (right.r - left.r) * u,
      left.g + (right.g - left.g) * u,
      left.b + (right.b - left.b) * u,
    ),
    glow: left.glow + (right.glow - left.glow) * u,
    lightning: false,
  };
}

/**
 * Heat for a consecutive-correct count.
 * Dark red, bright red, orange, yellow, yellowish-white, exact white at 100,
 * bluish-white at 120. Past 120 the color stays there and the halo keeps widening
 * through 200. Lightning marks the white-hot threshold. The painted bolts are gone.
 */
export function streakHeat(value: number): StreakHeat {
  const n = Number.isFinite(value) ? Math.max(0, value) : 0;
  const last = STOPS[STOPS.length - 1];
  if (n > last.t) {
    const star = Math.min(1, (n - last.t) / 80);
    return {
      color: hex(last.r, last.g, last.b),
      glow: last.glow + star * 48,
      lightning: true,
    };
  }
  for (let index = 0; index < STOPS.length - 1; index += 1) {
    const left = STOPS[index];
    const right = STOPS[index + 1];
    if (n <= right.t) {
      const heat = mix(left, right, n);
      return { ...heat, lightning: n >= 100 };
    }
  }
  return { color: hex(last.r, last.g, last.b), glow: last.glow, lightning: n >= 100 };
}

/** Count a graded answer. Any miss clears the run. */
export function noteStreak(correct: boolean): number {
  streak = correct ? streak + 1 : 0;
  return streak;
}

export function resetStreak(): void {
  streak = 0;
}

export function currentStreak(): number {
  return streak;
}

/** 0 is black and 1 is white. Channels are the painted "r g b" triple. */
export function channelLuminance(channels: string): number {
  const [r, g, b] = channels.trim().split(/\s+/).map(Number);
  if (![r, g, b].every((channel) => Number.isFinite(channel))) return 0;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** White and bluish-white. Yellow and orange stay dark enough for the platinum answer ink. */
export const LIGHT_WASH_LUMINANCE = 0.85;

export interface InkBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** True when a near-white streak wash crosses the answer field. */
export function lightWashCovers(luminance: number, wash: readonly InkBox[], answer: InkBox, pad: number): boolean {
  if (!(luminance >= LIGHT_WASH_LUMINANCE) || !(pad >= 0)) return false;
  if (answer.right <= answer.left || answer.bottom <= answer.top) return false;
  return wash.some(
    (box) =>
      box.right > box.left &&
      box.bottom > box.top &&
      box.left - pad < answer.right &&
      box.right + pad > answer.left &&
      box.top - pad < answer.bottom &&
      box.bottom + pad > answer.top,
  );
}

/** Developer preview. The next answer continues from this count. It is not saved. */
export function seekStreak(value: number): number {
  const n = Number.isFinite(value) ? value : 0;
  streak = Math.max(0, Math.min(1_000_000, Math.floor(n)));
  return streak;
}
