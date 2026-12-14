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

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * The page pose stays the identity for every t.
 * The warp is the front map, not a scale, pinch, fade, or blur.
 * The return still plays `suckFrame(1 - t)`, which is the same pose.
 */
export function suckFrame(t: number): SuckFrame {
  void t;
  return { scale: 1, rotateDeg: 0, pinch: 0, opacity: 1, blurPx: 0 };
}

/** The visible screen is in the sweep at this progress. The rest finishes by t=1. */
const SUCK_KNEE = 0.85;

/** Drawn rings only. Outer and off-screen radii rush in. The wind grows with radius. */
const RUSH_BASE = 0.35;
const RUSH_GAIN = 1.2;
const RUSH_PAST = 20;
const TWIST_BASE = 0.2;
const TWIST_GAIN = 8;

function rushPower(norm: number): number {
  const n = norm > 0 ? norm : 0;
  return RUSH_BASE + RUSH_GAIN * n + RUSH_PAST * Math.max(0, n - 1);
}

/**
 * Pull one offset toward the origin. `t` 0 is the identity, `t` 1 is the origin.
 * The radius only falls. A point past `reach` rushes in, and the twist is zero
 * at both ends so a radial segment shears in the middle and lands straight.
 */
function visualOffset(
  t: number,
  offset: { x: number; y: number },
  reach: number,
): { x: number; y: number } {
  const dx = offset.x;
  const dy = offset.y;
  const radius = Math.hypot(dx, dy);
  const u = clamp01(t);
  if (radius === 0 || u === 0) return { x: dx, y: dy };
  if (u === 1) return { x: 0, y: 0 };
  const span = Number.isFinite(reach) && reach > 0 ? reach : 1;
  const norm = radius / span;
  const next = radius * (1 - u) ** rushPower(norm);
  const twist = Math.sin(Math.PI * u) ** 2 * (TWIST_BASE + TWIST_GAIN * Math.max(0, norm));
  const c = Math.cos(twist);
  const s = Math.sin(twist);
  const ux = dx / radius;
  const uy = dy / radius;
  return { x: next * (ux * c - uy * s), y: next * (ux * s + uy * c) };
}

/**
 * One drawn ring sample, in canvas pixels.
 * `reach` is half the shorter viewport side. Points farther than that still map.
 * `t` 0 leaves the point. `t` 1 is the center. Off-screen samples come in first.
 */
export function gyroSuckPoint(
  t: number,
  point: { x: number; y: number },
  center: { x: number; y: number },
  reach: number,
): { x: number; y: number } {
  const span = Number.isFinite(reach) && reach > 0 ? reach : 1;
  const pulled = visualOffset(t, { x: point.x - center.x, y: point.y - center.y }, span);
  return { x: center.x + pulled.x, y: center.y + pulled.y };
}

/** Inside-out front. A point stays put until the front reaches it, then falls across one window. */
export function ringSuckPoint(
  t: number,
  point: { x: number; y: number },
  center: { x: number; y: number },
  reach: number,
): { x: number; y: number } {
  const span = Number.isFinite(reach) && reach > 0 ? reach : 1;
  const clock = makeSuckClock(span * 2, span * 2);
  return placeOnClock(t, point.x, point.y, { ...clock, centerX: center.x, centerY: center.y });
}

/**
 * Every ambient painter draws through this, including motes and sparks.
 * Same center as the suck clock. Outer samples rush in and shear, so a ring
 * stretches into strands instead of shrinking as one circle. No bitmap scale.
 */
export function screenRingPoint(
  t: number,
  point: { x: number; y: number },
  width: number,
  height: number,
): { x: number; y: number } {
  if (!(t > 0)) return point;
  const clock = makeSuckClock(width, height);
  return gyroSuckPoint(t, point, { x: clock.centerX, y: clock.centerY }, clock.screenReach);
}

/**
 * One shared clock for a suck. Captured from the viewport, not from the streak disc.
 * `screenReach` is half the shorter side. `reachR` covers the far corner and at least
 * 2.5 screen radii, so the whole bitmap is on the center at t=1.
 */
export interface SuckClock {
  centerX: number;
  centerY: number;
  screenReach: number;
  reachR: number;
  window: number;
}

export function makeSuckClock(width: number, height: number): SuckClock {
  const w = Number.isFinite(width) ? Math.abs(width) : 0;
  const h = Number.isFinite(height) ? Math.abs(height) : 0;
  const screenReach = Math.max(1, Math.min(w, h) / 2);
  const corner = Math.hypot(w / 2, h / 2);
  return {
    centerX: w / 2,
    centerY: h / 2,
    screenReach,
    reachR: Math.max(2.5 * screenReach, corner),
    window: 0.22 * screenReach,
  };
}

function smoothstep(value: number): number {
  const u = clamp01(value);
  return u * u * (3 - 2 * u);
}

/**
 * Leading edge of the inside-out sweep.
 * 0 at t=0, the screen edge at t=0.85, and past the far corner at t=1.
 * A point stays put until this edge reaches it.
 */
export function suckFront(t: number, clock: SuckClock): number {
  const u = clamp01(t);
  const span = clock.screenReach > 0 ? clock.screenReach : 1;
  const band = clock.window > 0 ? clock.window : span * 0.22;
  const end = Math.max(clock.reachR, span) + band;
  if (u <= 0) return 0;
  if (u >= 1) return end;
  if (u >= SUCK_KNEE) return span + (end - span) * ((u - SUCK_KNEE) / (1 - SUCK_KNEE));
  return span * (u / SUCK_KNEE);
}

/**
 * Where a source radius lands. It stays put until the front arrives, then
 * falls across one window, and it is 0 at t=1. A smaller radius never ends
 * outside a larger one, and a radius never grows.
 */
export function suckRadius(t: number, radius: number, clock: SuckClock): number {
  const r = Number.isFinite(radius) && radius > 0 ? radius : 0;
  const u = clamp01(t);
  if (u === 0 || r === 0) return r;
  if (u === 1) return 0;
  const front = suckFront(u, clock);
  if (front <= r) return r;
  const band = clock.window > 0 ? clock.window : 1;
  const s = smoothstep(clamp01((front - r) / band));
  return r * (1 - s);
}

/** Move one absolute point along its ray. No twist. */
function placeOnClock(
  t: number,
  x: number,
  y: number,
  clock: SuckClock,
): { x: number; y: number } {
  const dx = x - clock.centerX;
  const dy = y - clock.centerY;
  const r = Math.hypot(dx, dy);
  const next = suckRadius(t, r, clock);
  if (r === 0 || next === r) return { x, y };
  if (next === 0) return { x: clock.centerX, y: clock.centerY };
  const scale = next / r;
  return { x: clock.centerX + dx * scale, y: clock.centerY + dy * scale };
}

/** Pull one point toward the viewport center along its ray. No twist. */
export function suckPoint(t: number, x: number, y: number, clock: SuckClock): { x: number; y: number } {
  return placeOnClock(t, x, y, clock);
}

/**
 * One page sample on the same map the rings draw (`screenRingPoint` → `gyroSuckPoint`).
 * Outer points rush and the twist peaks mid-suck. `t` 0 is the rest point. `t` 1 is the center.
 */
export function domSuckPoint(t: number, x: number, y: number, clock: SuckClock): { x: number; y: number } {
  return gyroSuckPoint(t, { x, y }, { x: clock.centerX, y: clock.centerY }, clock.screenReach);
}

export interface SuckBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SuckFit {
  dx: number;
  dy: number;
  angleRad: number;
  scaleX: number;
  scaleY: number;
}

function boxSamples(box: SuckBox): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let iy = 0; iy < 3; iy += 1) {
    for (let ix = 0; ix < 3; ix += 1) {
      pts.push({
        x: box.left + (box.width * ix) / 2,
        y: box.top + (box.height * iy) / 2,
      });
    }
  }
  return pts;
}

function meanRadius(points: readonly { x: number; y: number }[], ox: number, oy: number): number {
  let sum = 0;
  for (const point of points) sum += Math.hypot(point.x - ox, point.y - oy);
  return sum / points.length;
}

/**
 * Fit a page box from the 3x3 samples on the ring map, not from its center alone.
 * `dx`/`dy` follow the sample center, including the mid-suck twist.
 * Both scales are the drop in distance from the viewport center, so the
 * box shrinks into the point and the twist cannot make it larger.
 */
export function suckBoxFit(t: number, box: SuckBox, clock: SuckClock): SuckFit {
  const samples = boxSamples(box);
  const mapped = samples.map((point) => domSuckPoint(t, point.x, point.y, clock));
  let restX = 0;
  let restY = 0;
  let mapX = 0;
  let mapY = 0;
  for (let i = 0; i < samples.length; i += 1) {
    restX += samples[i].x;
    restY += samples[i].y;
    mapX += mapped[i].x;
    mapY += mapped[i].y;
  }
  const n = samples.length;
  restX /= n;
  restY /= n;
  mapX /= n;
  mapY /= n;
  const rx = restX - clock.centerX;
  const ry = restY - clock.centerY;
  const restMean = meanRadius(samples, clock.centerX, clock.centerY);
  const mapMean = meanRadius(mapped, clock.centerX, clock.centerY);
  let scale = 1;
  if (box.width > 0 && box.height > 0 && restMean > 1) {
    const ratio = mapMean / restMean;
    scale = Number.isFinite(ratio) && ratio > 0 ? Math.min(1, ratio) : 0;
  }
  const rlen = Math.hypot(rx, ry);
  return {
    dx: mapX - restX,
    dy: mapY - restY,
    angleRad: rlen < 24 ? 0 : Math.atan2(ry, rx),
    scaleX: scale,
    scaleY: scale,
  };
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
