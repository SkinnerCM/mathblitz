/**
 * Right-hand rings. Each one is a single stroke, the same ink as the discs.
 * A ring turns about an axis in the screen plane, or tipped out of it,
 * so the circle flattens into an ellipse and then into its edge.
 * Once the streak grows teeth, a sine rides just outside each ring.
 * The glow stage lights the wire the way it lights the discs.
 */

import { screenRingPoint } from "./singularity";

function viewWidth(): number {
  return typeof window === "undefined" ? 0 : window.innerWidth;
}

function viewHeight(): number {
  return typeof window === "undefined" ? 0 : window.innerHeight;
}

export interface GyroFrame {
  cx: number;
  cy: number;
  reach: number;
  presence: number;
  white: number;
  /** Disc teeth gate. The wave rides in with this, not as saw teeth. */
  teeth: number;
  glow: number;
  surge: number;
  roll: number;
  wobble: number;
  third: number;
  fourth: number;
  fifth: number;
  still: boolean;
  /** 0 at rest, 1 when every ring point has reached the screen center. */
  suck?: number;
}

/** Two wire rings, then one more for each later streak gate. */
export function gyroVisibleRings(third: number, fourth: number, fifth: number): number {
  let count = 2;
  if (third > 0.02) count += 1;
  if (fourth > 0.02) count += 1;
  if (fifth > 0.02) count += 1;
  return count;
}

interface V3 {
  x: number;
  y: number;
  z: number;
}

interface Ring {
  radius: number;
  axis: V3;
  phase: number;
  rate: number;
  gate: "base" | "third" | "fourth" | "fifth";
  ink: number;
}

const RINGS: readonly Ring[] = [
  { radius: 0.74, axis: { x: 1, y: 0, z: 0 }, phase: 0.95, rate: 1, gate: "base", ink: 1 },
  { radius: 0.46, axis: { x: 0, y: 1, z: 0 }, phase: 2.35, rate: -0.78, gate: "base", ink: 0.72 },
  { radius: 0.9, axis: { x: 0.62, y: 0.5, z: 0.6 }, phase: 0.4, rate: 1.28, gate: "third", ink: 0.88 },
  { radius: 0.58, axis: { x: 0.2, y: 0.9, z: 0.38 }, phase: 1.7, rate: -1.05, gate: "fourth", ink: 0.82 },
  { radius: 1, axis: { x: 0.84, y: 0.18, z: 0.51 }, phase: 3.05, rate: 1.5, gate: "fifth", ink: 0.9 },
];

const SAMPLES = 72;
const FOCAL = 7;
const DEPTH = 0.42;
/** Three slow crests, so each ring swells instead of growing teeth. */
const WAVE_LOBES = [3, 3, 3, 3, 3] as const;

/**
 * How far the dancing wave sits outside its ring, as a fraction of that ring's radius.
 * Zero until the teeth gate. Always outward, and a sine, so it rolls instead of snapping.
 */
export function gyroWaveOffset(index: number, turn: number, teeth: number, phase: number): number {
  const edge = Math.min(1, Math.max(0, teeth));
  if (edge <= 0.04) return 0;
  const lobes = WAVE_LOBES[index] ?? 3;
  const amp = 0.02 + edge * 0.09;
  const lift = 0.008 * edge;
  const wave = 0.5 + 0.5 * Math.sin(lobes * turn * Math.PI * 2 + phase);
  return lift + amp * wave;
}

function norm(v: V3): V3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a: V3, b: V3): V3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: V3, b: V3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function rotate(point: V3, axis: V3, angle: number): V3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const k = cross(axis, point);
  const along = dot(axis, point);
  return {
    x: point.x * c + k.x * s + axis.x * along * (1 - c),
    y: point.y * c + k.y * s + axis.y * along * (1 - c),
    z: point.z * c + k.z * s + axis.z * along * (1 - c),
  };
}

/** Unit circle after the same projection the painter uses. Spans are diameters. */
export function ringSpan(axis: V3, angle: number): { x: number; y: number } {
  const n = norm(axis);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < SAMPLES; i += 1) {
    const t = (i / SAMPLES) * Math.PI * 2;
    const turned = rotate({ x: Math.cos(t), y: Math.sin(t), z: 0 }, n, angle);
    const q = project(turned);
    if (q.x < minX) minX = q.x;
    if (q.x > maxX) maxX = q.x;
    if (q.y < minY) minY = q.y;
    if (q.y > maxY) maxY = q.y;
  }
  return { x: maxX - minX, y: maxY - minY };
}

function project(point: V3): { x: number; y: number } {
  const scale = FOCAL / (FOCAL - point.z * DEPTH);
  return { x: point.x * scale, y: -point.y * scale };
}

function swingAxis(axis: V3, wobble: number, index: number): V3 {
  const tilt = Math.sin(wobble * 0.8 + index * 1.3) * 0.48;
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return norm({
    x: axis.x * c - axis.y * s,
    y: axis.x * s + axis.y * c,
    z: axis.z,
  });
}

function gateAmount(frame: GyroFrame, gate: Ring["gate"]): number {
  if (gate === "third") return frame.third;
  if (gate === "fourth") return frame.fourth;
  if (gate === "fifth") return frame.fifth;
  return 1;
}

function ringPoints(axis: V3, angle: number, radius: number, offset?: (turn: number) => number): { x: number; y: number }[] {
  const n = norm(axis);
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < SAMPLES; i += 1) {
    const turn = i / SAMPLES;
    const t = turn * Math.PI * 2;
    const radial = radius * (1 + (offset ? offset(turn) : 0));
    const local = { x: Math.cos(t) * radial, y: Math.sin(t) * radial, z: 0 };
    points.push(project(rotate(local, n, angle)));
  }
  return points;
}

function trace(
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; y: number }[],
  cx: number,
  cy: number,
  reach: number,
  from: number,
  count: number,
  suckNow = 0,
): void {
  const total = points.length;
  const first = points[((from % total) + total) % total];
  if (!first) return;
  const place = (x: number, y: number) => screenRingPoint(suckNow, { x, y }, viewWidth(), viewHeight());
  const start = place(cx + first.x * reach, cy + first.y * reach);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  for (let step = 1; step < count; step += 1) {
    const point = points[(from + step) % total];
    if (!point) continue;
    const at = place(cx + point.x * reach, cy + point.y * reach);
    ctx.lineTo(at.x, at.y);
  }
  if (count >= total) ctx.closePath();
  ctx.stroke();
}

/** Where each sample just was. Outer samples leave a longer arm. */
function trailWire(
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; y: number }[],
  cx: number,
  cy: number,
  reach: number,
  suckNow: number,
): void {
  if (!(suckNow > 0) || points.length < 2) return;
  const ink = ctx.globalAlpha;
  const trail = Math.min(1, (1 - suckNow) * 2);
  const lags = [0.14, 0.09, 0.045];
  ctx.save();
  ctx.shadowBlur = 0;
  for (let ghost = 0; ghost < lags.length; ghost += 1) {
    const lag = (lags[ghost] ?? 0) * trail;
    const then = Math.max(0, suckNow - lag);
    ctx.globalAlpha = ink * (0.1 + ghost * 0.06);
    ctx.beginPath();
    for (const point of points) {
      const rest = { x: cx + point.x * reach, y: cy + point.y * reach };
      const prev = screenRingPoint(then, rest, viewWidth(), viewHeight());
      const now = screenRingPoint(suckNow, rest, viewWidth(), viewHeight());
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(now.x, now.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Phone contexts force shadowBlur to 0. A wide faint stroke stands in for that halo. */
function shadowHaloMuted(ctx: CanvasRenderingContext2D): boolean {
  ctx.shadowBlur = 1;
  const muted = ctx.shadowBlur === 0;
  ctx.shadowBlur = 0;
  return muted;
}

/** Soft stand-in for shadowBlur. Widest and faintest first, then tighter toward the wire. */
export function haloLayers(halo: number, width: number): { width: number; alpha: number }[] {
  const glow = Math.min(1, Math.max(0, halo));
  const outer = width + 7 + glow * 10;
  const inner = width + 0.55;
  const cap = Math.min(0.34, 0.08 + glow * 0.2);
  const count = 6;
  const layers: { width: number; alpha: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    layers.push({
      width: outer + (inner - outer) * t,
      alpha: cap * (0.04 + 0.96 * t * t),
    });
  }
  return layers;
}

/** Draw the right-hand wire rings on the ambient canvas. */
export function paintGyro(ctx: CanvasRenderingContext2D, frame: GyroFrame): void {
  const suckNow = frame.suck ?? 0;
  if (frame.presence < 0.04 || !(frame.reach > 0)) return;
  if (typeof document !== "undefined" && document.body.dataset.play === "linear-algebra") return;
  const bright = Math.min(1, Math.max(0, frame.white));
  const edge = Math.min(1, Math.max(0, frame.teeth));
  const halo = Math.min(1, Math.max(0, frame.glow));
  const flare = halo > 0 ? Math.max(0, frame.surge) : 0;
  const softHalo = shadowHaloMuted(ctx);
  const red = Math.round(186 + (255 - 186) * bright);
  const green = Math.round(214 + (255 - 214) * bright);
  const ink = Math.min(1, 0.18 + bright * 0.72);
  const roll = frame.still ? 1.05 : frame.roll;
  const wobble = frame.still ? 0.55 : frame.wobble;
  const width = 1.15 + halo * 0.35 + Math.min(1.2, flare * 0.35);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.shadowBlur = 0;
  if (halo > 0.02) {
    const rad = frame.reach * 0.62;
    const outward = frame.reach * 0.7;
    const inward = outward * 0.75;
    const inner = Math.max(0, rad - inward);
    const outer = rad + outward;
    const span = outer - inner;
    if (suckNow > 0) {
      const map = (x: number, y: number) => screenRingPoint(suckNow, { x, y }, viewWidth(), viewHeight());
      const bands = 12;
      const segs = 64;
      const peak = Math.min(0.42, 0.08 + halo * 0.22 + Math.min(0.12, flare * 0.04));
      ctx.save();
      ctx.shadowBlur = 0;
      for (let band = 0; band < bands; band += 1) {
        const t0 = band / bands;
        const t1 = (band + 1) / bands;
        const r0 = inner + span * t0;
        const r1 = inner + span * t1;
        const mid = (r0 + r1) / 2;
        const dist = mid >= rad ? (mid - rad) / outward : inward <= 0 ? 1 : (rad - mid) / inward;
        const u = Math.min(1, Math.max(0, dist));
        const s = u * u * u * (u * (u * 6 - 15) + 10);
        const fade = (1 - s) * Math.exp(-2.6 * u * u);
        const alpha = peak * fade * frame.presence;
        if (alpha < 0.004) continue;
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(5)})`;
        ctx.beginPath();
        for (let step = 0; step <= segs; step += 1) {
          const angle = (step / segs) * Math.PI * 2;
          const at = map(frame.cx + Math.cos(angle) * r0, frame.cy + Math.sin(angle) * r0);
          if (step === 0) ctx.moveTo(at.x, at.y);
          else ctx.lineTo(at.x, at.y);
        }
        for (let step = segs; step >= 0; step -= 1) {
          const angle = (step / segs) * Math.PI * 2;
          const at = map(frame.cx + Math.cos(angle) * r1, frame.cy + Math.sin(angle) * r1);
          ctx.lineTo(at.x, at.y);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else {
    const wash = ctx.createRadialGradient(frame.cx, frame.cy, inner, frame.cx, frame.cy, outer);
    const steps = 36;
    const peak = Math.min(0.42, 0.08 + halo * 0.22 + Math.min(0.12, flare * 0.04));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const at = inner + span * t;
      const dist = at >= rad ? (at - rad) / outward : inward <= 0 ? 1 : (rad - at) / inward;
      const u = Math.min(1, Math.max(0, dist));
      const s = u * u * u * (u * (u * 6 - 15) + 10);
      const fade = (1 - s) * Math.exp(-2.6 * u * u);
      wash.addColorStop(t, `rgba(255, 255, 255, ${(peak * fade).toFixed(5)})`);
    }
    ctx.globalAlpha = frame.presence;
    ctx.fillStyle = wash;
    // A square's corners sit outside the radial wash and paint as a hard black box.
    ctx.beginPath();
    ctx.arc(frame.cx, frame.cy, outer, 0, Math.PI * 2);
    ctx.fill();
    }
  }
  RINGS.forEach((ring, index) => {
    const gate = gateAmount(frame, ring.gate);
    if (gate <= 0.02) return;
    const shown = ring.gate === "base" ? 1 : Math.min(1, gate);
    const axis = swingAxis(ring.axis, wobble, index);
    const angle = roll * ring.rate + ring.phase;
    const points = ringPoints(axis, angle, ring.radius);
    const color = ring.gate === "base" ? `rgb(${red}, ${green}, 255)` : "rgb(255, 255, 255)";
    ctx.strokeStyle = color;
    if (halo > 0.02) {
      if (softHalo) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgb(255, 255, 255)";
        for (const layer of haloLayers(halo, width)) {
          ctx.lineWidth = layer.width;
          ctx.globalAlpha = frame.presence * shown * layer.alpha * ring.ink;
          trace(ctx, points, frame.cx, frame.cy, frame.reach, 0, points.length, suckNow);
        }
        ctx.strokeStyle = color;
      } else {
        ctx.shadowColor = `rgba(255, 255, 255, ${Math.min(0.9, 0.35 + halo * 0.5).toFixed(3)})`;
        ctx.shadowBlur = Math.min(16, 5 + halo * 8 + Math.min(4, flare * 2));
        ctx.lineWidth = width + halo * 0.8;
        ctx.globalAlpha = frame.presence * shown * Math.min(0.95, 0.28 + halo * 0.5) * ring.ink;
        trace(ctx, points, frame.cx, frame.cy, frame.reach, 0, points.length, suckNow);
        ctx.shadowBlur = 0;
      }
    }
    ctx.lineWidth = width;
    ctx.globalAlpha = frame.presence * shown * ink * ring.ink;
    if (suckNow > 0) trailWire(ctx, points, frame.cx, frame.cy, frame.reach, suckNow);
    trace(ctx, points, frame.cx, frame.cy, frame.reach, 0, points.length, suckNow);
    const head = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const from = Math.round((head / (Math.PI * 2)) * points.length);
    ctx.lineWidth = width + 0.55;
    ctx.globalAlpha = frame.presence * shown * Math.min(1, 0.45 + bright * 0.5) * ring.ink;
    trace(ctx, points, frame.cx, frame.cy, frame.reach, from, Math.max(4, Math.round(points.length * 0.1)), suckNow);
    if (edge > 0.04 && !frame.still) {
      const dance = roll * ring.rate * 2.6 + ring.phase;
      const wave = ringPoints(axis, angle, ring.radius, (turn) => gyroWaveOffset(index, turn, edge, dance));
      ctx.lineWidth = Math.max(1, width * 0.7);
      ctx.globalAlpha = frame.presence * shown * Math.min(0.85, edge * 0.9) * ring.ink;
      trace(ctx, wave, frame.cx, frame.cy, frame.reach, 0, wave.length, suckNow);
    }
  });
  ctx.restore();
}
