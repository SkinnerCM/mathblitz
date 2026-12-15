import type { Pt, VisualSpec } from "../types";
import { appearAmount } from "./appear";
import { paintGyro } from "./gyro";
import { setPaceMomentum } from "./pace";
import { makeSuckClock, screenRingPoint } from "./singularity";

const INK = "#d5dde6";
const PAPER = "#e8eef6";
const SANS = 'KaTeX_Main, "Times New Roman", serif';
const DIM = "rgba(213, 221, 230, 0.4)";
const GOLD = "#ffd27a";
const BLUE = "#8ec8ff";
const PINK = "#ff9ad5";
const RUN_BLUE = "#3db7ff";
const RISE_PINK = "#ff4ec4";
const LINE = "#ffffff";
const SETTLE = 2.5;

const ACCENT: Record<number, string> = {
  2: GOLD,
  3: "#d5dde6",
  4: "#9ad7ff",
  5: GOLD,
  6: "#bfe9ff",
  7: BLUE,
  8: "#d7b4ff",
  9: "#ff9d5c",
  10: "#f2b4ff",
};

interface Loop {
  stop: () => void;
}

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface Mote {
  x: number;
  y: number;
  r: number;
  v: number;
  hue: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  hue: number;
  sat: number;
  width: number;
  tail: number;
}

let current: Loop | null = null;
let ambientCanvas: HTMLCanvasElement | null = null;
let scorePlate: HTMLDivElement | null = null;
let soundPlate: HTMLDivElement | null = null;
let ambientFrame = 0;
let ambientLevel = 0;
let ambientEnergy = 0;
let ambientAwake = false;
let ambientStopped = true;
/** Paint is skipped, but the canvas and its last frame stay up. */
let ambientPaused = false;

export function pauseAmbient(): void {
  ambientPaused = true;
}

export function resumeAmbient(): void {
  ambientPaused = false;
}

/** 0 at rest, 1 at the center. Null clears the fall. */
let ambientSuck = 0;

/**
 * One suck frame. The idle loop stays paused for the tease card, so this is
 * the only paint during the 4s suck and the rest-pose redraw when it stops.
 */
function paintSuckFrame(): void {
  if (!ambientCanvas || ambientStopped) return;
  paintAmbient(typeof performance === "undefined" ? 0 : performance.now());
}

export function setAmbientSuckProgress(amount: number | null): void {
  ambientSuck = amount === null || !Number.isFinite(amount) ? 0 : Math.min(1, Math.max(0, amount));
  paintSuckFrame();
}

/** Map one rest-pose sample through the shared front. Off-screen points are included. */
function suckMap(x: number, y: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x, y };
  return screenRingPoint(ambientSuck, { x, y }, window.innerWidth, window.innerHeight);
}
let motes: Mote[] = [];
let sparks: Spark[] = [];
let sparkBudget = 0;
/** Smoothed count of steady right answers. The ring stages follow this, not the clock. */
let shown = 0;
/** Steady count at the moment the rings were first faint on screen. Earlier answers do not count. */
let stageAnchor = -1;
/** Dev preview measures rings from zero, so a jumped steady count is visible. */
let steadyPinned = false;
/** Uncapped charge. It climbs only while the rings are already spinning hard. */
let surge = 0;
let thirdIn = 0;
/** How long the first two wheels have already been visible, fast, and glowing. */
let glowHold = 0;
let fourthIn = 0;
let fourthHold = 0;
let fifthIn = 0;
let fifthHold = 0;
let ringSpin = 0;
/** Ring ink is drawn here first, so a soft mask cannot erase motes or the other cluster. */
let ringLayer: HTMLCanvasElement | null = null;
/** Precession of the right-hand rings. The left cluster stays in the screen plane. */
let gyroRoll = 0;
let gyroWobble = 0;
let solidBudget = 0;
let solids: Solid[] = [];
/** Icosahedron at 120 steady answers, dodecahedron at 180. Medium scale is 1. */
let platonic: PlatonicGuest[] = [];
let embers: Ember[] = [];
let ambientSteady = 0;
let ambientSince = 0;
let ambientStamp = 0;

interface Solid {
  kind: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  span: number;
  spin: number;
  tilt: number;
  charge: number;
  evolved: boolean;
}

interface PlatonicGuest {
  mesh: Wireframe;
  gate: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  tilt: number;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  span: number;
  warm: number;
}

/** One step of overdrive is about twenty-two seconds of an already-high streak. There is no top. */
export function stepSurge(current: number, blazing: boolean, dt: number): number {
  if (dt <= 0) return current;
  if (blazing) return current + dt / 21.6;
  return current * Math.exp(-dt / 9);
}

export interface ThirdStep {
  /** Fade of the outer wheel, from 0 to 1. */
  third: number;
  /** Seconds the first two wheels have already been fast and glowing. */
  hold: number;
}

/**
 * The outer wheel stays out until the first two have already been visible,
 * spinning fast, and glowing. It then eases in. A drop lets it ease back out.
 */
export interface RingStage {
  /** 0 is the faint blue ring. 1 is white, with no halo yet. */
  white: number;
  /** Little triangular edge artifacts. */
  teeth: number;
  /** Soft halo. Stays at 0 until well after the teeth are in. */
  glow: number;
  /** How freely the wireframe shapes may appear. */
  shapes: number;
  /** The uncapped climb may run. */
  surge: boolean;
  /** The third ring may start its slow entrance. */
  third: boolean;
  /** The fourth ring. One full third-ring span after the third. */
  fourth: boolean;
  /** The fifth ring. One more span after the fourth. */
  fifth: boolean;
}

function ramp(value: number, start: number, end: number): number {
  if (value <= start) return 0;
  if (value >= end) return 1;
  return (value - start) / (end - start);
}

/**
 * Medium counts. Easy and hard scale every gate by the same amount.
 * The first ring brightens, then grows its wave, then glows, with real
 * gaps between those steps. The third and later rings stay where they were.
 */
const MEDIUM_GATES = {
  white: 14,
  teeth: 24,
  glowStart: 24,
  glow: 34,
  shapes: 40,
  surge: 40,
  third: 42,
  fourth: 84,
  fifth: 126,
} as const;

/** Easy is 30% sooner than medium. Hard is 10% later. Medium is unchanged. */
export const MOMENTUM_SCALE = { easy: 0.7, medium: 1, hard: 1.1 } as const;
export type MomentumLevel = keyof typeof MOMENTUM_SCALE;

let momentumScale: number = MOMENTUM_SCALE.medium;

export function setMomentumLevel(level: MomentumLevel): void {
  momentumScale = MOMENTUM_SCALE[level];
  setPaceMomentum(level);
}

export interface RingRadii {
  r1: number;
  r2: number;
  r3: number;
  r4: number;
  r5: number;
}

/**
 * Place every ring inside 0.40 of the short screen edge.
 * With no outer rings, rings 2 and 3 sit at half and full span.
 * As rings 4 and 5 arrive, 2 and 3 glide inward to 1/4 and 1/2
 * so 4 and 5 can take 3/4 and the edge.
 */
/** Pre-algebra and every topic after it. Exponents still use the centered rings. */
export function splitRings(level: number): boolean {
  return Number.isFinite(level) && level >= 3;
}

export interface SideCluster {
  x: number;
  y: number;
}

export interface SideRingLayout {
  left: SideCluster;
  right: SideCluster;
  /** Outermost ring radius. */
  reach: number;
  /** Heat may extend this far past the outer ring and still miss the middle. */
  halo: number;
}

/**
 * Two small clusters, one on each side. The middle lane stays empty
 * so the problem and the answer sit in clear space.
 */
/** Center of the open playfield. A phone keypad covers the bottom, so the ring sits above it. */
function dockedCenterY(height: number): number | null {
  if (typeof document === "undefined") return null;
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--keypad-h");
  const dock = Number.parseFloat(raw);
  if (!Number.isFinite(dock) || dock <= 0) return null;
  return Math.max(height * 0.2, (height - dock) * 0.5);
}

/** Beam height for the pre-algebra scale. The pans hang well below the beam, so the beam sits in the top third, above the answer. */
function balanceCenterY(height: number): number {
  const docked = dockedCenterY(height);
  if (docked === null) return height * 0.3;
  return Math.max(height * 0.14, docked * 0.58);
}

export function sideRingLayout(width: number, height: number): SideRingLayout {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const lane = w * 0.17;
  const edge = 18;
  const halo = Math.min(36, Math.max(8, w * 0.03));
  const room = Math.max(16, (w * 0.5 - lane - halo - edge) / 2);
  const reach = Math.min(w * 0.15, h * 0.26, room);
  const y = h * 0.5;
  const left = w * 0.5 - lane - halo - reach;
  return {
    left: { x: left, y },
    right: { x: w - left, y },
    reach,
    halo,
  };
}

/** Tilt of one gyro ring. It stays an ellipse, never a flat disk and never a line. */
export function gyroTilt(index: number, phase: number): number {
  const wobble = Math.sin(phase + index * 1.17) * 0.28;
  const tilt = 0.48 + index * 0.2 + wobble;
  if (tilt < 0.22) return 0.22;
  if (tilt > 1.35) return 1.35;
  return tilt;
}

export function ringRadii(r1: number, bound: number, fourthIn: number, fifthIn: number): RingRadii {
  const limit = Math.max(0, bound) * 0.4;
  const inner = Math.min(Math.max(0, r1), limit);
  const span = limit - inner;
  const fourth = Math.min(1, Math.max(0, fourthIn));
  const fifth = Math.min(1, Math.max(0, fifthIn));
  const progress = Math.min(1, fourth * 0.5 + fifth * 0.5);
  const at = (start: number, end: number) => inner + span * (start + (end - start) * progress);
  return {
    r1: inner,
    r2: at(0.5, 0.25),
    r3: at(1, 0.5),
    r4: at(1, 0.75),
    r5: inner + span,
  };
}

/**
 * Ring stages are counted in steady right answers, after the rings have appeared.
 * On medium the first ring takes fourteen answers to turn white. The wave
 * finishes at twenty-four, the glow at thirty-four. The third ring is still
 * forty-two, and the later rings are unchanged.
 */
export function ringStage(steady: number, scale = momentumScale): RingStage {
  const whiteEnd = MEDIUM_GATES.white * scale;
  const teethEnd = MEDIUM_GATES.teeth * scale;
  const glowStart = MEDIUM_GATES.glowStart * scale;
  const glowEnd = MEDIUM_GATES.glow * scale;
  const shapesEnd = MEDIUM_GATES.shapes * scale;
  return {
    white: ramp(steady, 0, whiteEnd),
    teeth: ramp(steady, whiteEnd, teethEnd),
    glow: ramp(steady, glowStart, glowEnd),
    shapes: ramp(steady, glowEnd, shapesEnd),
    surge: steady >= MEDIUM_GATES.surge * scale,
    third: steady >= MEDIUM_GATES.third * scale,
    fourth: steady >= MEDIUM_GATES.fourth * scale,
    fifth: steady >= MEDIUM_GATES.fifth * scale,
  };
}

export interface RingBeyond {
  /** Fractal detail on the fifth ring. Grows with the level, capped at 3. */
  depth: number;
  /** Completed levels after the fifth. One per 42 steady answers. Unbounded. */
  rings: number;
  /** 0..1 fade of the next level. */
  into: number;
  /** How many 42-answer spans have passed since the fifth ring. Unbounded. */
  steps: number;
}

/**
 * The fifth ring is not the end. Every further span of 42 steady answers
 * (the same gap as third → fourth → fifth) advances the logical level.
 * Gates at 42, 84, and 126 do not move. Drawing caps at eight rings.
 */
export function pinSteadyPreview(): void {
  steadyPinned = true;
}

export function ringBeyond(steady: number, scale = momentumScale): RingBeyond {
  const fifthAt = MEDIUM_GATES.fifth * scale;
  const span = (MEDIUM_GATES.fifth - MEDIUM_GATES.fourth) * scale;
  if (!Number.isFinite(steady) || steady <= fifthAt || !(span > 0)) {
    return { depth: 0, rings: 0, into: 0, steps: 0 };
  }
  const steps = (steady - fifthAt) / span;
  const whole = Math.floor(steps);
  return {
    depth: Math.min(3, steps),
    rings: whole,
    into: steps - whole,
    steps,
  };
}

/** Same contract as ringBeyond. Later drawing must not invent a second meaning. */
export function ringEvolution(steady: number, scale = momentumScale): RingBeyond {
  return ringBeyond(steady, scale);
}

const DETAIL_RINGS = 8;
const THIN_RINGS = 24;
const DETAIL_T = [0.25, 0.5, 0.75, 0.125, 0.375, 0.625, 0.875, 0.08];

export interface RingContribution {
  /** 0 is a detailed ring, 1 is a thin compressed ring, 2 is the shared fractal band. */
  mode: 0 | 1 | 2;
  /** Distance from the fourth ring toward the fifth. */
  t: number;
}

function vanDerCorput(index: number): number {
  let n = Math.max(0, index);
  let result = 0;
  let weight = 0.5;
  while (n > 0 && weight > 1e-8) {
    if (n % 2) result += weight;
    n = Math.floor(n / 2);
    weight *= 0.5;
  }
  return result;
}

/**
 * Where one logical level after the fifth ring would sit.
 * The painter does not pack these into the gap anymore. ringPicture draws
 * at most eight rings, then morphs them. This contract stays so the level
 * count can keep climbing without adding strokes.
 */
export function ringContribution(level: number, total: number): RingContribution {
  if (!Number.isFinite(level) || !Number.isFinite(total)) return { mode: 2, t: 0.5 };
  const safeLevel = Math.max(0, Math.floor(level));
  const safeTotal = Math.max(safeLevel + 1, Math.floor(total));
  if (safeLevel < DETAIL_RINGS) return { mode: 0, t: DETAIL_T[safeLevel] };
  const overflowIndex = safeLevel - DETAIL_RINGS;
  const overflow = Math.max(0, safeTotal - DETAIL_RINGS);
  const collapsed = Math.max(0, overflow - THIN_RINGS);
  const t = 0.06 + vanDerCorput(overflowIndex + 1) * 0.88;
  if (overflowIndex < collapsed) return { mode: 2, t };
  return { mode: 1, t };
}

/** Drawn rings. The logical level in ringBeyond is not capped. */
export const RING_SLOT_CAP = 8;

const KOCH_BASE = 8;
const KOCH_LEVELS = 4;
/** Vertices of every Koch triangle, including levels that are still fading in. */
const KOCH_POINTS = KOCH_BASE * (1 + 2 + 4 + 8) * 3;
const APOLLO_CIRCLES = 36;
const APOLLO_TIERS = 3;
/** A helix needs a dense sample or the spring reads as a polygon. */
const TORUS_SAMPLES = 480;
const SPIRO_SAMPLES = 360;
/**
 * Samples for slots 0 through 7. The outer slots reach the screen, so they
 * take more of the budget. The sum matches the previous 8 by 72 allotment.
 */
const MORPH_SLOT_POINTS = [40, 40, 40, 40, 48, 72, 136, 160];
/** One pass over every slot. A second Reuleaux stroke can land on each of them. */
const MORPH_STROKES = MORPH_SLOT_POINTS.reduce((sum, count) => sum + count, 0);

/**
 * Samples the painter may spend, at every momentum including 2000 and 1e6.
 * Koch depth, bubble tiers, and spirograph loops change. This number does not.
 */
export const RING_DRAW_BUDGET =
  KOCH_POINTS + APOLLO_CIRCLES + TORUS_SAMPLES + SPIRO_SAMPLES + MORPH_STROKES * 2;

export type RingMorphKind = "reuleaux" | "squircle" | "hypocycloid" | "lissajous";

export interface RingMorph {
  slot: number;
  family: number;
  kind: RingMorphKind;
  /** 0 is the previous form. 1 is this family. */
  amount: number;
  /** Differs by family and slot, so a later cycle is not a copy. */
  seed: number;
  /** Cusps, sides, or a packed Lissajous pair. Stays small. */
  shape: number;
}

export interface RingPicture {
  /** Rings with a stroke, from 1 to 8. */
  drawn: number;
  budget: number;
  koch: { on: boolean; levels: number; points: number };
  apollo: { on: boolean; circles: number; tiers: number };
  torus: { on: boolean; samples: number };
  spiro: { on: boolean; samples: number; loops: number };
  morphs: RingMorph[];
}

const MORPH_KINDS: readonly RingMorphKind[] = ["reuleaux", "squircle", "hypocycloid", "lissajous"];

function morphSeedInt(family: number, slot: number): number {
  let x = Math.imul(family + 1, 374761393) ^ Math.imul(slot + 1, 668265263);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return x >>> 0;
}

function morphSpec(family: number, slot: number): { kind: RingMorphKind; shape: number; seed: number } {
  const seed = morphSeedInt(family, slot);
  if (family <= 0) return { kind: "reuleaux", shape: 3, seed };
  if (family === 1) return { kind: "squircle", shape: 4, seed };
  if (family === 2) return { kind: "hypocycloid", shape: 5, seed };
  if (family === 3) return { kind: "lissajous", shape: 32, seed };
  const kind = MORPH_KINDS[morphSeedInt(family, 17) % MORPH_KINDS.length];
  if (kind === "squircle") return { kind, shape: 4, seed };
  if (kind === "hypocycloid") return { kind, shape: 5 + (family % 5), seed };
  if (kind === "lissajous") return { kind, shape: (2 + (family % 5)) * 10 + (3 + (slot % 4)), seed };
  return { kind, shape: 3, seed };
}

function kochLevels(steps: number): number {
  if (!(steps > 0)) return 1;
  if (steps >= 1) return KOCH_LEVELS;
  return Math.min(KOCH_LEVELS, 1 + Math.floor(steps * KOCH_LEVELS));
}

function apolloTiers(steps: number): number {
  if (steps < 1) return 0;
  return Math.min(APOLLO_TIERS, 1 + Math.floor(steps - 1));
}

function spiroLoops(steps: number): number {
  if (steps < 3) return 0;
  return 3 + (Math.floor(steps - 3) % 8);
}

/**
 * What the rings draw at this momentum.
 * 126 Koch, 168 Apollonian, 210 torus, 252 spirograph.
 * From 294 on, one inner ring morphs every 42. No ninth ring.
 */
export function ringPicture(steady: number, scale = momentumScale): RingPicture {
  const stage = ringStage(steady, scale);
  const steps = ringBeyond(steady, scale).steps;
  let drawn = 1;
  if (steady >= MEDIUM_GATES.glowStart * scale) drawn = 2;
  if (stage.third) drawn = 3;
  if (stage.fourth) drawn = 4;
  if (stage.fifth) drawn = 5;
  if (steps >= 1) drawn = 6;
  if (steps >= 2) drawn = 7;
  if (steps >= 3) drawn = 8;
  const morphs: RingMorph[] = [];
  const clock = steps - 4;
  if (clock >= 0) {
    const completed = Math.floor(clock);
    const frac = clock - completed;
    for (let slot = 0; slot < RING_SLOT_CAP; slot += 1) {
      const mod = ((completed - slot) % RING_SLOT_CAP + RING_SLOT_CAP) % RING_SLOT_CAP;
      const index = completed - mod;
      if (index < 0) continue;
      const spec = morphSpec(Math.floor(index / RING_SLOT_CAP), slot);
      morphs.push({
        slot,
        family: Math.floor(index / RING_SLOT_CAP),
        kind: spec.kind,
        amount: index < completed ? 1 : frac,
        seed: spec.seed,
        shape: spec.shape,
      });
    }
  }
  return {
    drawn,
    budget: RING_DRAW_BUDGET,
    koch: { on: stage.fifth, levels: stage.fifth ? kochLevels(steps) : 0, points: KOCH_POINTS },
    apollo: { on: steps >= 1, circles: steps >= 1 ? APOLLO_CIRCLES : 0, tiers: apolloTiers(steps) },
    torus: { on: steps >= 2, samples: steps >= 2 ? TORUS_SAMPLES : 0 },
    spiro: { on: steps >= 3, samples: steps >= 3 ? SPIRO_SAMPLES : 0, loops: spiroLoops(steps) },
    morphs,
  };
}

export function stepThird(third: number, hold: number, ready: boolean, dt: number): ThirdStep {
  if (dt <= 0) return { third, hold };
  const nextHold = ready ? hold + dt : hold * Math.exp(-dt / 5);
  const want = nextHold >= 4.2 ? 1 : 0;
  const tau = want ? 9.6 : 2.6;
  return {
    third: third + (want - third) * (1 - Math.exp(-dt / tau)),
    hold: nextHold,
  };
}

type V3 = [number, number, number];

type Wireframe = { verts: V3[]; edges: [number, number][] };

/** Edge length is the shortest positive pair distance, so the mesh stays edges only. */
function meshFrom(verts: V3[]): Wireframe {
  let nearest = Number.POSITIVE_INFINITY;
  for (let i = 0; i < verts.length; i += 1) {
    for (let j = i + 1; j < verts.length; j += 1) {
      const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2]);
      if (d > 1e-6 && d < nearest) nearest = d;
    }
  }
  const edges: [number, number][] = [];
  const limit = nearest * 1.04;
  for (let i = 0; i < verts.length; i += 1) {
    for (let j = i + 1; j < verts.length; j += 1) {
      const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2]);
      if (d <= limit) edges.push([i, j]);
    }
  }
  return { verts, edges };
}

function signedAxes(x: number, y: number, z: number): V3[] {
  const xs = x === 0 ? [0] : [x, -x];
  const ys = y === 0 ? [0] : [y, -y];
  const zs = z === 0 ? [0] : [z, -z];
  const out: V3[] = [];
  for (const sx of xs) {
    for (const sy of ys) {
      for (const sz of zs) out.push([sx, sy, sz]);
    }
  }
  return out;
}

const PHI = (1 + Math.sqrt(5)) / 2;
const ICOSAHEDRON = meshFrom([
  ...signedAxes(0, 1, PHI),
  ...signedAxes(1, PHI, 0),
  ...signedAxes(PHI, 0, 1),
]);
const DODECAHEDRON = meshFrom([
  ...signedAxes(1, 1, 1),
  ...signedAxes(0, 1 / PHI, PHI),
  ...signedAxes(1 / PHI, PHI, 0),
  ...signedAxes(PHI, 0, 1 / PHI),
]);

const WIREFRAMES: Wireframe[] = [
  {
    verts: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
    edges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]],
  },
  {
    verts: [[1, -0.45, 1], [1, -0.45, -1], [-1, -0.45, -1], [-1, -0.45, 1], [0, 1.15, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4]],
  },
  {
    verts: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    edges: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]],
  },
  {
    verts: [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]],
    edges: [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]],
  },
];

export function stopGraphics(): void {
  current?.stop();
  current = null;
}

function prefersStill(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function phoneCanvas(): boolean {
  return window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches;
}

/** A 3x phone bitmap is about nine times the desktop frame, so the drawings miss their frames. */
function bitmapRatio(): number {
  const native = window.devicePixelRatio || 1;
  return phoneCanvas() ? 1 : Math.min(native, 3);
}

const quietShadows = new WeakSet<CanvasRenderingContext2D>();

function mutePhoneShadows(ctx: CanvasRenderingContext2D): void {
  if (!phoneCanvas() || quietShadows.has(ctx)) return;
  quietShadows.add(ctx);
  try {
    Object.defineProperty(ctx, "shadowBlur", {
      configurable: true,
      get: () => 0,
      set: () => {},
    });
  } catch {
    quietShadows.delete(ctx);
  }
}

function prepareBitmap(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null {
  const ratio = bitmapRatio();
  const bitmapW = Math.floor(Math.max(1, width) * ratio);
  const bitmapH = Math.floor(Math.max(1, height) * ratio);
  if (canvas.width !== bitmapW || canvas.height !== bitmapH) {
    canvas.width = bitmapW;
    canvas.height = bitmapH;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  mutePhoneShadows(ctx);
  return ctx;
}

/** True once the one-shot intro has reached its final frame. */
function settled(time: number): boolean {
  return time >= SETTLE - 0.0001;
}

/** 0 to 1 over `seconds`, then held at 1. The settled frame is always complete. */
function intro(time: number, seconds: number): number {
  if (settled(time)) return 1;
  if (time <= 0) return 0;
  return Math.min(1, time / seconds);
}

function live(
  host: HTMLElement,
  className: string,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => void,
): void {
  stopGraphics();
  const canvas = document.createElement("canvas");
  canvas.className = className;
  host.append(canvas);
  const reduce = prefersStill();
  let frame = 0;
  let stopped = false;
  let painting = false;
  const started = performance.now();
  const paint = (time: number) => {
    if (!canvas.isConnected || painting) return;
    painting = true;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    try {
      const ctx = prepareBitmap(canvas, width, height);
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      draw(ctx, width, height, time);
    } finally {
      painting = false;
    }
  };
  const tick = (now: number) => {
    if (stopped || !canvas.isConnected) return;
    if (document.hidden) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const elapsed = (now - started) / 1000;
    paint(Math.min(SETTLE, elapsed));
    if (elapsed >= SETTLE) {
      stopped = true;
      canvas.dataset.settled = "1";
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  if (reduce) {
    paint(SETTLE);
    stopped = true;
    canvas.dataset.settled = "1";
  } else frame = requestAnimationFrame(tick);
  const watch = new ResizeObserver(() => {
    if (stopped) paint(SETTLE);
  });
  watch.observe(canvas);
  const scroll = document.querySelector("#scroll");
  if (scroll instanceof HTMLElement) watch.observe(scroll);
  current = {
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
    },
  };
}

const NAMED_RAYS: Record<string, number> = {
  "π/6": 30,
  "π/4": 45,
  "π/3": 60,
  "π/2": 90,
  "π": 180,
  "3π/2": 270,
  "2π": 360,
};

/** Aim a unit-circle ray from its label so a degree answer is not stored on the spec. */
export function rayDegrees(label: string | undefined, degrees: number | undefined): number {
  if (label !== undefined && Object.prototype.hasOwnProperty.call(NAMED_RAYS, label)) {
    return NAMED_RAYS[label] ?? degrees ?? 0;
  }
  return degrees ?? 0;
}

export function curveY(points: readonly Pt[], x: number): number | undefined {
  if (points.length === 0) return undefined;
  for (let i = 0; i < points.length - 1; i += 1) {
    const left = points[i];
    const right = points[i + 1];
    const span = right.x - left.x;
    if (span === 0) continue;
    const t = (x - left.x) / span;
    if (t >= -1e-6 && t <= 1 + 1e-6) {
      const clamped = Math.min(1, Math.max(0, t));
      return left.y + (right.y - left.y) * clamped;
    }
  }
  let nearest = points[0];
  let best = Math.abs(points[0].x - x);
  for (const point of points) {
    const gap = Math.abs(point.x - x);
    if (gap < best) {
      best = gap;
      nearest = point;
    }
  }
  return nearest.y;
}

function axisCrossings(points: readonly Pt[]): Pt[] {
  const found: Pt[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const left = points[i];
    const right = points[i + 1];
    if (!Number.isFinite(left.y) || !Number.isFinite(right.y) || left.y * right.y > 0) continue;
    const denom = Math.abs(left.y) + Math.abs(right.y);
    const t = denom === 0 ? 0 : Math.abs(left.y) / denom;
    found.push({ x: left.x + (right.x - left.x) * t, y: 0 });
  }
  return found;
}

function bounds(points: readonly Pt[]): Bounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  if (!Number.isFinite(minX)) return { minX: -1, maxX: 1, minY: -1, maxY: 1 };
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const padX = (spanX || Math.max(spanY, 1)) * 0.1;
  const padY = (spanY || Math.max(spanX, 1)) * 0.1;
  return { minX: minX - padX, maxX: maxX + padX, minY: minY - padY, maxY: maxY + padY };
}

interface Quad {
  a: number;
  b: number;
  c: number;
}

/** Least squares y = ax² + bx + c. The stored samples are a coarse polyline. */
function fitQuadratic(points: readonly Pt[]): Quad | null {
  let n = 0;
  let sumX = 0;
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    n += 1;
    sumX += point.x;
  }
  if (n < 3) return null;
  const origin = sumX / n;
  let u2 = 0;
  let u3 = 0;
  let u4 = 0;
  let y0 = 0;
  let y1 = 0;
  let y2 = 0;
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    const u = point.x - origin;
    const uu = u * u;
    u2 += uu;
    u3 += uu * u;
    u4 += uu * uu;
    y0 += point.y;
    y1 += point.y * u;
    y2 += point.y * uu;
  }
  const rows = [
    [u4, u3, u2, y2],
    [u3, u2, 0, y1],
    [u2, 0, n, y0],
  ];
  for (let col = 0; col < 3; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < 3; row += 1) {
      if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
    }
    if (Math.abs(rows[pivot][col]) < 1e-8) return null;
    if (pivot !== col) {
      const swap = rows[col];
      rows[col] = rows[pivot];
      rows[pivot] = swap;
    }
    const scale = rows[col][col];
    for (let k = col; k < 4; k += 1) rows[col][k] /= scale;
    for (let row = 0; row < 3; row += 1) {
      if (row === col) continue;
      const factor = rows[row][col];
      for (let k = col; k < 4; k += 1) rows[row][k] -= factor * rows[col][k];
    }
  }
  const lead = rows[0][3];
  const tilt = rows[1][3];
  const lift = rows[2][3];
  const quad = {
    a: lead,
    b: tilt - 2 * lead * origin,
    c: lead * origin * origin - tilt * origin + lift,
  };
  if (![quad.a, quad.b, quad.c].every(Number.isFinite) || Math.abs(quad.a) < 1e-6) return null;
  return quad;
}

function quadY(quad: Quad, x: number): number {
  return quad.a * x * x + quad.b * x + quad.c;
}

/** Exact parabolic arc from x0 to x1. A quadratic Bezier is a parabola. */
export function parabolaArc(a: number, b: number, c: number, x0: number, x1: number): [Pt, Pt, Pt] {
  const y = (x: number) => a * x * x + b * x + c;
  const y0 = y(x0);
  const y1 = y(x1);
  const mid = (x0 + x1) / 2;
  return [
    { x: x0, y: y0 },
    { x: mid, y: 2 * y(mid) - 0.5 * (y0 + y1) },
    { x: x1, y: y1 },
  ];
}

function quadraticVertex(quad: Quad): Pt {
  const x = -quad.b / (2 * quad.a);
  return { x, y: quad.a * x * x + quad.b * x + quad.c };
}

function quadraticRoots(quad: Quad): Pt[] {
  const disc = quad.b * quad.b - 4 * quad.a * quad.c;
  if (disc < 0) return [];
  const root = Math.sqrt(disc);
  const denom = 2 * quad.a;
  const left = (-quad.b - root) / denom;
  const right = (-quad.b + root) / denom;
  if (Math.abs(left - right) < 1e-6) return [{ x: left, y: 0 }];
  return left < right
    ? [{ x: left, y: 0 }, { x: right, y: 0 }]
    : [{ x: right, y: 0 }, { x: left, y: 0 }];
}

function frameAround(xs: readonly number[], vertexY: number): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  const gap = Math.max(maxX - minX, 3);
  const padX = gap * 0.42;
  minX -= padX;
  maxX += padX;
  let minY = Math.min(vertexY, 0);
  let maxY = Math.max(vertexY, 0);
  const ySpan = Math.max(maxY - minY, gap * 0.45);
  const padY = ySpan * 0.18;
  return { minX, maxX, minY: minY - padY, maxY: maxY + padY };
}

function parabolaVertex(points: readonly Pt[]): Pt {
  const mid = points[Math.floor(points.length / 2)] ?? points[0];
  const openUp = mid.y <= ((points[0]?.y ?? 0) + (points[points.length - 1]?.y ?? 0)) / 2;
  let vertex = points[0];
  for (const point of points) {
    if (openUp ? point.y < vertex.y : point.y > vertex.y) vertex = point;
  }
  return vertex;
}

/** Roots and the vertex, with room around them. The sampled arms run far off
 *  and would pinch those roots together. */
export function parabolaBounds(points: readonly Pt[]): { minX: number; maxX: number; minY: number; maxY: number } {
  if (points.length === 0) return { minX: -1, maxX: 1, minY: -1, maxY: 1 };
  const quad = fitQuadratic(points);
  if (quad) {
    const vertex = quadraticVertex(quad);
    const roots = quadraticRoots(quad);
    const xs = roots.length > 0 ? roots.map((point) => point.x) : [vertex.x];
    xs.push(vertex.x);
    return frameAround(xs, vertex.y);
  }
  const vertex = parabolaVertex(points);
  const xs = axisCrossings(points).map((point) => point.x);
  xs.push(vertex.x);
  return frameAround(xs, vertex.y);
}

/** Dense samples of the fitted parabola. The stored points are a few straight chords. */
export function smoothParabola(points: readonly Pt[], steps = 200): Pt[] | null {
  const quad = fitQuadratic(points);
  if (!quad) return null;
  const box = parabolaBounds(points);
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = box.minX + ((box.maxX - box.minX) * i) / steps;
    out.push({ x, y: quad.a * x * x + quad.b * x + quad.c });
  }
  return out;
}

/** The open band between the question and the answer line. Data padding is separate (~10%). */
function plotFrame(width: number, height: number): { left: number; right: number; top: number; bottom: number } {
  let top = Math.max(18, height * 0.05);
  let bottom = Math.max(18, height * 0.05);
  const canvas = document.querySelector("canvas.live-canvas");
  if (canvas instanceof HTMLElement) {
    const rect = canvas.getBoundingClientRect();
    const question = document.querySelector("#scroll .log");
    if (question instanceof HTMLElement) {
      const box = question.getBoundingClientRect();
      if (box.height > 4 && box.bottom > rect.top) top = Math.max(top, box.bottom - rect.top + 12);
    }
    const composer = document.querySelector("#composer");
    if (composer instanceof HTMLElement) {
      const box = composer.getBoundingClientRect();
      if (box.height > 4 && box.top < rect.bottom) bottom = Math.max(bottom, rect.bottom - box.top + 12);
    }
  }
  if (top + bottom > height * 0.78) {
    top = height * 0.2;
    bottom = height * 0.12;
  }
  const side = Math.max(24, Math.min(64, width * 0.06));
  return { left: side, right: side, top, bottom };
}

function mapper(box: Bounds, width: number, height: number): (point: Pt) => Pt {
  const frame = plotFrame(width, height);
  const innerW = Math.max(1, width - frame.left - frame.right);
  const innerH = Math.max(1, height - frame.top - frame.bottom);
  return (point) => ({
    x: frame.left + ((point.x - box.minX) / (box.maxX - box.minX)) * innerW,
    y: frame.top + ((box.maxY - point.y) / (box.maxY - box.minY)) * innerH,
  });
}

/** One data unit is the same number of pixels on both axes, and the figure stays on screen. */
function equalMapper(box: Bounds, width: number, height: number): (point: Pt) => Pt {
  const frame = plotFrame(width, height);
  const innerW = Math.max(1, width - frame.left - frame.right);
  const innerH = Math.max(1, height - frame.top - frame.bottom);
  const dataW = Math.max(1e-6, box.maxX - box.minX);
  const dataH = Math.max(1e-6, box.maxY - box.minY);
  const scale = Math.min(innerW / dataW, innerH / dataH);
  const originX = frame.left + (innerW - dataW * scale) / 2;
  const originY = frame.top + (innerH - dataH * scale) / 2;
  return (point) => ({
    x: originX + (point.x - box.minX) * scale,
    y: originY + (box.maxY - point.y) * scale,
  });
}

function axes(ctx: CanvasRenderingContext2D, map: (point: Pt) => Pt, box: Bounds, width: number, height: number): void {
  const frame = plotFrame(width, height);
  const yTop = frame.top;
  const yBottom = height - frame.bottom;
  ctx.save();
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  if (box.minX <= 0 && box.maxX >= 0) {
    const x = map({ x: 0, y: 0 }).x;
    ctx.moveTo(x, yTop);
    ctx.lineTo(x, yBottom);
  }
  if (box.minY <= 0 && box.maxY >= 0) {
    const y = map({ x: 0, y: 0 }).y;
    if (y >= yTop && y <= yBottom) {
      ctx.moveTo(frame.left, y);
      ctx.lineTo(width - frame.right, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function strokeParabola(
  ctx: CanvasRenderingContext2D,
  quad: Quad,
  x0: number,
  x1: number,
  map: (point: Pt) => Pt,
): void {
  if (!(x1 > x0)) return;
  const pieces = 48;
  ctx.beginPath();
  for (let i = 0; i < pieces; i += 1) {
    const from = x0 + ((x1 - x0) * i) / pieces;
    const to = x0 + ((x1 - x0) * (i + 1)) / pieces;
    const [p0, control, p2] = parabolaArc(quad.a, quad.b, quad.c, from, to);
    const start = map(p0);
    const handle = map(control);
    const end = map(p2);
    if (i === 0) ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(handle.x, handle.y, end.x, end.y);
  }
  ctx.stroke();
}

function strokePartial(ctx: CanvasRenderingContext2D, pts: readonly Pt[], portion: number): void {
  if (pts.length < 2 || portion <= 0) return;
  const scaled = Math.min(1, portion) * (pts.length - 1);
  const last = Math.min(pts.length - 1, Math.floor(scaled));
  const frac = scaled - Math.floor(scaled);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= last; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  if (last < pts.length - 1) {
    const from = pts[last];
    const to = pts[last + 1];
    ctx.lineTo(from.x + (to.x - from.x) * frac, from.y + (to.y - from.y) * frac);
  }
  ctx.stroke();
}

function along(pts: readonly Pt[], unit: number): Pt {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return pts[0];
  const wrapped = unit >= 1 ? 1 : ((unit % 1) + 1) % 1;
  const scaled = wrapped * (pts.length - 1);
  const index = Math.min(pts.length - 2, Math.floor(scaled));
  const frac = wrapped >= 1 ? 1 : scaled - index;
  const from = pts[index];
  const to = pts[index + 1];
  return { x: from.x + (to.x - from.x) * frac, y: from.y + (to.y - from.y) * frac };
}

function closestUnit(pts: readonly Pt[], target: Pt): number {
  if (pts.length < 2) return 0;
  let best = 0;
  let bestDist = Infinity;
  const steps = (pts.length - 1) * 4;
  for (let i = 0; i <= steps; i += 1) {
    const unit = i / steps;
    const point = along(pts, unit);
    const dist = (point.x - target.x) ** 2 + (point.y - target.y) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = unit;
    }
  }
  return best;
}

function dot(ctx: CanvasRenderingContext2D, point: Pt, color: string, radius: number): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(point.x, point.y, Math.max(1.6, radius), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function positive(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function readingSize(width: number): number {
  if (phoneCanvas()) return Math.max(22, Math.min(30, Math.round(width * 0.058)));
  return Math.max(16, Math.min(22, Math.round(width * 0.02)));
}

function canvasCss(ctx: CanvasRenderingContext2D): { width: number; height: number } {
  const rect = ctx.canvas.getBoundingClientRect();
  return { width: Math.max(1, rect.width), height: Math.max(1, rect.height) };
}

/** Roots and arithmetic keep the paper labels. Later topics use platinum. */
function laterInk(): boolean {
  const play = document.body.dataset.play;
  return Boolean(play && play !== "roots");
}

const PLATINUM = "#d2dbe6";

function labelFade(ctx: CanvasRenderingContext2D, text: string, size: number): { px: number; fadeX: number; fadeY: number } {
  const px = Math.max(16, Math.round(size));
  ctx.save();
  ctx.font = `600 ${px}px ${SANS}`;
  const textWidth = ctx.measureText(text).width;
  ctx.restore();
  return { px, fadeX: textWidth / 2 + px * 1.05, fadeY: px * 0.95 };
}

function tag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size = 16, color = PAPER): void {
  if (!text) return;
  const { px, fadeX, fadeY } = labelFade(ctx, text, size);
  const platinum = laterInk() && color === PAPER;
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.font = `600 ${px}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(fadeX, fadeY);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, "rgba(0, 0, 0, 0.58)");
  glow.addColorStop(0.22, "rgba(0, 0, 0, 0.36)");
  glow.addColorStop(0.5, "rgba(0, 0, 0, 0.16)");
  glow.addColorStop(0.78, "rgba(0, 0, 0, 0.05)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  if (platinum) {
    ctx.lineWidth = Math.max(3, px * 0.08);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.92)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = PLATINUM;
    ctx.fillText(text, x, y);
  } else {
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.92)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

/** Place a label off the stroke, on the side facing away from `avoid`, clear of the glyph. */
function placeLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  at: Pt,
  direction: Pt,
  avoid: Pt,
  size: number,
): Pt {
  const px = Math.max(16, Math.round(size));
  ctx.save();
  ctx.font = `600 ${px}px ${SANS}`;
  const textWidth = ctx.measureText(text).width;
  ctx.restore();
  const len = Math.hypot(direction.x, direction.y) || 1;
  let nx = -direction.y / len;
  let ny = direction.x / len;
  if (nx * (avoid.x - at.x) + ny * (avoid.y - at.y) > 0) {
    nx = -nx;
    ny = -ny;
  }
  const reach = Math.abs(nx) * (textWidth / 2 + 8) + Math.abs(ny) * (px / 2 + 6) + 14;
  const view = canvasCss(ctx);
  const fit = (spot: Pt): Pt => ({
    x: Math.min(view.width - textWidth / 2 - 4, Math.max(textWidth / 2 + 4, spot.x)),
    y: Math.min(view.height - px / 2 - 4, Math.max(px / 2 + 4, spot.y)),
  });
  const outward = fit({ x: at.x + nx * reach, y: at.y + ny * reach });
  const cleared = (outward.x - at.x) * nx + (outward.y - at.y) * ny;
  if (cleared >= 8) return outward;
  return fit({ x: at.x - nx * reach, y: at.y - ny * reach });
}

function caption(_ctx: CanvasRenderingContext2D, _text: string | undefined): void {
  // The question is the caption. A mono corner label sat on top of the scene.
}

function drawLimit(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "plot" }>,
): void {
  const holeX = spec.pins?.[0]?.x ?? 0;
  const samples = spec.points.filter((point) => Math.abs(point.x - holeX) > 0.2);
  const left = samples.filter((point) => point.x < holeX);
  const right = samples.filter((point) => point.x > holeX);
  const anchor = left[left.length - 1] ?? right[0] ?? { x: holeX, y: holeX };
  const intercept = anchor.y - anchor.x;
  const hole = { x: holeX, y: holeX + intercept };
  const box = bounds([...samples, hole, { x: holeX, y: 0 }]);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  const reveal = intro(time, 0.65);
  ctx.save();
  ctx.strokeStyle = BLUE;
  ctx.lineWidth = 3.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.shadowColor = BLUE;
  ctx.shadowBlur = 16;
  strokePartial(ctx, left.map(map), reveal);
  strokePartial(ctx, right.map(map), reveal);
  ctx.restore();
  const approach = beat(time, 0.55, 1.05);
  const gap = 0.42;
  const travel = (fromX: number, toX: number) => {
    const x = fromX + (toX - fromX) * approach;
    dot(ctx, map({ x, y: x + intercept }), GOLD, 7);
  };
  if (left[0]) travel(left[0].x, holeX - gap);
  const farRight = right[right.length - 1];
  if (farRight) travel(farRight.x, holeX + gap);
  const at = map(hole);
  ctx.save();
  ctx.beginPath();
  ctx.arc(at.x, at.y, 8, 0, Math.PI * 2);
  ctx.fillStyle = "#000";
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = PAPER;
  ctx.stroke();
  ctx.restore();
  const size = readingSize(width);
  const before = map({ x: holeX - 1, y: holeX - 1 + intercept });
  const holeLabel = placeLabel(ctx, "?", at, { x: at.x - before.x, y: at.y - before.y }, { x: at.x, y: at.y + 28 }, size);
  tag(ctx, "?", holeLabel.x, holeLabel.y, size);
  if (approach >= 1) {
    const axis = map({ x: holeX, y: 0 });
    ctx.save();
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = "rgba(232, 238, 246, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(axis.x, axis.y);
    ctx.stroke();
    ctx.restore();
    const axisText = `x = ${holeX}`;
    const axisLabel = placeLabel(ctx, axisText, axis, { x: 1, y: 0 }, at, size);
    tag(ctx, axisText, axisLabel.x, axisLabel.y, size);
  }
}

const AREA_POSITIVE = "rgba(142, 200, 255, 0.34)";
const AREA_NEGATIVE = "rgba(255, 154, 213, 0.34)";

function clipInterval(points: readonly Pt[], from: number, to: number): Pt[] {
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const ordered = points
    .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))
    .slice()
    .sort((left, right) => left.x - right.x);
  const out: Pt[] = [];
  const at = (left: Pt, right: Pt, x: number): Pt => {
    const span = right.x - left.x;
    const t = span === 0 ? 0 : (x - left.x) / span;
    return { x, y: left.y + (right.y - left.y) * t };
  };
  const push = (point: Pt) => {
    const last = out[out.length - 1];
    if (!last || Math.abs(last.x - point.x) > 1e-6 || Math.abs(last.y - point.y) > 1e-6) out.push(point);
  };
  for (let index = 0; index < ordered.length - 1; index += 1) {
    const left = ordered[index];
    const right = ordered[index + 1];
    if (!left || !right || right.x < lo || left.x > hi) continue;
    push(left.x < lo ? at(left, right, lo) : left);
    push(right.x > hi ? at(left, right, hi) : right);
  }
  return out;
}

/** Signed area down to y = 0, swept from the left bound toward the right. */
function shadeArea(
  ctx: CanvasRenderingContext2D,
  points: readonly Pt[],
  area: { from: number; to: number },
  map: (point: Pt) => Pt,
  reveal: number,
): void {
  const start = Math.min(area.from, area.to);
  const end = Math.max(area.from, area.to);
  const samples = clipInterval(points, start, start + (end - start) * reveal);
  if (samples.length < 2) return;
  ctx.save();
  for (let index = 0; index < samples.length - 1; index += 1) {
    const left = samples[index];
    const right = samples[index + 1];
    if (!left || !right) continue;
    const pieces: [Pt, Pt][] = [];
    if (left.y * right.y < 0) {
      const delta = left.y - right.y;
      const t = delta === 0 ? 0 : left.y / delta;
      const cross = { x: left.x + (right.x - left.x) * t, y: 0 };
      pieces.push([left, cross], [cross, right]);
    } else {
      pieces.push([left, right]);
    }
    for (const [from, to] of pieces) {
      const mid = (from.y + to.y) / 2;
      if (mid === 0) continue;
      const roofA = map(from);
      const roofB = map(to);
      const floorA = map({ x: from.x, y: 0 });
      const floorB = map({ x: to.x, y: 0 });
      ctx.beginPath();
      ctx.moveTo(floorA.x, floorA.y);
      ctx.lineTo(roofA.x, roofA.y);
      ctx.lineTo(roofB.x, roofB.y);
      ctx.lineTo(floorB.x, floorB.y);
      ctx.closePath();
      ctx.fillStyle = mid > 0 ? AREA_POSITIVE : AREA_NEGATIVE;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawAreaBounds(
  ctx: CanvasRenderingContext2D,
  area: { from: number; to: number },
  map: (point: Pt) => Pt,
  box: Bounds,
): void {
  ctx.save();
  ctx.strokeStyle = "rgba(232, 238, 246, 0.8)";
  ctx.lineWidth = 1.25;
  for (const x of [area.from, area.to]) {
    const top = map({ x, y: box.maxY });
    const bottom = map({ x, y: box.minY });
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.stroke();
    const baseline = map({ x, y: 0 });
    tag(ctx, String(x), baseline.x, baseline.y + 28, 18);
  }
  ctx.restore();
}

function drawPlot(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "plot" }>,
  tier: string,
): void {
  if (spec.caption === "limit") {
    drawLimit(ctx, width, height, time, spec);
    return;
  }
  const algebra2 = tier === "algebra-2";
  const exponential = /^y = \d+\^x$/.test(spec.caption ?? "");
  const parabola = algebra2 && !exponential && spec.points.length > 2;
  const quad = parabola ? fitQuadratic(spec.points) : null;
  const curve = quad ? smoothParabola(spec.points) ?? spec.points : spec.points;
  const pins = (spec.pins ?? []).flatMap((pin) => {
    const y = curveY(curve, pin.x);
    return y === undefined ? [] : [{ x: pin.x, y, label: pin.label ?? "?" }];
  });
  const crossings = quad
    ? quadraticRoots(quad).map((point) => ({ ...point, label: "?" }))
    : [];
  const marks = [...(spec.marks ?? []), ...pins, ...crossings];
  const area = spec.area;
  const framed = area
    ? [...spec.points, ...marks, { x: area.from, y: 0 }, { x: area.to, y: 0 }]
    : [...spec.points, ...marks];
  const box = quad ? parabolaBounds(spec.points) : bounds(framed);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  const reveal = intro(time, 1.15);
  if (area && reveal > 0.02) shadeArea(ctx, spec.points, area, map, reveal);
  const pts = curve.map(map);
  ctx.save();
  if (parabola) {
    const frame = plotFrame(width, height);
    ctx.beginPath();
    ctx.rect(frame.left, frame.top, width - frame.left - frame.right, height - frame.top - frame.bottom);
    ctx.clip();
  }
  ctx.lineWidth = 3.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = algebra2 ? GOLD : tier === "calculus" ? BLUE : LINE;
  ctx.shadowColor = ctx.strokeStyle;
  ctx.shadowBlur = 16;
  if (quad) {
    const xStart = box.minX;
    const xEnd = box.minX + (box.maxX - box.minX) * reveal;
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.shadowBlur = 0;
    strokeParabola(ctx, quad, box.minX, box.maxX, map);
    ctx.restore();
    strokeParabola(ctx, quad, xStart, xEnd, map);
  } else {
    if (algebra2) {
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.shadowBlur = 0;
      strokePartial(ctx, pts, 1);
      ctx.restore();
    }
    strokePartial(ctx, pts, reveal);
  }
  ctx.restore();
  if (tier === "precalculus" && (spec.caption ?? "").startsWith("f(x)") && (spec.marks?.length ?? 0) >= 2) {
    const leftMark = spec.marks?.[0];
    const rightMark = spec.marks?.[1];
    if (leftMark && rightMark) {
      const from = map(leftMark);
      const to = map(rightMark);
      const alongSecant = intro(time, 0.85);
      ctx.save();
      ctx.strokeStyle = RISE_PINK;
      ctx.lineWidth = 4;
      ctx.shadowColor = RISE_PINK;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(from.x - (to.x - from.x) * 0.12 * alongSecant, from.y - (to.y - from.y) * 0.12 * alongSecant);
      ctx.lineTo(from.x + (to.x - from.x) * 1.12 * alongSecant, from.y + (to.y - from.y) * 1.12 * alongSecant);
      ctx.stroke();
      ctx.restore();
    }
  }
  if (pts.length > 1 && !settled(time)) {
    const traveler = quad
      ? map({
          x: box.minX + (box.maxX - box.minX) * reveal * 0.999,
          y: quadY(quad, box.minX + (box.maxX - box.minX) * reveal * 0.999),
        })
      : along(pts, reveal * 0.999);
    const pulse = 7 + Math.sin(time * 3.1) * (tier === "algebra-2" ? 1.2 : 0.4);
    dot(ctx, traveler, GOLD, pulse);
  }
  if (parabola) {
    const vertex = quad ? quadraticVertex(quad) : parabolaVertex(spec.points);
    const mapped = map(vertex);
    const axisTop = map({ x: vertex.x, y: box.maxY });
    const axisBottom = map({ x: vertex.x, y: box.minY });
    ctx.save();
    ctx.strokeStyle = "rgba(255, 210, 122, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.moveTo(axisTop.x, axisTop.y);
    ctx.lineTo(axisBottom.x, axisBottom.y);
    ctx.stroke();
    ctx.restore();
    dot(ctx, mapped, "#fff6dc", 7);
  } else if (algebra2) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 154, 213, 0.75)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 7]);
    for (const mark of marks) {
      const point = map(mark);
      const onX = map({ x: mark.x, y: 0 });
      const onY = map({ x: 0, y: mark.y });
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(onX.x, onX.y);
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(onY.x, onY.y);
      ctx.stroke();
    }
    ctx.restore();
    const curveLabel = /^y = (\d+)\^x$/.exec(spec.caption ?? "");
    if (curveLabel && pts[0]) {
      const x = Math.min(width - 120, pts[0].x + 16);
      const y = Math.max(84, pts[0].y - 36);
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `600 22px ${SANS}`;
      ctx.fillStyle = PAPER;
      const lead = `y = ${curveLabel[1]}`;
      ctx.fillText(lead, x, y);
      const widthOf = ctx.measureText(lead).width;
      ctx.font = `600 15px ${SANS}`;
      ctx.fillStyle = GOLD;
      ctx.fillText("x", x + widthOf + 2, y - 8);
      ctx.restore();
    }
  }
  for (const mark of marks) {
    const point = map(mark);
    const pulse = 7 + (settled(time) ? 0 : Math.sin(time * 3.4) * 0.7);
    dot(ctx, point, PINK, pulse);
    if (mark.label) {
      let dir = { x: 1, y: 0 };
      if (pts.length > 1) {
        let nearest = 0;
        let best = Infinity;
        pts.forEach((sample, index) => {
          const dist = (sample.x - point.x) ** 2 + (sample.y - point.y) ** 2;
          if (dist < best) {
            best = dist;
            nearest = index;
          }
        });
        const before = pts[Math.max(0, nearest - 1)] ?? point;
        const after = pts[Math.min(pts.length - 1, nearest + 1)] ?? point;
        dir = { x: after.x - before.x, y: after.y - before.y };
      }
      const size = readingSize(width);
      const spot = placeLabel(ctx, mark.label, point, dir, { x: point.x, y: point.y + 48 }, size);
      tag(ctx, mark.label, spot.x, spot.y, size);
    }
  }
  if (area) drawAreaBounds(ctx, area, map, box);
  caption(ctx, spec.caption);
}

function beat(time: number, start: number, duration: number): number {
  if (settled(time)) return 1;
  return Math.max(0, Math.min(1, (time - start) / duration));
}

/** One rise/run triangle in the middle of a two-point line, then hold. */
function drawSlopeReminder(
  ctx: CanvasRenderingContext2D,
  time: number,
  spec: Extract<VisualSpec, { kind: "plane" }>,
  map: (point: Pt) => Pt,
): void {
  const segment = spec.segment;
  if (!segment) return;
  const [left, right] = segment;
  if (!left || !right) return;
  const from = map(left);
  const to = map(right);
  const spanX = to.x - from.x;
  const spanY = to.y - from.y;
  const lineT = intro(time, 0.6);
  const start = { x: from.x - spanX * 0.06, y: from.y - spanY * 0.06 };
  const end = { x: to.x + spanX * 0.06, y: to.y + spanY * 0.06 };
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3.4;
  ctx.shadowColor = LINE;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(start.x + (end.x - start.x) * lineT, start.y + (end.y - start.y) * lineT);
  ctx.stroke();
  const runX = right.x - left.x;
  const slope = Math.abs(runX) < 1e-6 ? 0 : (right.y - left.y) / runX;
  const xA = left.x + runX * 0.2;
  const xB = left.x + runX * 0.8;
  const yA = left.y + slope * (xA - left.x);
  const yB = left.y + slope * (xB - left.x);
  const runStart = map({ x: xA, y: yA });
  const runEnd = map({ x: xB, y: yA });
  const riseEnd = map({ x: xB, y: yB });
  const interior = {
    x: (runStart.x + runEnd.x + riseEnd.x) / 3,
    y: (runStart.y + runEnd.y + riseEnd.y) / 3,
  };
  const runT = beat(time, 0.6, 0.4);
  const riseT = beat(time, 1.05, 0.4);
  if (runT > 0) {
    ctx.strokeStyle = RUN_BLUE;
    ctx.lineWidth = 4;
    ctx.shadowColor = RUN_BLUE;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(runStart.x, runStart.y);
    ctx.lineTo(runStart.x + (runEnd.x - runStart.x) * runT, runStart.y + (runEnd.y - runStart.y) * runT);
    ctx.stroke();
  }
  const flat = Math.abs(slope) < 1e-6;
  if (!flat && riseT > 0) {
    ctx.strokeStyle = RISE_PINK;
    ctx.lineWidth = 4;
    ctx.shadowColor = RISE_PINK;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(runEnd.x, runEnd.y);
    ctx.lineTo(runEnd.x + (riseEnd.x - runEnd.x) * riseT, runEnd.y + (riseEnd.y - runEnd.y) * riseT);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  for (const point of spec.points) {
    const mapped = map(point);
    dot(ctx, mapped, GOLD, 7);
  }
  const size = readingSize(canvasCss(ctx).width);
  const lineDir = { x: spanX, y: spanY };
  for (const point of spec.points) {
    if (!point.label) continue;
    const mapped = map(point);
    const spot = placeLabel(ctx, point.label, mapped, lineDir, interior, size);
    tag(ctx, point.label, spot.x, spot.y, size);
  }
  if (runT >= 1) {
    const mid = { x: (runStart.x + runEnd.x) / 2, y: (runStart.y + runEnd.y) / 2 };
    const avoid = flat ? { x: mid.x, y: mid.y + 48 } : interior;
    const spot = placeLabel(ctx, "run", mid, { x: runEnd.x - runStart.x, y: runEnd.y - runStart.y }, avoid, size);
    tag(ctx, "run", spot.x, spot.y, size, RUN_BLUE);
  }
  if (!flat && riseT >= 1) {
    const mid = { x: (runEnd.x + riseEnd.x) / 2, y: (runEnd.y + riseEnd.y) / 2 };
    const spot = placeLabel(ctx, "rise", mid, { x: riseEnd.x - runEnd.x, y: riseEnd.y - runEnd.y }, interior, size);
    tag(ctx, "rise", spot.x, spot.y, size, RISE_PINK);
  }
  ctx.restore();
}

function drawPlane(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "plane" }>,
  tier: string,
): void {
  const extra = spec.segment ? [spec.segment[0], spec.segment[1]] : [];
  const box = bounds([...spec.points, ...extra]);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  if (spec.caption === "two points" && spec.segment) {
    drawSlopeReminder(ctx, time, spec, map);
    return;
  }
  if (spec.segment) {
    const from = map(spec.segment[0]);
    const to = map(spec.segment[1]);
    const reveal = intro(time, 0.9);
    ctx.save();
    ctx.strokeStyle = tier === "precalculus" ? BLUE : LINE;
    ctx.lineWidth = 3.4;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(from.x + (to.x - from.x) * reveal, from.y + (to.y - from.y) * reveal);
    ctx.stroke();
    ctx.restore();
    if (reveal >= 1 && !settled(time)) {
      const unit = 0.5 + 0.5 * Math.sin(time * 1.15);
      dot(ctx, { x: from.x + (to.x - from.x) * unit, y: from.y + (to.y - from.y) * unit }, GOLD, 5);
    }
  }
  spec.points.forEach((point, index) => {
    const appear = settled(time) ? 1 : Math.min(1, Math.max(0, (time - index * 0.22) / 0.35));
    if (appear <= 0) return;
    const mapped = map(point);
    const radius = (tier === "precalculus" && !settled(time) ? 7 + Math.sin(time * 2.5 + index) * 1.2 : 7) * appear;
    dot(ctx, mapped, index % 2 === 0 ? GOLD : PINK, radius);
    if (point.label) {
      const size = readingSize(width);
      const spot = placeLabel(ctx, point.label, mapped, { x: 1, y: 0 }, { x: mapped.x, y: mapped.y + 40 }, size);
      tag(ctx, point.label, spot.x, spot.y, size);
    }
  });
  caption(ctx, spec.caption);
}

function drawTangent(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "tangent" }>,
): void {
  const at = { x: spec.at.x, y: spec.at.y ?? curveY(spec.curve, spec.at.x) ?? 0 };
  const box = bounds([...spec.curve, ...spec.tangent, at]);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  const curve = spec.curve.map(map);
  ctx.save();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.shadowColor = LINE;
  ctx.shadowBlur = 16;
  strokePartial(ctx, curve, intro(time, 0.8));
  ctx.restore();
  const parked = closestUnit(curve, map(at));
  const unit = settled(time) ? parked : parked * Math.min(1, time / 2.2);
  const point = along(curve, unit);
  const index = Math.max(1, Math.min(curve.length - 2, Math.floor(unit * (curve.length - 1))));
  const prev = curve[index - 1];
  const next = curve[Math.min(curve.length - 1, index + 1)];
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const length = Math.hypot(dx, dy) || 1;
  const span = Math.min(width, height) * 0.2;
  if (curve.length > 2) {
    ctx.save();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(point.x - (dx / length) * span, point.y - (dy / length) * span);
    ctx.lineTo(point.x + (dx / length) * span, point.y + (dy / length) * span);
    ctx.stroke();
    ctx.restore();
  }
  dot(ctx, point, GOLD, 7);
  dot(ctx, map(at), PINK, 7);
  caption(ctx, spec.caption);
}

function squareOn(
  ctx: CanvasRenderingContext2D,
  from: Pt,
  to: Pt,
  inside: Pt,
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let px = -dy;
  let py = dx;
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  if (px * (midX - inside.x) + py * (midY - inside.y) < 0) {
    px = -px;
    py = -py;
  }
  const farB = { x: to.x + px, y: to.y + py };
  const farA = { x: from.x + px, y: from.y + py };
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.lineTo(farB.x, farB.y);
  ctx.lineTo(farA.x, farA.y);
  ctx.closePath();
  ctx.fillStyle = "rgba(255, 210, 122, 0.13)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 210, 122, 0.9)";
  ctx.stroke();
}

/**
 * Vertical band for a figure. The legacy band stays when it already clears the
 * question and the keypad. Otherwise the figure moves into the open gap.
 */
export function shapeBand(
  height: number,
  legacyTopRatio: number,
  legacyBottomRatio: number,
  obstacleTop: number,
  obstacleBottom: number,
): { top: number; height: number } {
  const legacyTop = height * legacyTopRatio;
  const legacyBottom = height * legacyBottomRatio;
  const legacyH = Math.max(40, height - legacyTop - legacyBottom);
  if (legacyTop >= obstacleTop - 1 && legacyBottom >= obstacleBottom - 1) {
    return { top: legacyTop, height: legacyH };
  }
  const bottom = Math.max(0, obstacleBottom);
  const top = Math.max(0, Math.min(obstacleTop, height - bottom - 40));
  return { top, height: Math.max(40, height - top - bottom) };
}

/** Question on top, answer and phone keypad below. Both values are insets. */
function shapeObstacles(height: number): { top: number; bottom: number } {
  let top = Math.max(16, height * 0.06);
  let bottom = Math.max(16, height * 0.08);
  const canvas = document.querySelector("canvas.live-canvas");
  if (canvas instanceof HTMLElement) {
    const rect = canvas.getBoundingClientRect();
    const question = document.querySelector("#scroll .log");
    if (question instanceof HTMLElement) {
      const box = question.getBoundingClientRect();
      if (box.height > 4 && box.bottom > rect.top) top = Math.max(top, box.bottom - rect.top + 16);
    }
    const composer = document.querySelector("#composer");
    if (composer instanceof HTMLElement) {
      const box = composer.getBoundingClientRect();
      if (box.height > 4 && box.top < rect.bottom) bottom = Math.max(bottom, rect.bottom - box.top + 14);
    }
  }
  const dock = dockedCenterY(height) === null
    ? 0
    : Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--keypad-h"));
  if (Number.isFinite(dock) && dock > 0) bottom = Math.max(bottom, dock + 64);
  return { top, bottom };
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "shape" }>,
): void {
  const progress = intro(time, 1.45);
  const obstacles = shapeObstacles(height);
  const band = shapeBand(height, 0.24, 0.28, obstacles.top, obstacles.bottom);
  const bandTop = band.top;
  const bandH = band.height;
  const cx = width / 2;
  const cy = bandTop + bandH / 2;
  ctx.save();
  ctx.lineWidth = 2.3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  const grad = ctx.createLinearGradient(cx - 140, cy - 90, cx + 150, cy + 110);
  grad.addColorStop(0, "rgba(142, 200, 255, 0.28)");
  grad.addColorStop(1, "rgba(255, 154, 213, 0.2)");
  if (spec.shape === "circle") {
    const radius = Math.min(width * 0.22, bandH * 0.38);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
    if (progress >= 1) {
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.strokeStyle = GOLD;
      ctx.stroke();
      if (spec.labels.radius) tag(ctx, `r = ${spec.labels.radius}`, cx + radius * 0.5, cy - 10);
    }
    ctx.restore();
    return;
  }
  let poly: Pt[];
  if (spec.shape === "rectangle") {
    const across = positive(spec.labels.length, 2);
    const down = positive(spec.labels.width, 1);
    const scale = Math.min((width * 0.5) / across, (bandH * 0.86) / down);
    const rw = across * scale;
    const rh = down * scale;
    poly = [
      { x: cx - rw / 2, y: cy - rh / 2 },
      { x: cx + rw / 2, y: cy - rh / 2 },
      { x: cx + rw / 2, y: cy + rh / 2 },
      { x: cx - rw / 2, y: cy + rh / 2 },
    ];
  } else if (spec.shape === "right-triangle") {
    const knownA = spec.measures?.a;
    const knownB = spec.measures?.b;
    const knownC = spec.measures?.c;
    const otherLeg = (hyp: number, leg: number): number => {
      const gap = hyp * hyp - leg * leg;
      return gap > 0 ? Math.sqrt(gap) : leg;
    };
    const rise =
      knownA ??
      (knownC !== undefined && knownB !== undefined ? otherLeg(knownC, knownB) : positive(spec.labels.a, 3));
    const run =
      knownB ??
      (knownC !== undefined && knownA !== undefined ? otherLeg(knownC, knownA) : positive(spec.labels.b, 4));
    const ratioFrame = /\(A\)$/.test(spec.caption ?? "");
    // Squares sit outside the legs. A ratio triangle keeps a smaller margin for its side labels.
    const minX = ratioFrame ? -rise * 0.28 : -rise;
    const maxX = ratioFrame ? run * 1.22 : run;
    const minY = ratioFrame ? -run * 0.22 : -run;
    const maxY = ratioFrame ? rise * 1.28 : rise;
    let frame = plotFrame(width, height);
    if (obstacles.bottom - frame.bottom > 24 || obstacles.top - frame.top > 24) {
      const side = Math.max(24, Math.min(64, width * 0.06));
      frame = { left: side, right: side, top: obstacles.top, bottom: obstacles.bottom };
    }
    const availW = Math.max(1, width - frame.left - frame.right);
    const availH = Math.max(1, height - frame.top - frame.bottom);
    const scale = Math.min(availW / (maxX - minX), availH / (maxY - minY));
    const figW = (maxX - minX) * scale;
    const figH = (maxY - minY) * scale;
    const left = frame.left + (availW - figW) / 2;
    const top = frame.top + (availH - figH) / 2;
    const at = (mx: number, my: number): Pt => ({
      x: left + (mx - minX) * scale,
      y: top + (maxY - my) * scale,
    });
    poly = [at(0, 0), at(run, 0), at(0, rise)];
  } else {
    const base = positive(spec.labels.base, 4);
    const tall = positive(spec.labels.height, 3);
    const scale = Math.min((width * 0.5) / base, (bandH * 0.8) / tall);
    const bw = base * scale;
    const bh = tall * scale;
    poly = [
      { x: cx - bw / 2, y: cy + bh / 2 },
      { x: cx + bw / 2, y: cy + bh / 2 },
      { x: cx, y: cy - bh / 2 },
    ];
  }
  strokePartial(ctx, [...poly, poly[0]], progress);
  if (progress >= 1) {
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (const point of poly.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.closePath();
    ctx.fill();
    if (spec.shape === "right-triangle") {
      const run = Math.hypot(poly[1].x - poly[0].x, poly[1].y - poly[0].y);
      const rise = Math.hypot(poly[2].x - poly[0].x, poly[2].y - poly[0].y);
      const ratio = /\(A\)$/.test(spec.caption ?? "");
      if (!ratio) {
        squareOn(ctx, poly[0], poly[1], poly[2]);
        squareOn(ctx, poly[0], poly[2], poly[1]);
      }
      const sizeB = Math.max(20, Math.min(46, run * 0.2));
      const sizeA = Math.max(18, Math.min(40, rise * 0.42));
      if (ratio) {
        const centroid = {
          x: (poly[0].x + poly[1].x + poly[2].x) / 3,
          y: (poly[0].y + poly[1].y + poly[2].y) / 3,
        };
        const mid = (p: Pt, q: Pt): Pt => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
        const outward = (point: Pt, dist: number): Pt => {
          const dx = point.x - centroid.x;
          const dy = point.y - centroid.y;
          const len = Math.hypot(dx, dy) || 1;
          return { x: point.x + (dx / len) * dist, y: point.y + (dy / len) * dist };
        };
        const sideA = outward(mid(poly[0], poly[2]), 26);
        const sideB = outward(mid(poly[0], poly[1]), 26);
        const sideC = outward(mid(poly[1], poly[2]), 26);
        tag(ctx, spec.labels.a ?? "", sideA.x, sideA.y, 28);
        tag(ctx, spec.labels.b ?? "", sideB.x, sideB.y, 28);
        tag(ctx, spec.labels.c ?? "", sideC.x, sideC.y, 28);
        const start = Math.atan2(poly[0].y - poly[1].y, poly[0].x - poly[1].x);
        const end = Math.atan2(poly[2].y - poly[1].y, poly[2].x - poly[1].x);
        let sweep = end - start;
        while (sweep > Math.PI) sweep -= Math.PI * 2;
        while (sweep < -Math.PI) sweep += Math.PI * 2;
        ctx.beginPath();
        ctx.arc(poly[1].x, poly[1].y, 26, start, start + sweep, sweep < 0);
        ctx.stroke();
        const bisect = start + sweep / 2;
        tag(ctx, "A", poly[1].x + Math.cos(bisect) * 48, poly[1].y + Math.sin(bisect) * 48, 24);
      } else {
        tag(ctx, spec.labels.b ?? "", (poly[0].x + poly[1].x) / 2, poly[0].y + run / 2, sizeB);
        tag(ctx, spec.labels.a ?? "", poly[0].x - rise / 2, (poly[0].y + poly[2].y) / 2, sizeA);
        const midC = { x: (poly[1].x + poly[2].x) / 2, y: (poly[1].y + poly[2].y) / 2 };
        const inwardX = (poly[0].x + poly[1].x + poly[2].x) / 3;
        const inwardY = (poly[0].y + poly[1].y + poly[2].y) / 3;
        const outX = midC.x - inwardX;
        const outY = midC.y - inwardY;
        const outLen = Math.hypot(outX, outY) || 1;
        tag(ctx, spec.labels.c ?? "", midC.x + (outX / outLen) * 26, midC.y + (outY / outLen) * 18, Math.max(sizeA, 22));
      }
    } else if (spec.shape === "rectangle") {
      const rw = poly[1].x - poly[0].x;
      const rh = poly[2].y - poly[1].y;
      const labelSize = Math.max(28, Math.min(Math.abs(rw), Math.abs(rh)) * 0.22);
      tag(ctx, spec.labels.length ?? "", cx, poly[0].y + labelSize * 0.9, labelSize);
      tag(ctx, spec.labels.width ?? "", poly[1].x - labelSize * 0.95, cy, labelSize);
    } else if ((spec.labels.base ?? "").includes("°") || (spec.labels.height ?? "").includes("°")) {
      const labelSize = Math.max(22, height * 0.045);
      const centroid = {
        x: (poly[0].x + poly[1].x + poly[2].x) / 3,
        y: (poly[0].y + poly[1].y + poly[2].y) / 3,
      };
      const place = (point: Pt, text: string) => {
        const dx = point.x - centroid.x;
        const dy = point.y - centroid.y;
        const len = Math.hypot(dx, dy) || 1;
        tag(ctx, text, point.x + (dx / len) * 34, point.y + (dy / len) * 26, labelSize);
      };
      place(poly[0], spec.labels.base ?? "");
      place(poly[1], spec.labels.height ?? "");
      place(poly[2], "?");
    } else {
      const labelSize = Math.max(26, Math.min(48, height * 0.05));
      const apex = poly[2];
      const foot = { x: cx, y: poly[0].y };
      const halfBase = Math.abs(poly[1].x - poly[0].x) / 2;
      const alt = Math.abs(apex.y - foot.y);
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(apex.x, apex.y + 3);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const mark = Math.max(8, Math.min(16, alt * 0.1, Math.max(8, halfBase * 0.85)));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(foot.x - mark, foot.y);
      ctx.lineTo(foot.x - mark, foot.y - mark);
      ctx.lineTo(foot.x, foot.y - mark);
      ctx.stroke();
      ctx.restore();
      const dimY = foot.y + 14;
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(poly[0].x, dimY);
      ctx.lineTo(poly[1].x, dimY);
      ctx.moveTo(poly[0].x, foot.y + 5);
      ctx.lineTo(poly[0].x, dimY + 6);
      ctx.moveTo(poly[1].x, foot.y + 5);
      ctx.lineTo(poly[1].x, dimY + 6);
      ctx.stroke();
      ctx.restore();
      tag(ctx, spec.labels.base ?? "", cx, dimY + labelSize * 0.7, labelSize);
      const heightText = spec.labels.height ?? "";
      const fade = labelFade(ctx, heightText, labelSize);
      let along = alt * 0.5;
      if (alt > 1 && halfBase > 1) {
        const need = ((fade.fadeX + 8) / halfBase) * alt;
        along = Math.max(along, need);
      }
      const topLimit = Math.min(alt * 0.82, Math.max(fade.fadeY * 0.35, alt * 0.28));
      const bottomLimit = Math.max(topLimit, alt - fade.fadeY - 4);
      along = Math.min(bottomLimit, Math.max(topLimit, along));
      tag(ctx, heightText, foot.x, apex.y + along, labelSize);
    }
  }
  ctx.restore();
}

function drawCircle(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  degrees: number,
  richer: boolean,
  text: string | undefined,
): void {
  const obstacles = shapeObstacles(height);
  const band = shapeBand(height, 0.22, 0.32, obstacles.top, obstacles.bottom);
  const bandTop = band.top;
  const bandH = band.height;
  const radius = Math.max(28, Math.min(width * 0.16, bandH * 0.42));
  const cy = bandTop + bandH / 2;
  const cx = Math.min(width * (richer ? 0.28 : 0.32), width * 0.42);
  ctx.save();
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - radius - 16, cy);
  ctx.lineTo(cx + radius + 12, cy);
  ctx.moveTo(cx, cy - radius - 10);
  ctx.lineTo(cx, cy + radius + 10);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  const fixed = (degrees * Math.PI) / 180;
  const fixedPoint = { x: cx + radius * Math.cos(fixed), y: cy - radius * Math.sin(fixed) };
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(fixedPoint.x, fixedPoint.y);
  ctx.stroke();
  dot(ctx, fixedPoint, GOLD, 4.5);
  if (text) tag(ctx, text, fixedPoint.x + (fixedPoint.x >= cx ? 28 : -28), fixedPoint.y - 16, 22);
  const sweep = settled(time) ? 1 : Math.min(1, time / 2.2);
  const spin = fixed * sweep;
  const livePoint = { x: cx + radius * Math.cos(spin), y: cy - radius * Math.sin(spin) };
  if (!settled(time)) {
    ctx.strokeStyle = BLUE;
    ctx.shadowColor = BLUE;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(livePoint.x, livePoint.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    dot(ctx, livePoint, BLUE, 4.5);
  }
  const x0 = cx + radius + 42;
  const waveW = Math.max(48, width - x0 - 28);
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0, cy);
  ctx.lineTo(x0 + waveW, cy);
  ctx.stroke();
  const cycles = richer ? 1.35 : 1;
  const steps = 96;
  const waveAt = (unit: number, fn: (angle: number) => number) => {
    const angle = unit * Math.PI * 2 * cycles;
    return { x: x0 + unit * waveW, y: cy - fn(angle) * radius };
  };
  ctx.strokeStyle = "rgba(142, 200, 255, 0.35)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const point = waveAt(i / steps, Math.sin);
    if (i === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
  ctx.stroke();
  const head = sweep;
  ctx.strokeStyle = BLUE;
  ctx.lineWidth = settled(time) ? 2.6 : 2.4;
  ctx.beginPath();
  const headSteps = Math.max(2, Math.floor(steps * head));
  for (let i = 0; i <= headSteps; i += 1) {
    const point = waveAt((head * i) / Math.max(1, headSteps), Math.sin);
    if (i === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
  ctx.stroke();
  if (richer) {
    ctx.strokeStyle = PINK;
    ctx.beginPath();
    for (let i = 0; i <= headSteps; i += 1) {
      const point = waveAt((head * i) / Math.max(1, headSteps), Math.cos);
      if (i === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    }
    ctx.stroke();
  }
  if (!settled(time)) {
    const trace = waveAt(head, Math.sin);
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = "rgba(142, 200, 255, 0.55)";
    ctx.beginPath();
    ctx.moveTo(livePoint.x, livePoint.y);
    ctx.lineTo(trace.x, trace.y);
    ctx.stroke();
    ctx.setLineDash([]);
    dot(ctx, trace, BLUE, 4);
  }
  ctx.restore();
  caption(ctx, text);
}

function hexAlpha(hex: string, alpha: number): string {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function wireCube(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, time: number): void {
  const yaw = time * 0.55;
  const pitch = 0.55;
  const project = (x: number, y: number, z: number): Pt => {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const xz = x * cosY - z * sinY;
    const zz = x * sinY + z * cosY;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const yy = y * cosP - zz * sinP;
    const z2 = y * sinP + zz * cosP;
    const scale = 2.6 / (z2 + 4.2);
    return { x: cx + xz * size * scale, y: cy + yy * size * scale };
  };
  const corners: ReadonlyArray<readonly [number, number, number]> = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ];
  const pts = corners.map(([x, y, z]) => project(x, y, z));
  const edges: ReadonlyArray<readonly [number, number]> = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  ctx.beginPath();
  for (const [a, b] of edges) {
    ctx.moveTo(pts[a].x, pts[a].y);
    ctx.lineTo(pts[b].x, pts[b].y);
  }
  ctx.stroke();
}

function unlockMotif(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: number,
  time: number,
  accent: string,
  id?: string,
): void {
  const cx = width / 2;
  const cy = height * 0.4;
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const rest = settled(time);
  if (id === "number-foundations" || (id == null && level === 2)) {
    ctx.font = `600 54px ${SANS}`;
    ctx.fillText("0.3 = 1/3", cx, cy);
    return;
  }
  if (id === "number-sets" || (id == null && level === 3)) {
    ctx.font = `600 42px ${SANS}`;
    ctx.fillText("ℕ  ℤ  ℚ  ℝ", cx, cy);
    return;
  }
  if (id === "roots" || id === "arithmetic" || (id == null && (level === 1 || level === 4))) {
    const scale = rest ? 1 : 1 + Math.sin(time * 2) * 0.035;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.font = `600 92px ${SANS}`;
    ctx.fillText("√x²", 0, 0);
    ctx.restore();
    return;
  }
  if (id === "pre-algebra" || (id == null && level === 5)) {
    const slide = rest ? 0 : Math.sin(time * 1.7) * 16;
    ctx.font = "600 44px Cascadia Mono, Consolas, monospace";
    ctx.fillText("3x", cx - 78 - slide, cy);
    ctx.fillText("=", cx, cy);
    ctx.fillText("12", cx + 82 + slide, cy);
    return;
  }
  if (id === "geometry" || (id == null && level === 8)) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 64);
    ctx.lineTo(cx + 86, cy + 52);
    ctx.lineTo(cx - 86, cy + 52);
    ctx.closePath();
    ctx.globalAlpha = rest ? 0.4 : 0.25 + 0.2 * Math.sin(time);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    return;
  }
  if (id === "trigonometry" || id === "precalculus" || (id == null && (level === 9 || level === 10))) {
    const radius = Math.min(width, height) * 0.16;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    const angle = rest ? Math.PI / 4 : time * 0.9;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + radius * Math.cos(angle), cy - radius * Math.sin(angle));
    ctx.stroke();
    return;
  }
  if (id === "calculus") {
    ctx.beginPath();
    for (let i = 0; i <= 36; i += 1) {
      const x = cx - 130 + (i / 36) * 260;
      const y = cy + 36 - Math.sin((i / 36) * Math.PI) * 78;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const unit = rest ? 0.5 : 0.5 + 0.34 * Math.sin(time);
    const x = cx - 130 + unit * 260;
    const y = cy + 36 - Math.sin(unit * Math.PI) * 78;
    ctx.beginPath();
    ctx.moveTo(x - 46, y + 18);
    ctx.lineTo(x + 46, y - 18);
    ctx.stroke();
    return;
  }
  if ((id == null && level >= 11) || (id != null && id !== "algebra-1" && id !== "algebra-2" && level >= 10)) {
    wireCube(ctx, cx, cy, 78, rest ? 0.9 : time);
    return;
  }
  ctx.beginPath();
  for (let i = 0; i <= 40; i += 1) {
    const unit = -1 + (i / 40) * 2;
    const x = cx + unit * 120;
    const y = cy - 10 + unit * unit * 70;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const unit = rest ? 0 : Math.sin(time * 0.95);
  dot(ctx, { x: cx + unit * 120, y: cy - 10 + unit * unit * 70 }, accent, 5);
}

export function mountBreakout(host: HTMLElement, tier: { level: number; title: string; id?: string }): void {
  host.hidden = false;
  host.replaceChildren();
  const accent = ACCENT[tier.level] ?? GOLD;
  live(host, "breakout-canvas", (ctx, width, height, time) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    if (time < 0.9 && !prefersStill()) {
      const fade = 1 - time / 0.9;
      const slices = 14;
      for (let i = 0; i < slices; i += 1) {
        const y = (i / slices) * height;
        const band = height / slices;
        const shift = Math.sin(time * 48 + i * 1.7) * 30 * fade;
        ctx.fillStyle = i % 2 === 0 ? `rgba(142, 200, 255, ${0.16 * fade})` : `rgba(255, 210, 122, ${0.14 * fade})`;
        ctx.fillRect(shift, y, width, Math.max(1, band - 2));
      }
      ctx.fillStyle = "#cccccc";
      ctx.font = "600 40px Cascadia Mono, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tier.title, width / 2 + Math.sin(time * 90) * 12 * fade, height / 2);
      return;
    }
    const settle = prefersStill() ? 1 : Math.min(1, (time - 0.9) / 0.4);
    const glowY = dockedCenterY(height) ?? height * 0.42;
    const glow = ctx.createRadialGradient(width / 2, glowY, 10, width / 2, glowY, Math.max(width, height) * 0.5);
    glow.addColorStop(0, hexAlpha(accent, 0.4 * settle));
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.globalAlpha = settle;
    unlockMotif(ctx, width, height, tier.level, time, accent, tier.id);
    ctx.fillStyle = "#f2f2f2";
    ctx.font = "600 28px Cascadia Mono, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(tier.title, width / 2, height * 0.78);
    ctx.restore();
  });
}

function splitExpression(expr: string): { left: string; op: string; right: string } | null {
  const match = /^(.+?)\s([+-])\s(.+)$/.exec(expr.trim());
  if (!match?.[1] || !match[2] || !match[3]) return null;
  return { left: match[1], op: match[2] === "-" ? "−" : "+", right: match[3] };
}

/**
 * Baseline for the two terms. On a phone the question sits under the brace.
 * When the keypad pushes that question up, the expression moves with it.
 */
export function likeTermsBaseline(height: number, size: number, questionTop: number | null, phone: boolean): number {
  const preferred = phone ? height * 0.42 : height * 0.48;
  if (!phone || questionTop === null) return preferred;
  const braceBottom = size * 0.72 + 26;
  const limit = questionTop - braceBottom - 16;
  return Math.max(height * 0.18, Math.min(preferred, limit));
}

/** Two like terms in one expression. No beam and no pans, so it is not an equation. */
function drawLikeTerms(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "card" }>,
): void {
  const parts = splitExpression(spec.lines[0] ?? "");
  if (!parts) return;
  const still = prefersStill();
  const gather = still || settled(time) ? 1 : Math.min(1, time / 1.05);
  const size = Math.max(42, Math.min(68, width * 0.05));
  const gap = 36 + (1 - gather) * Math.min(width * 0.1, 72);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${Math.round(size)}px ${SANS}`;
  const leftW = ctx.measureText(parts.left).width;
  const rightW = ctx.measureText(parts.right).width;
  ctx.font = `600 ${Math.round(size * 0.72)}px ${SANS}`;
  const opW = ctx.measureText(parts.op).width;
  const total = leftW + gap + opW + gap + rightW;
  const origin = width / 2 - total / 2;
  let questionTop: number | null = null;
  const canvas = document.querySelector("canvas.live-canvas");
  const question = document.querySelector("#scroll .log");
  if (canvas instanceof HTMLElement && question instanceof HTMLElement) {
    const box = question.getBoundingClientRect();
    const rect = canvas.getBoundingClientRect();
    if (box.height > 4 && box.bottom > rect.top) questionTop = box.top - rect.top;
  }
  const y = likeTermsBaseline(height, size, questionTop, phoneCanvas());
  tag(ctx, parts.left, origin + leftW / 2, y, size);
  ctx.font = `600 ${Math.round(size * 0.72)}px ${SANS}`;
  ctx.fillStyle = "rgba(232, 238, 246, 0.8)";
  ctx.fillText(parts.op, origin + leftW + gap + opW / 2, y);
  tag(ctx, parts.right, origin + leftW + gap + opW + gap + rightW / 2, y, size);
  const braceY = y + size * 0.72;
  const leftEdge = origin - 10;
  const rightEdge = origin + total + 10;
  const mid = (leftEdge + rightEdge) / 2;
  ctx.strokeStyle = "rgba(213, 221, 230, 0.55)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(leftEdge, braceY);
  ctx.quadraticCurveTo(mid, braceY + 26, rightEdge, braceY);
  ctx.stroke();
  ctx.restore();
}

function drawBalance(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "balance" }>,
): void {
  const cx = width / 2;
  const cy = balanceCenterY(height);
  const beam = Math.min(width * 0.34, 560);
  const still = prefersStill();
  const frozen = still || settled(time);
  const tilt = 0;
  const end = (side: number): Pt => ({
    x: cx + Math.cos(tilt) * beam * side,
    y: cy + Math.sin(tilt) * beam * side,
  });
  const left = end(-1);
  const right = end(1);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fillStyle = "rgba(255, 210, 122, 0.95)";
  ctx.beginPath();
  ctx.moveTo(cx - 54, cy + 86);
  ctx.lineTo(cx + 54, cy + 86);
  ctx.lineTo(cx, cy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(213, 221, 230, 0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - beam * 0.42, cy + 86);
  ctx.lineTo(cx + beam * 0.42, cy + 86);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();
  const drop = frozen ? 1 : Math.min(1, time / 0.6);
  const pan = (at: Pt, text: string, side: number) => {
    const sway = frozen ? 0 : Math.sin(time * 2.15 + side) * 12;
    const hang = (108 + sway) * (0.2 + 0.8 * drop);
    const x = at.x;
    const y = at.y + hang;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(x, y - 10);
    ctx.stroke();
    const room = Math.max(56, 2 * Math.min(at.x - 10, width - at.x - 10));
    const phone = phoneCanvas();
    let fontSize = Math.min(56, Math.max(phone ? 24 : width >= 700 ? 36 : 17, width * (phone ? 0.055 : 0.04)));
    ctx.font = `600 ${Math.round(fontSize)}px ${SANS}`;
    while (fontSize > (phone ? 20 : 15) && ctx.measureText(text).width > room) {
      fontSize -= 1;
      ctx.font = `600 ${Math.round(fontSize)}px ${SANS}`;
    }
    const wide = Math.max(Math.min(96, room), Math.min(room, width * 0.26, ctx.measureText(text).width + 40));
    ctx.beginPath();
    ctx.moveTo(x - wide / 2, y);
    ctx.quadraticCurveTo(x, y + 28, x + wide / 2, y);
    ctx.stroke();
    tag(ctx, text, x, y + fontSize * 0.95, fontSize);
  };
  pan(left, spec.left, -1);
  pan(right, spec.right, 1);
  ctx.restore();
}

function drawPowerTerm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  base: number,
  exponent: number,
  size: number,
): void {
  ctx.font = `600 ${Math.round(size)}px ${SANS}`;
  ctx.fillStyle = PAPER;
  ctx.fillText(String(base), x, y);
  ctx.font = `600 ${Math.round(size * 0.46)}px ${SANS}`;
  ctx.fillStyle = "#8ec8ff";
  ctx.fillText(String(exponent), x + size * 0.46, y - size * 0.48);
}

function drawPowers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "powers" }>,
): void {
  const maxExp = Math.max(spec.left, spec.right, 1);
  const x1 = maxExp + 0.4;
  const steps = 64;
  const raw: Pt[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = (x1 * i) / steps;
    raw.push({ x, y: (spec.base ** x) ** 0.42 });
  }
  const seen = new Set<number>();
  const marks: { x: number; y: number; exp: number }[] = [];
  const exponents = spec.mode === "tower" ? [spec.left] : [spec.left, spec.right];
  for (const exp of exponents) {
    if (seen.has(exp)) continue;
    seen.add(exp);
    marks.push({ x: exp, y: (spec.base ** exp) ** 0.42, exp });
  }
  const box = bounds([...raw, ...marks]);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  const pts = raw.map(map);
  const reveal = intro(time, 1.15);
  ctx.save();
  ctx.lineWidth = 3.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = GOLD;
  ctx.shadowColor = GOLD;
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.shadowBlur = 0;
  strokePartial(ctx, pts, 1);
  ctx.restore();
  ctx.shadowBlur = 16;
  strokePartial(ctx, pts, reveal);
  ctx.restore();
  if (pts.length > 1 && !settled(time)) dot(ctx, along(pts, reveal * 0.999), GOLD, 5.2);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const mark of marks) {
    const point = map(mark);
    dot(ctx, point, PINK, 6);
    drawPowerTerm(ctx, point.x, point.y - 46, spec.base, mark.exp, 40);
  }
  if (spec.mode === "tower" && marks[0]) {
    const inner = map(marks[0]);
    const orbit = prefersStill() || settled(time) ? 0 : Math.sin(time * 1.15) * 8;
    ctx.font = `600 28px ${SANS}`;
    ctx.fillStyle = GOLD;
    ctx.fillText(String(spec.right), inner.x + 64, inner.y - 102 + orbit);
  }
  ctx.restore();
}

function parseLinear(raw: string): { slope: number; intercept: number } | null {
  const text = raw.replace(/\s+/g, "");
  if (!text) return null;
  if (!text.includes("x")) {
    const intercept = Number(text);
    return Number.isFinite(intercept) ? { slope: 0, intercept } : null;
  }
  const match = /^([+-]?(?:\d+)?)x([+-]\d+)?$/.exec(text);
  if (!match) return null;
  const slopeToken = match[1] ?? "";
  const slope = slopeToken === "" || slopeToken === "+" ? 1 : slopeToken === "-" ? -1 : Number(slopeToken);
  const intercept = match[2] ? Number(match[2]) : 0;
  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null;
  return { slope, intercept };
}

function readField(lines: readonly string[], name: string): number | null {
  for (const line of lines) {
    const match = new RegExp(`^${name}\\s*=\\s*(-?\\d+)$`).exec(line.trim());
    if (match) return Number(match[1]);
  }
  return null;
}

function strokeCurve(
  ctx: CanvasRenderingContext2D,
  pts: readonly Pt[],
  time: number,
  color: string,
): void {
  const reveal = intro(time, 1.1);
  ctx.save();
  ctx.lineWidth = 3.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.shadowBlur = 0;
  strokePartial(ctx, pts, 1);
  ctx.restore();
  ctx.shadowBlur = 16;
  strokePartial(ctx, pts, reveal);
  ctx.restore();
  if (pts.length > 1 && !settled(time)) dot(ctx, along(pts, reveal * 0.999), color, 7);
}

function drawEquationScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  slope: number,
  intercept: number,
  right: number,
): void {
  const crossing = Math.abs(slope) > 1e-6 ? (right - intercept) / slope : 0;
  const x0 = crossing - 6;
  const x1 = crossing + 6;
  const curve: Pt[] = [];
  for (let i = 0; i <= 48; i += 1) {
    const x = x0 + ((x1 - x0) * i) / 48;
    curve.push({ x, y: slope * x + intercept });
  }
  const level = [{ x: x0, y: right }, { x: x1, y: right }];
  const box = bounds([...curve, ...level]);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  ctx.save();
  ctx.strokeStyle = "rgba(255, 154, 213, 0.8)";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 7]);
  const from = map(level[0]);
  const to = map(level[1]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.restore();
  strokeCurve(ctx, curve.map(map), time, GOLD);
  if (Math.abs(slope) > 1e-6) {
    const point = map({ x: crossing, y: right });
    const near = map({ x: crossing - 1, y: slope * (crossing - 1) + intercept });
    const size = readingSize(width);
    const spot = placeLabel(ctx, "?", point, { x: point.x - near.x, y: point.y - near.y }, { x: point.x, y: point.y + 36 }, size);
    dot(ctx, point, PINK, 7);
    tag(ctx, "?", spot.x, spot.y, size);
  }
}

function drawGeometricScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  first: number,
  ratio: number,
  n: number,
): void {
  const count = Math.max(2, Math.min(n, 8));
  const raw: Pt[] = [];
  for (let i = 0; i < count; i += 1) {
    const y = first * ratio ** i;
    raw.push({ x: i + 1, y: Math.sign(y) * Math.abs(y) ** 0.42 });
  }
  const box = bounds(raw);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  const pts = raw.map(map);
  strokeCurve(ctx, pts, time, GOLD);
  pts.forEach((point, index) => {
    dot(ctx, point, index === pts.length - 1 ? PINK : GOLD, 7);
    if (index !== pts.length - 1) return;
    const prev = pts[index - 1] ?? point;
    const size = readingSize(width);
    const spot = placeLabel(ctx, "?", point, { x: point.x - prev.x, y: point.y - prev.y }, { x: point.x, y: point.y + 36 }, size);
    tag(ctx, "?", spot.x, spot.y, size);
  });
}

function drawCompositionScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  f: { slope: number; intercept: number },
  g: { slope: number; intercept: number },
): void {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= 48; i += 1) {
    const x = -6 + (12 * i) / 48;
    left.push({ x, y: g.slope * x + g.intercept });
    right.push({ x, y: f.slope * x + f.intercept });
  }
  const box = bounds([...left, ...right]);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  strokeCurve(ctx, left.map(map), time, GOLD);
  strokeCurve(ctx, right.map(map), time, BLUE);
  if (!settled(time)) {
    const t = -6 + Math.min(1, time / 2.2) * 12;
    const gPoint = map({ x: t, y: g.slope * t + g.intercept });
    const fPoint = map({ x: t, y: f.slope * t + f.intercept });
    dot(ctx, gPoint, GOLD, 7);
    dot(ctx, fPoint, PINK, 7);
  }
  const markX = 2.5;
  const fMark = map({ x: markX, y: f.slope * markX + f.intercept });
  const gMark = map({ x: markX, y: g.slope * markX + g.intercept });
  const fNear = map({ x: markX - 1, y: f.slope * (markX - 1) + f.intercept });
  const gNear = map({ x: markX - 1, y: g.slope * (markX - 1) + g.intercept });
  const size = readingSize(width);
  const fTag = placeLabel(ctx, "f", fMark, { x: fMark.x - fNear.x, y: fMark.y - fNear.y }, gMark, size);
  const gTag = placeLabel(ctx, "g", gMark, { x: gMark.x - gNear.x, y: gMark.y - gNear.y }, fMark, size);
  tag(ctx, "f", fTag.x, fTag.y, size, BLUE);
  tag(ctx, "g", gTag.x, gTag.y, size, GOLD);
}

function drawCardScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "card" }>,
): void {
  const equation = spec.lines.find((line) => line.includes("x") && line.includes("="));
  if (equation) {
    const [leftRaw, rightRaw] = equation.split("=");
    const left = parseLinear(leftRaw ?? "");
    const right = Number((rightRaw ?? "").replace(/\s+/g, ""));
    if (left && Number.isFinite(right) && spec.lines.length === 1) {
      drawEquationScene(ctx, width, height, time, left.slope, left.intercept, right);
      return;
    }
  }
  if (spec.caption === "geometric sequence") {
    const first = readField(spec.lines, "a₁");
    const ratio = readField(spec.lines, "r");
    const n = readField(spec.lines, "n");
    if (first !== null && ratio !== null && n !== null && n > 1) {
      drawGeometricScene(ctx, width, height, time, first, ratio, n);
      return;
    }
  }
  if (spec.caption === "composition" && spec.lines.length >= 2) {
    const f = parseLinear(spec.lines[0]?.split("=")[1] ?? "");
    const g = parseLinear(spec.lines[1]?.split("=")[1] ?? "");
    if (f && g) {
      drawCompositionScene(ctx, width, height, time, f, g);
      return;
    }
  }
  const samples: Pt[] = [];
  for (const line of spec.lines) {
    const matches = line.match(/-?\d+/g) ?? [];
    for (const token of matches) samples.push({ x: samples.length, y: Number(token) });
  }
  const raw = samples.length >= 2 ? samples : [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 0 }];
  const box = bounds(raw);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  strokeCurve(ctx, raw.map(map), time, GOLD);
}

function arrowHead(ctx: CanvasRenderingContext2D, from: Pt, to: Pt, color: string): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1.5) return;
  const ux = dx / len;
  const uy = dy / len;
  const head = Math.min(8, len * 0.42);
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(to.x - ux * head - uy * head * 0.42, to.y - uy * head + ux * head * 0.42);
  ctx.lineTo(to.x - ux * head + uy * head * 0.42, to.y - uy * head - ux * head * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSurface(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "surface" }>,
): void {
  const rows = spec.rows;
  const across = rows[0]?.length ?? 0;
  if (rows.length < 2 || across < 2) return;
  let zMin = Infinity;
  let zMax = -Infinity;
  for (const row of rows) {
    for (const z of row) {
      if (!Number.isFinite(z)) continue;
      zMin = Math.min(zMin, z);
      zMax = Math.max(zMax, z);
    }
  }
  if (!Number.isFinite(zMin)) return;
  if (zMax - zMin < 1e-6) {
    zMin -= 1;
    zMax += 1;
  }
  const project = (col: number, row: number, z: number): Pt => {
    const u = col / (across - 1) - 0.5;
    const v = row / (rows.length - 1) - 0.5;
    const zn = (z - zMin) / (zMax - zMin);
    return {
      x: width * 0.5 + (u - v) * width * 0.34,
      y: height * 0.56 + (u + v) * height * 0.15 - zn * height * 0.3,
    };
  };
  const reveal = intro(time, 1.35);
  const rowCount = Math.max(2, Math.ceil(rows.length * reveal));
  ctx.save();
  ctx.lineWidth = 1.35;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const strokeRow = (row: number, color: string) => {
    const line = rows[row];
    if (!line) return;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    for (let col = 0; col < line.length; col += 1) {
      const point = project(col, row, line[col] ?? 0);
      if (col === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    }
    ctx.stroke();
  };
  for (let row = 0; row < rowCount; row += 1) strokeRow(row, BLUE);
  ctx.strokeStyle = "rgba(255, 210, 122, 0.8)";
  ctx.shadowColor = GOLD;
  for (let col = 0; col < across; col += 1) {
    ctx.beginPath();
    for (let row = 0; row < rowCount; row += 1) {
      const point = project(col, row, rows[row]?.[col] ?? 0);
      if (row === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawLevels(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "levels" }>,
): void {
  const curves = spec.curves.filter((curve) => curve.length > 0);
  const flat = curves.flat();
  if (flat.length === 0) return;
  const box = bounds(flat);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  curves.forEach((curve, index) => {
    const mapped = curve.map(map);
    if (mapped.length === 1) {
      const only = mapped[0];
      if (only) dot(ctx, only, GOLD, 4);
      return;
    }
    strokeCurve(ctx, mapped, time, index % 2 === 0 ? GOLD : BLUE);
  });
}

function drawField(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "field" }>,
): void {
  const pieces: Pt[] = [];
  for (const mark of spec.arrows) {
    pieces.push({ x: mark.x, y: mark.y }, { x: mark.x + mark.dx, y: mark.y + mark.dy });
  }
  if (spec.curve) pieces.push(...spec.curve);
  if (pieces.length === 0) return;
  const box = bounds(pieces);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  const reveal = intro(time, 1.25);
  spec.arrows.forEach((mark, index) => {
    const from = map({ x: mark.x, y: mark.y });
    const tip = map({ x: mark.x + mark.dx, y: mark.y + mark.dy });
    const to = { x: from.x + (tip.x - from.x) * reveal, y: from.y + (tip.y - from.y) * reveal };
    ctx.save();
    ctx.strokeStyle = BLUE;
    ctx.shadowColor = BLUE;
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
    arrowHead(ctx, from, to, BLUE);
    if (index % 5 === 0) dot(ctx, to, GOLD, 3.2);
  });
  if (spec.curve && spec.curve.length > 1) strokeCurve(ctx, spec.curve.map(map), time, PINK);
}

function drawSlopeField(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "slope-field" }>,
): void {
  const pieces: Pt[] = [];
  for (const mark of spec.marks) {
    const slope = Number.isFinite(mark.slope) ? Math.max(-12, Math.min(12, mark.slope)) : 0;
    const norm = Math.hypot(1, slope) || 1;
    const dx = 0.18 / norm;
    const dy = (0.18 * slope) / norm;
    pieces.push({ x: mark.x - dx, y: mark.y - dy }, { x: mark.x + dx, y: mark.y + dy });
  }
  if (spec.curve) pieces.push(...spec.curve);
  if (pieces.length === 0) return;
  const box = bounds(pieces);
  const map = equalMapper(box, width, height);
  axes(ctx, map, box, width, height);
  const reveal = intro(time, 1.05);
  ctx.save();
  ctx.strokeStyle = "rgba(213, 221, 230, 0.8)";
  ctx.lineWidth = 1.45;
  ctx.lineCap = "round";
  for (const mark of spec.marks) {
    const slope = Number.isFinite(mark.slope) ? Math.max(-12, Math.min(12, mark.slope)) : 0;
    const norm = Math.hypot(1, slope) || 1;
    const dx = (0.18 / norm) * reveal;
    const dy = ((0.18 * slope) / norm) * reveal;
    const from = map({ x: mark.x - dx, y: mark.y - dy });
    const to = map({ x: mark.x + dx, y: mark.y + dy });
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.restore();
  if (spec.curve && spec.curve.length > 1) strokeCurve(ctx, spec.curve.map(map), time, GOLD);
}

function drawBars(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  spec: Extract<VisualSpec, { kind: "bars" }>,
): void {
  if (spec.bars.length === 0) return;
  const pts = spec.bars.flatMap((bar) => [
    { x: bar.x, y: 0 },
    { x: bar.x, y: bar.h },
  ]);
  const box = bounds(pts);
  if (box.minY > 0) box.minY = 0;
  const map = mapper(box, width, height);
  axes(ctx, map, box, width, height);
  const reveal = intro(time, 1.1);
  const xs = spec.bars.map((bar) => bar.x);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const gap = hi > lo ? hi - lo : Math.max(1, box.maxX - box.minX);
  const packed = hi > lo ? (gap / Math.max(1, spec.bars.length)) * 0.7 : gap * 0.16;
  const slot = Math.min(packed, gap * 0.16);
  spec.bars.forEach((bar, index) => {
    const left = map({ x: bar.x - slot / 2, y: 0 });
    const right = map({ x: bar.x + slot / 2, y: 0 });
    const top = map({ x: bar.x, y: bar.h * reveal });
    const base = map({ x: bar.x, y: 0 });
    const shaded = index === spec.shade;
    ctx.fillStyle = shaded ? "rgba(255, 154, 213, 0.88)" : "rgba(142, 200, 255, 0.78)";
    const x = Math.min(left.x, right.x);
    const y = Math.min(top.y, base.y);
    ctx.fillRect(x, y, Math.max(3, Math.abs(right.x - left.x)), Math.max(1, Math.abs(base.y - top.y)));
  });
}

const GRAPH_TIERS = new Set([
  "algebra-1",
  "algebra-2",
  "precalculus",
  "calculus",
  "multivariable",
  "vector-calculus",
  "differential-equations",
  "probability",
]);

export function mountTierScene(host: HTMLElement, spec: VisualSpec, tier: string): boolean {
  if (spec.kind === "card" && spec.caption === "like terms") {
    const expr = spec.lines[0]?.trim();
    if (expr) host.setAttribute("aria-label", `Combine like terms: ${expr}`);
    live(host, "live-canvas", (ctx, width, height, time) => drawLikeTerms(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "card" && tier !== "roots" && tier !== "arithmetic" && tier !== "") {
    if (spec.lines.some((line) => line.includes("?"))) return false;
    live(host, "live-canvas", (ctx, width, height, time) => drawCardScene(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "powers") {
    live(host, "live-canvas", (ctx, width, height, time) => drawPowers(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "balance") {
    live(host, "live-canvas", (ctx, width, height, time) => drawBalance(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "plot" && GRAPH_TIERS.has(tier)) {
    live(host, "live-canvas", (ctx, width, height, time) => drawPlot(ctx, width, height, time, spec, tier));
    return true;
  }
  if (spec.kind === "surface") {
    live(host, "live-canvas scene-surface", (ctx, width, height, time) => drawSurface(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "levels") {
    live(host, "live-canvas", (ctx, width, height, time) => drawLevels(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "field") {
    live(host, "live-canvas", (ctx, width, height, time) => drawField(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "slope-field") {
    live(host, "live-canvas", (ctx, width, height, time) => drawSlopeField(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "bars") {
    live(host, "live-canvas", (ctx, width, height, time) => drawBars(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "plane" && (tier === "algebra-1" || tier === "precalculus")) {
    live(host, "live-canvas", (ctx, width, height, time) => drawPlane(ctx, width, height, time, spec, tier));
    return true;
  }
  if (spec.kind === "tangent" && tier === "calculus") {
    live(host, "live-canvas", (ctx, width, height, time) => drawTangent(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "shape" && (tier === "geometry" || tier === "trigonometry")) {
    live(host, "live-canvas", (ctx, width, height, time) => drawShape(ctx, width, height, time, spec));
    return true;
  }
  if (spec.kind === "unit-circle" && (tier === "trigonometry" || tier === "precalculus")) {
    const richer = tier === "precalculus";
    live(host, "live-canvas", (ctx, width, height, time) =>
      drawCircle(ctx, width, height, time, rayDegrees(spec.rayLabel, spec.degrees), richer, spec.rayLabel),
    );
    return true;
  }
  return false;
}

function makeMote(width: number, height: number): Mote {
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    r: 1.1 + Math.random() * 1.8,
    v: 0.85 + Math.random() * 1.6,
    hue: 30 + Math.random() * 50 + ambientLevel * 18,
  };
}

function burstSpark(width: number, height: number, heat: number): void {
  const x = width * (0.12 + Math.random() * 0.76);
  const y = height * (0.12 + Math.random() * 0.76);
  const rays = 5 + Math.floor(Math.random() * (3 + heat * 5));
  const colorful = Math.random() < heat * 0.72;
  let hue = 40;
  let sat = 6;
  if (colorful) {
    const pick = Math.random();
    if (pick < 0.34) hue = 46;
    else if (pick < 0.67) hue = 8;
    else hue = 212;
    sat = 62 + Math.random() * 24;
  }
  const scale = 0.55 + heat * 1.15;
  for (let ray = 0; ray < rays; ray += 1) {
    const angle = (Math.PI * 2 * ray) / rays + Math.random() * 0.25;
    const rayScale = scale * (0.55 + Math.random() * (0.5 + heat * 0.7));
    const speed = (18 + Math.random() * 34) * rayScale;
    const max = 0.38 + Math.random() * (0.28 + heat * 0.35);
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: max,
      max,
      hue,
      sat,
      width: 0.7 + rayScale * 1.15,
      tail: 0.028 + rayScale * 0.045,
    });
  }
}

function turnPoint(point: V3, tilt: number, spin: number): V3 {
  const cy = Math.cos(spin);
  const sy = Math.sin(spin);
  const x1 = point[0] * cy + point[2] * sy;
  const z1 = -point[0] * sy + point[2] * cy;
  const cx = Math.cos(tilt);
  const sx = Math.sin(tilt);
  return [x1, point[1] * cx - z1 * sx, point[1] * sx + z1 * cx];
}

function projectPoint(point: V3, x: number, y: number, size: number): { x: number; y: number } {
  const depth = 3.4;
  const scale = size / (point[2] + depth);
  return { x: x + point[0] * scale, y: y - point[1] * scale };
}

interface ProblemBox {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
}

/** Screen radius of a wireframe, so its lines stay off the problem and not only its center. */
function shapeReach(size: number, swell = 1): number {
  return size * swell * 0.62;
}

/** The arithmetic problem and its answer line. Shapes may not cross this box. */
function problemBox(): ProblemBox | null {
  const log = document.querySelector(".log");
  if (!(log instanceof HTMLElement) || log.getClientRects().length === 0) return null;
  const text = log.getBoundingClientRect();
  let left = text.left;
  let top = text.top;
  let right = text.right;
  let bottom = text.bottom;
  const form = document.querySelector("#composer");
  if (form instanceof HTMLElement && form.getClientRects().length > 0) {
    const field = form.getBoundingClientRect();
    left = Math.min(left, field.left);
    top = Math.min(top, field.top);
    right = Math.max(right, field.right);
    bottom = Math.max(bottom, field.bottom);
  }
  const pad = 22;
  return {
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
    hw: (right - left) / 2 + pad,
    hh: (bottom - top) / 2 + pad,
  };
}

function overlapsProblem(x: number, y: number, reach: number, box: ProblemBox): boolean {
  return Math.abs(x - box.cx) < box.hw + reach && Math.abs(y - box.cy) < box.hh + reach;
}

/** The problem, plus the open middle lane once the rings have moved to the sides. */
function blockedBoxes(width: number, height: number): ProblemBox[] {
  const boxes: ProblemBox[] = [];
  const problem = problemBox();
  if (problem) boxes.push(problem);
  if (splitRings(ambientLevel)) {
    boxes.push({
      cx: width * 0.5,
      cy: height * 0.46,
      hw: width * 0.17,
      hh: height * 0.42,
    });
  }
  return boxes;
}

function overlapsAny(x: number, y: number, reach: number, boxes: ProblemBox[]): boolean {
  return boxes.some((box) => overlapsProblem(x, y, reach, box));
}

function shoveOffAll(solid: Solid, reach: number, boxes: ProblemBox[]): void {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const box of boxes) shoveOffProblem(solid, reach, box);
  }
}

/** Slide a shape to the nearest side of the problem and keep it moving that way. */
function shoveOffProblem(solid: Solid, reach: number, box: ProblemBox): void {
  const hx = box.hw + reach;
  const hy = box.hh + reach;
  const dx = solid.x - box.cx;
  const dy = solid.y - box.cy;
  if (Math.abs(dx) >= hx || Math.abs(dy) >= hy) return;
  const distLeft = dx + hx;
  const distRight = hx - dx;
  const distUp = dy + hy;
  const distDown = hy - dy;
  const dist = Math.min(distLeft, distRight, distUp, distDown);
  if (dist === distLeft) {
    solid.x = box.cx - hx;
    solid.vx = -Math.abs(solid.vx);
  } else if (dist === distRight) {
    solid.x = box.cx + hx;
    solid.vx = Math.abs(solid.vx);
  } else if (dist === distUp) {
    solid.y = box.cy - hy;
    solid.vy = -Math.abs(solid.vy);
  } else {
    solid.y = box.cy + hy;
    solid.vy = Math.abs(solid.vy);
  }
}

function spawnSolid(width: number, height: number, charge: number, evolved: boolean): void {
  const size = Math.random() < 0.45 ? 40 + Math.random() * 28 : 64 + Math.random() * 52;
  const reach = shapeReach(size);
  const boxes = blockedBoxes(width, height);
  const split = splitRings(ambientLevel);
  let x = 0;
  let y = 0;
  let placed = false;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    if (split) {
      const band = Math.max(reach + 4, width * 0.3);
      const onLeft = Math.random() < 0.5;
      x = onLeft
        ? reach + Math.random() * Math.max(1, band - reach * 2)
        : width - band + Math.random() * Math.max(1, band - reach * 2);
    } else {
      x = reach + Math.random() * Math.max(1, width - reach * 2);
    }
    y = reach + Math.random() * Math.max(1, height - reach * 2);
    if (!overlapsAny(x, y, reach, boxes)) {
      placed = true;
      break;
    }
  }
  if (!placed) return;
  const ox = width * 0.5;
  const oy = height * 0.46;
  const away = Math.atan2(y - oy, x - ox);
  const speed = charge > 0.2 ? 14 + charge * 46 : 0;
  solids.push({
    kind: Math.floor(Math.random() * WIREFRAMES.length),
    x,
    y,
    vx: Math.cos(away) * speed,
    vy: Math.sin(away) * speed,
    size,
    age: 0,
    span: evolved ? 1.05 : Math.max(6, 14 - Math.min(6, charge * 1.4)) + Math.random() * 4,
    spin: Math.random() * Math.PI * 2,
    tilt: 0.4 + Math.random() * 1.2,
    charge,
    evolved,
  });
}

function burstSolid(solid: Solid): void {
  const count = 18 + Math.min(16, Math.floor(solid.charge * 8));
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    const speed = 90 + Math.random() * 140 + solid.charge * 40;
    embers.push({
      x: solid.x,
      y: solid.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      span: 0.42 + Math.random() * 0.38,
      warm: Math.random(),
    });
  }
}

interface MotifPoint {
  x: number;
  y: number;
}

function frameRadii(base: RingRadii, cap: number, steps: number): number[] {
  const inner = [base.r1, base.r2, base.r3, base.r4, base.r5];
  const opened = Math.min(3, Math.max(0, steps));
  const room = cap - base.r5;
  const out = inner.slice();
  // A tight cap is the side cluster: stay inside it so the problem lane stays empty.
  // A wide cap is the centered screen: rings 6-8 sit well outside ring 5.
  if (room <= base.r5 * 0.2) {
    const extras = Math.min(3, Math.ceil(opened - 1e-6));
    const count = 5 + Math.max(0, extras);
    const limit = Math.max(inner[0] + 4, Math.min(base.r5, cap));
    for (let i = 0; i < count; i += 1) {
      out[i] = inner[0] + ((limit - inner[0]) * i) / Math.max(1, count - 1);
    }
    if (extras === 0) {
      out[0] = inner[0];
      out[1] = inner[1];
      out[2] = inner[2];
      out[3] = inner[3];
      out[4] = inner[4];
    }
    while (out.length < RING_SLOT_CAP) out.push(out[out.length - 1] ?? limit);
    return out;
  }
  const gates = [0.28, 0.58, 1];
  for (let i = 0; i < 3; i += 1) {
    const target = base.r5 + room * gates[i];
    const arrive = Math.min(1, Math.max(0, opened - i));
    out.push(base.r5 + (target - base.r5) * arrive);
  }
  return out;
}

function reuleauxUnit(t: number, phase: number): MotifPoint {
  const turns = t * 3;
  const seg = Math.min(2, Math.floor(turns));
  const along = turns - seg;
  const vert = (k: number) => {
    const angle = phase - Math.PI / 2 + ((k % 3) * 2 * Math.PI) / 3;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  };
  const center = vert(seg);
  const from = vert(seg + 1);
  const to = vert(seg + 2);
  let start = Math.atan2(from.y - center.y, from.x - center.x);
  let delta = Math.atan2(to.y - center.y, to.x - center.x) - start;
  while (delta <= -Math.PI) delta += Math.PI * 2;
  while (delta > Math.PI) delta -= Math.PI * 2;
  const angle = start + delta * along;
  const side = Math.hypot(from.x - center.x, from.y - center.y);
  return { x: center.x + Math.cos(angle) * side, y: center.y + Math.sin(angle) * side };
}

function squircleUnit(t: number, phase: number): MotifPoint {
  const angle = t * Math.PI * 2 + phase;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const exp = 0.52;
  return { x: Math.sign(c) * Math.abs(c) ** exp, y: Math.sign(s) * Math.abs(s) ** exp };
}

function hypoUnit(t: number, cusps: number, phase: number): MotifPoint {
  const k = Math.max(3, cusps);
  const radius = 1;
  const wheel = radius / k;
  const pen = wheel * 0.7;
  const angle = t * Math.PI * 2 + phase;
  const turns = ((radius - wheel) / wheel) * angle;
  return {
    x: (radius - wheel) * Math.cos(angle) + pen * Math.cos(turns),
    y: (radius - wheel) * Math.sin(angle) - pen * Math.sin(turns),
  };
}

function lissajousUnit(t: number, shape: number, phase: number): MotifPoint {
  const a = Math.max(1, Math.floor(shape / 10));
  const b = Math.max(1, shape % 10);
  const angle = t * Math.PI * 2;
  const u = Math.sin(a * angle + phase);
  const v = Math.sin(b * angle);
  const tube = 0.18;
  const radial = 1 + tube * u;
  const side = tube * v * 0.7;
  return {
    x: radial * Math.cos(angle) - side * Math.sin(angle),
    y: radial * Math.sin(angle) + side * Math.cos(angle),
  };
}

function morphUnit(kind: RingMorphKind, shape: number, seed: number, t: number): MotifPoint {
  const phase = (seed % 1000) / 1000 * 0.9;
  if (kind === "reuleaux") return reuleauxUnit(t, phase);
  if (kind === "squircle") return squircleUnit(t, phase);
  if (kind === "hypocycloid") return hypoUnit(t, shape, phase);
  return lissajousUnit(t, shape, phase);
}

function morphSamples(slot: number): number {
  return MORPH_SLOT_POINTS[slot] ?? MORPH_SLOT_POINTS[MORPH_SLOT_POINTS.length - 1] ?? 40;
}

/** One morph around the origin. The same spin leaves it still. A new spin turns it. */
export function morphOutline(
  rad: number,
  kind: RingMorphKind,
  shape: number,
  seed: number,
  slot: number,
  spin: number,
): MotifPoint[] {
  if (rad < 2) return [];
  const count = morphSamples(slot);
  const raw: MotifPoint[] = [];
  let min = Number.POSITIVE_INFINITY;
  let max = 0.001;
  for (let i = 0; i < count; i += 1) {
    const point = morphUnit(kind, shape, seed, i / count);
    raw.push(point);
    const dist = Math.hypot(point.x, point.y);
    min = Math.min(min, dist);
    max = Math.max(max, dist);
  }
  if (!Number.isFinite(min) || raw.length < 3) return [];
  // The nearest point stays on the old ring. The shape bulges outward, never into the problem.
  const ratio = max / Math.max(min, 0.001);
  const bulge = Math.min(0.55, Math.max(0, ratio - 1));
  // Neighbors turn opposite ways, at the same rate as the ring teeth.
  const turn = spin * (slot % 2 === 0 ? 1 : -1);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return raw.map((point) => {
    const dist = Math.hypot(point.x, point.y);
    const along = max === min ? 1 : (dist - min) / (max - min);
    const outR = rad * (1 + along * bulge);
    const scale = dist > 0.001 ? outR / dist : 0;
    const x = point.x * scale;
    const y = point.y * scale;
    return { x: x * c - y * s, y: x * s + y * c };
  });
}

function strokeMorph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rad: number,
  kind: RingMorphKind,
  shape: number,
  seed: number,
  slot: number,
  spin: number,
): void {
  const placed = morphOutline(rad, kind, shape, seed, slot, spin).map((point) => suckMap(cx + point.x, cy + point.y));
  if (placed.length < 3) return;
  const mid = (index: number) => {
    const a = placed[index];
    const b = placed[(index + 1) % placed.length];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  // Curves through the samples, so a large ring does not read as a polyline.
  const start = mid(placed.length - 1);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  for (let i = 0; i < placed.length; i += 1) {
    const next = mid(i);
    const point = placed[i];
    ctx.quadraticCurveTo(point.x, point.y, next.x, next.y);
  }
  ctx.closePath();
  ctx.stroke();
}

function paintKoch(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rad: number,
  bump: number,
  levels: number,
  fade: number,
  spin: number,
  alpha: number,
): void {
  if (alpha < 0.02 || rad < 2 || bump < 1 || levels < 1) return;
  const limit = Math.min(KOCH_LEVELS, levels);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgb(255, 255, 255)";
  ctx.lineWidth = 1.15;
  const fringe = (x0: number, y0: number, x1: number, y1: number, level: number) => {
    if (level > limit) return;
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len;
    let ny = dx / len;
    if (nx * (midX - cx) + ny * (midY - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const height = bump * 0.46 ** (level - 1);
    const tipX = midX + nx * height;
    const tipY = midY + ny * height;
    const root = suckMap(x0, y0);
    const tip = suckMap(tipX, tipY);
    const end = suckMap(x1, y1);
    ctx.globalAlpha = alpha * (level < limit ? 0.9 : fade);
    ctx.beginPath();
    ctx.moveTo(root.x, root.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    if (level === limit) return;
    fringe(x0, y0, tipX, tipY, level + 1);
    fringe(tipX, tipY, x1, y1, level + 1);
  };
  for (let i = 0; i < KOCH_BASE; i += 1) {
    const a0 = spin + (i / KOCH_BASE) * Math.PI * 2;
    const a1 = spin + ((i + 0.62) / KOCH_BASE) * Math.PI * 2;
    fringe(cx + Math.cos(a0) * rad, cy + Math.sin(a0) * rad, cx + Math.cos(a1) * rad, cy + Math.sin(a1) * rad, 1);
  }
  ctx.restore();
}

function paintApollo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rad: number,
  cap: number,
  steps: number,
  spin: number,
  alpha: number,
): void {
  if (alpha < 0.02 || steps < 1 || rad < 2) return;
  const size = [0.1, 0.052, 0.028];
  ctx.save();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgb(255, 255, 255)";
  ctx.lineWidth = 1.05;
  for (let tier = 0; tier < APOLLO_TIERS; tier += 1) {
    const shown = tier === 0 ? 1 : Math.min(1, Math.max(0, steps - tier));
    if (shown <= 0.02) continue;
    const count = APOLLO_CIRCLES / APOLLO_TIERS;
    const room = Math.max(0, cap - rad);
    const bubble = Math.min(rad * size[tier], Math.max(1.4, room * 0.55 + rad * size[tier] * 0.35));
    ctx.globalAlpha = alpha * shown * (0.85 - tier * 0.18);
    for (let i = 0; i < count; i += 1) {
      const shift = tier === 0 ? 0 : tier === 1 ? 0.5 : 0.25;
      const angle = spin * (tier % 2 === 0 ? 1 : -1) + ((i + shift) / count) * Math.PI * 2;
      const place = rad + (tier === 1 ? bubble * 0.25 : tier === 2 ? -bubble * 0.15 : 0);
      const ox = cx + Math.cos(angle) * place;
      const oy = cy + Math.sin(angle) * place;
      ctx.beginPath();
      const steps = ambientSuck > 0 ? 36 : 0;
      if (steps === 0) ctx.arc(ox, oy, bubble, 0, Math.PI * 2);
      else {
        for (let s = 0; s <= steps; s += 1) {
          const around = (s / steps) * Math.PI * 2;
          const at = suckMap(ox + Math.cos(around) * bubble, oy + Math.sin(around) * bubble);
          if (s === 0) ctx.moveTo(at.x, at.y);
          else ctx.lineTo(at.x, at.y);
        }
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintTorus(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rad: number,
  cap: number,
  spin: number,
  alpha: number,
): void {
  if (alpha < 0.02 || rad < 2) return;
  const coils = 16;
  const tube = Math.min(rad * 0.16, Math.max(rad * 0.11, (cap - rad) * 0.35));
  const pts: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < TORUS_SAMPLES; i += 1) {
    const t = i / TORUS_SAMPLES;
    const around = t * Math.PI * 2 + spin;
    const roll = t * Math.PI * 2 * coils - spin * 2.6;
    const radial = rad + tube * Math.cos(roll);
    const lift = tube * Math.sin(roll);
    const rx = Math.cos(around);
    const ry = Math.sin(around);
    pts.push({
      x: cx + radial * rx + lift * -ry * 0.92,
      y: cy + radial * ry + lift * rx * 0.92,
      z: Math.sin(roll),
    });
  }
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgb(255, 255, 255)";
  for (let i = 0; i < TORUS_SAMPLES; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % TORUS_SAMPLES];
    const light = 0.28 + 0.72 * (a.z * 0.5 + 0.5);
    ctx.globalAlpha = alpha * light;
    ctx.lineWidth = 1.15 + light * 2.2;
    const from = suckMap(a.x, a.y);
    const to = suckMap(b.x, b.y);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** One point of the spirograph, in unit space. Spin rotates the finished curve. */
export function spiroPoint(angle: number, loops: number, spin: number): { x: number; y: number } {
  const wheel = 1 / loops;
  const pen = wheel * 0.78;
  const turn = ((1 + wheel) / wheel) * angle;
  const x = (1 + wheel) * Math.cos(angle) - pen * Math.cos(turn);
  const y = (1 + wheel) * Math.sin(angle) - pen * Math.sin(turn);
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  return { x: x * c - y * s, y: x * s + y * c };
}

function paintSpiro(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rad: number,
  loops: number,
  spin: number,
  alpha: number,
): void {
  if (alpha < 0.02 || rad < 2 || loops < 3) return;
  const wheel = 1 / loops;
  const pen = wheel * 0.78;
  const reach = 1 + wheel + pen;
  const scale = rad / reach;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgb(255, 255, 255)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < SPIRO_SAMPLES; i += 1) {
    const angle = (i / SPIRO_SAMPLES) * Math.PI * 2;
    const point = spiroPoint(angle, loops, spin);
    const at = suckMap(cx + point.x * scale, cy + point.y * scale);
    if (i === 0) ctx.moveTo(at.x, at.y);
    else ctx.lineTo(at.x, at.y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function ringScratch(source: HTMLCanvasElement): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!ringLayer) ringLayer = document.createElement("canvas");
  if (ringLayer.width !== source.width || ringLayer.height !== source.height) {
    ringLayer.width = source.width;
    ringLayer.height = source.height;
  }
  const off = ringLayer.getContext("2d");
  if (!off) return null;
  off.setTransform(1, 0, 0, 1, 0, 0);
  off.clearRect(0, 0, ringLayer.width, ringLayer.height);
  return off;
}

function softenRingBounds(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  hole: number,
  innerRing: number,
  feather = 0,
): void {
  if (outer < 4) return;
  const outerFeather = feather > 0
    ? Math.min(outer * 0.45, feather)
    : Math.min(56, Math.max(30, outer * 0.1), outer * 0.4);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = "destination-in";
  const keep = ctx.createRadialGradient(cx, cy, Math.max(0, outer - outerFeather), cx, cy, outer);
  keep.addColorStop(0, "rgba(0, 0, 0, 1)");
  keep.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = keep;
  ctx.beginPath();
  ctx.arc(cx, cy, outer, 0, Math.PI * 2);
  ctx.fill();
  if (hole > 2) {
    const gap = Math.max(0, innerRing - hole);
    const holeFeather = Math.min(48, Math.max(16, gap));
    ctx.globalCompositeOperation = "destination-out";
    const clear = ctx.createRadialGradient(cx, cy, hole, cx, cy, hole + holeFeather);
    clear.addColorStop(0, "rgba(0, 0, 0, 1)");
    clear.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = clear;
    ctx.beginPath();
    ctx.arc(cx, cy, hole + holeFeather, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMomentumRings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  presence: number,
  white: number,
  teeth: number,
  spin: number,
  still: boolean,
  glow: number,
  overdrive: number,
  third: number,
  fourth: number,
  fifth: number,
  bound: number,
  maxBloom = 130,
  shown = 0,
  edgeRoom = 0,
): void {
  const suckNow = ambientSuck;
  const viewW = typeof window === "undefined" ? 0 : window.innerWidth;
  const viewH = typeof window === "undefined" ? 0 : window.innerHeight;
  const sucked = (x: number, y: number) => screenRingPoint(suckNow, { x, y }, viewW, viewH);
  const addRing = (rad: number, a0 = 0, a1 = Math.PI * 2) => {
    if (!(suckNow > 0)) {
      ctx.arc(cx, cy, rad, a0, a1);
      return;
    }
    // Tear the ring into noodles. Each noodle's tip falls and shears ahead of
    // its tail, and the ink is that spiral. Both ends meet at the center.
    // A closed circle, or a straight line back to the unmapped ring, is clipped
    // by the canvas: one rectangle, tops and bottoms cut off, only shrinking.
    const span = Math.abs(a1 - a0);
    const noodles = Math.max(1, Math.round((span / (Math.PI * 2)) * 11));
    const slot = (a1 - a0) / noodles;
    const ink = ctx.globalAlpha;
    const width = ctx.lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowBlur = 0;
    const onPage = (p: { x: number; y: number }) =>
      viewW > 0 && viewH > 0 && p.x >= 1 && p.y >= 1 && p.x <= viewW - 1 && p.y <= viewH - 1;
    for (let n = 0; n < noodles; n += 1) {
      const bias = ((n * 3 + Math.round(rad * 10)) % 5) / 4;
      const angle = a0 + slot * (n + 0.5);
      const rests = [
        { x: cx + Math.cos(angle) * rad, y: cy + Math.sin(angle) * rad },
        {
          x: cx + Math.cos(angle + 0.09) * rad * 1.08,
          y: cy + Math.sin(angle + 0.09) * rad * 1.08,
        },
      ];
      for (let edge = 0; edge < rests.length; edge += 1) {
        const rest = rests[edge]!;
        let headT = Math.min(1, suckNow / (0.28 + 0.2 * bias));
        let tailT = suckNow ** (1.25 + 0.9 * bias);
        if (tailT > headT) tailT = headT;
        // The cropped top and bottom start outside the page. Walk the tail
        // forward until that piece is on the page, then spiral in from there.
        if (viewW > 0 && viewH > 0) {
          let guard = 0;
          while (tailT < headT - 0.015 && !onPage(screenRingPoint(tailT, rest, viewW, viewH)) && guard < 14) {
            tailT += (headT - tailT) * 0.42;
            guard += 1;
          }
        }
        const steps = 48;
        ctx.beginPath();
        let moved = false;
        for (let s = 0; s <= steps; s += 1) {
          const u = tailT + ((headT - tailT) * s) / steps;
          const p = screenRingPoint(u, rest, viewW, viewH);
          // Start on the page. A later sample may arc past the edge; one
          // clipped spiral is not the flat top and bottom of a whole ring.
          if (!moved && viewW > 0 && viewH > 0 && !onPage(p)) continue;
          if (!moved) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
          moved = true;
        }
        if (!moved) continue;
        ctx.lineWidth = Math.max(1.15, width * (edge === 0 ? 0.72 : 0.4));
        ctx.stroke();
      }
    }
    ctx.lineWidth = width;
    ctx.globalAlpha = ink;
    ctx.beginPath();
  };
  const host = ctx;
  const layer = ringScratch(host.canvas);
  if (layer) {
    layer.setTransform(host.getTransform());
    ctx = layer;
  }
  const bright = Math.min(1, Math.max(0, white));
  const edge = Math.min(1, Math.max(0, teeth));
  const halo = Math.min(1, Math.max(0, glow));
  const flare = halo > 0 ? Math.max(0, overdrive) : 0;
  const born = MEDIUM_GATES.glowStart * momentumScale;
  const follow = ringStage(Math.max(0, shown - born));
  const followIn = ramp(shown, born, born + 8 * momentumScale);
  // Centered cluster only. Side clusters stay at 1 so the middle lane stays empty.
  let glowSpread = 1;
  /**
   * One radial wash. Alpha is highest on the ring and the slope is zero
   * at both edges, so the halo dissolves instead of ending in a hard rim.
   * The outward side can run well past the ring. The inward side stays put.
   */
  const bloom = (rad: number, reach: number, peak: number) => {
    if (reach < 2 || peak <= 0.01) return;
    const outward = reach * glowSpread;
    const inward = reach * 0.62;
    const inner = Math.max(0, rad - inward);
    const outer = rad + outward;
    if (suckNow > 0) {
      // A filled annulus is the clipped circle: a rectangle that only shrinks.
      // The strands above are the pull. No solid disc.
      return;
    }
    const span = outer - inner;
    if (span < 4) return;
    const wash = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    // A phone bitmap is 1x. Ten stops still dissolve the halo. Forty was the stall.
    const steps = phoneCanvas() ? 10 : 40;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const at = inner + span * t;
      const dist = at >= rad ? (at - rad) / outward : inward <= 0 ? 1 : (rad - at) / inward;
      const u = Math.min(1, Math.max(0, dist));
      const s = u * u * u * (u * (u * 6 - 15) + 10);
      const fade = (1 - s) * Math.exp(-2.6 * u * u);
      wash.addColorStop(t, `rgba(255, 255, 255, ${(peak * fade).toFixed(5)})`);
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = presence;
    ctx.fillStyle = wash;
    // A square's corners sit outside the radial wash. The canvas paints those
    // corners as a hard black box once the glow grows past the ring.
    ctx.beginPath();
    ctx.arc(cx, cy, outer, 0, Math.PI * 2);
    ctx.fill();
  };
  const ink = (mix: number) => {
    const tone = Math.min(1, Math.max(0, mix));
    const channel = (from: number, to: number) => Math.round(from + (to - from) * tone);
    return `rgb(${channel(128, 236)}, ${channel(128, 244)}, ${channel(136, 255)})`;
  };
  const ripple = (rad: number, amount: number, kind: "sine" | "sine2") => {
    if (suckNow > 0 || amount < 0.04) return;
    const amp = rad * (0.012 + 0.04 * amount);
    ctx.beginPath();
    const steps = 96;
    for (let index = 0; index <= steps; index += 1) {
      const angle = (index / steps) * Math.PI * 2;
      const wave = kind === "sine2"
        ? Math.sin(angle * 3 + spin) ** 2 * 2 - 1
        : Math.sin(angle * 5 + spin);
      const at = rad + amp * wave;
      const placed = sucked(cx + Math.cos(angle) * at, cy + Math.sin(angle) * at);
      if (index === 0) ctx.moveTo(placed.x, placed.y);
      else ctx.lineTo(placed.x, placed.y);
    }
    ctx.closePath();
    ctx.stroke();
  };
  const paint = (
    rad: number,
    local: number,
    mix: number,
    wave: number,
    haloNow: number,
    saw: boolean,
  ) => {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (local <= 0.02) {
      ctx.restore();
      return;
    }
    if (haloNow > 0.02) {
      const reach = Math.min(maxBloom, 20 + haloNow * 22 + flare * 36);
      const peak = Math.min(0.7, (0.08 + haloNow * 0.34 + Math.min(0.28, flare * 0.12)) * Math.min(1, 0.35 + local));
      bloom(rad, reach, peak);
    }
    const beat = still ? 1 : 0.9 + 0.1 * Math.sin(spin * 1.5) * (0.3 + mix * 0.7);
    const pulsed = rad * (1 + (still ? 0 : Math.sin(spin * 1.15) * (0.006 + mix * 0.014)));
    ctx.strokeStyle = ink(mix);
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.15 + haloNow * 0.35 + Math.min(1.2, flare * 0.35);
    ctx.globalAlpha = presence * local * beat;
    ctx.beginPath();
    addRing(pulsed);
    ctx.stroke();
    if (saw && wave > 0.04 && !(suckNow > 0)) {
      const points = 14;
      const trails = still ? 0 : 1 + Math.round(wave * 4);
      const bite = 0.07 + wave * 0.09;
      const jut = rad * (0.045 + wave * 0.11);
      for (let trail = trails; trail >= 0; trail -= 1) {
        const lead = trail === 0;
        const fade = lead ? 1 : (1 - trail / (trails + 1)) ** 1.15 * 0.7;
        const lag = trail * (0.045 + wave * 0.09);
        ctx.globalAlpha = presence * local * Math.min(1, wave * 1.15) * fade;
        ctx.shadowBlur = 0;
        ctx.lineWidth = lead ? 1.2 : 1.45;
        ctx.beginPath();
        for (let index = 0; index < points; index += 1) {
          const angle = spin + (index / points) * Math.PI * 2 - lag;
          const spread = bite * (lead ? 0.34 : 0.5 + trail * 0.04);
          const inner = pulsed - jut * 0.02;
          const outer = pulsed + jut * (lead ? 1 : 0.62);
          const base = sucked(cx + Math.cos(angle - spread * 0.45) * inner, cy + Math.sin(angle - spread * 0.45) * inner);
          const tip = sucked(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
          const tail = sucked(cx + Math.cos(angle + spread) * inner, cy + Math.sin(angle + spread) * inner);
          ctx.moveTo(base.x, base.y);
          ctx.lineTo(tip.x, tip.y);
          ctx.lineTo(tail.x, tail.y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  const radii = ringRadii(radius, bound, fourth, fifth);
  const beyond = ringBeyond(shown);
  // A wide cap is the centered planar cluster. Its glow runs well past the strokes.
  glowSpread = edgeRoom > radii.r5 * 1.2 ? 2.4 : 1;
  const steps = beyond.steps;
  const picture = ringPicture(shown);
  const cap = edgeRoom > 1 ? edgeRoom : radii.r5;
  const fitted = frameRadii(radii, cap, steps);
  const opened = steps >= 1 ? 1 : Math.min(1, Math.max(0, fifth));
  const classic = [radii.r1, radii.r2, radii.r3, radii.r4, radii.r5, radii.r5, radii.r5, radii.r5];
  const stack = fitted.map((rad, index) => classic[index] + (rad - classic[index]) * opened);
  const capInk = Math.max(stack[0] + 8, cap * 0.98);
  const next = steps >= 1 ? stack[5] : capInk;
  const bump = Math.min(stack[4] * 0.16, Math.max(0, next - stack[4]) * 0.82);
  const outerInk = Math.max(stack[4] + bump, stack[Math.min(7, 4 + Math.max(0, Math.floor(steps)))], radii.r5);
  const keep = (slot: number) => {
    for (const morph of picture.morphs) {
      if (morph.slot === slot) return 1 - Math.min(1, Math.max(0, morph.amount));
    }
    return 1;
  };
  const hole = Math.max(0, stack[0] * 0.72);
  ctx.save();
  paint(stack[0], (0.2 + bright * 0.8) * keep(0), bright, edge, halo, true);
  if (followIn > 0.02) {
    paint(
      stack[1],
      followIn * (0.28 + follow.white * 0.72) * keep(1),
      follow.white,
      follow.teeth,
      follow.glow,
      true,
    );
  }
  const later = (amount: number, rad: number, sign: number) => {
    if (amount <= 0.02) return;
    const arrived = Math.min(1, amount);
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    bloom(rad, Math.min(maxBloom, 18 + flare * 24), arrived * Math.min(0.42, 0.12 + flare * 0.06));
    ctx.strokeStyle = "rgb(255, 255, 255)";
    ctx.shadowBlur = 0;
    ctx.globalAlpha = presence * arrived * Math.min(0.8, 0.22 + flare * 0.1);
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    addRing(rad);
    ctx.stroke();
    if (sign > 0) ripple(rad, arrived, "sine2");
    const arc = sign * spin * 0.42;
    ctx.globalAlpha = presence * arrived * Math.min(1, 0.5 + flare * 0.1);
    ctx.lineWidth = 2;
    ctx.beginPath();
    addRing(rad, arc - 0.5, arc + 0.5);
    ctx.stroke();
    ctx.restore();
  };
  if (third > 0.02) {
    const ring3 = stack[2];
    const arrive = Math.min(1, third) * keep(2);
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    bloom(ring3, Math.min(maxBloom, 24 + flare * 32), arrive * Math.min(0.55, 0.18 + flare * 0.08));
    ctx.strokeStyle = "rgb(255, 255, 255)";
    ctx.shadowBlur = 0;
    ctx.globalAlpha = presence * arrive * Math.min(0.9, 0.28 + flare * 0.12);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    addRing(ring3);
    ctx.stroke();
    ripple(ring3, arrive, "sine");
    const sweep = -spin * 0.42;
    ctx.shadowBlur = 0;
    ctx.globalAlpha = presence * arrive * Math.min(1, 0.55 + flare * 0.1);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "rgb(255, 255, 255)";
    ctx.beginPath();
    addRing(ring3, sweep - 0.55, sweep + 0.55);
    ctx.stroke();
    ctx.restore();
  }
  later(fourth * keep(3), stack[3], 1);
  later(fifth * keep(4), stack[4], -1);
  if (fifth > 0.02 && picture.koch.on) {
    const scaled = steps > 0 && steps < 1 ? steps * KOCH_LEVELS : 0;
    const fade = picture.koch.levels <= 1 || steps >= 1 ? 1 : scaled - Math.floor(scaled);
    paintKoch(ctx, cx, cy, stack[4], bump, picture.koch.levels, fade, spin, presence * fifth * keep(4));
  }
  const motif = Math.min(0.9, 0.55 + flare * 0.1) * presence * Math.min(1, Math.max(fifth, steps >= 1 ? 1 : 0));
  if (steps >= 1) {
    paintApollo(ctx, cx, cy, stack[5], capInk, steps, spin, motif * keep(5));
  }
  if (steps >= 2) {
    paintTorus(ctx, cx, cy, stack[6], capInk, spin, motif * keep(6));
  }
  if (steps >= 3) {
    paintSpiro(ctx, cx, cy, stack[7], picture.spiro.loops, spin * 0.65, motif * keep(7));
  }
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgb(255, 255, 255)";
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.35;
  for (const morph of picture.morphs) {
    if (morph.amount <= 0.02 || morph.slot >= stack.length) continue;
    const rad = stack[morph.slot];
    ctx.globalAlpha = presence * Math.min(1, morph.amount) * Math.min(0.95, 0.62 + flare * 0.1);
    strokeMorph(ctx, cx, cy, rad, morph.kind, morph.shape, morph.seed, morph.slot, spin);
    if (morph.kind === "reuleaux" && morph.amount > 0.4) {
      ctx.globalAlpha = presence * ((morph.amount - 0.4) / 0.6) * 0.45;
      strokeMorph(ctx, cx, cy, rad * 1.16, morph.kind, morph.shape, morph.seed, morph.slot, spin);
    }
  }
  ctx.restore();
  ctx.restore();
  if (layer && ringLayer) {
    if (!(suckNow > 0)) {
      const glowReach = maxBloom * glowSpread;
      const feather = glowSpread > 1
        ? Math.min(220, Math.max(140, glowReach * 0.45))
        : Math.min(56, Math.max(30, (outerInk + glowReach) * 0.1), (outerInk + glowReach) * 0.4);
      softenRingBounds(layer, cx, cy, outerInk + glowReach, hole, stack[0], feather);
    }
    host.save();
    host.setTransform(1, 0, 0, 1, 0, 0);
    host.drawImage(ringLayer, 0, 0);
    host.restore();
  }
}

function strokeSolid(
  ctx: CanvasRenderingContext2D,
  solid: Solid,
  scale: number,
  alpha: number,
  still: boolean,
  mesh: Wireframe | undefined,
  mapPoint: (x: number, y: number) => { x: number; y: number },
): void {
  const model = mesh ?? WIREFRAMES[solid.kind];
  if (!model || alpha < 0.008) return;
  const angle = still ? solid.spin : solid.spin + solid.age * (0.45 + solid.charge * 0.85);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = "rgb(255, 250, 244)";
  ctx.lineWidth = 1.15 + Math.min(2.4, solid.charge * 0.35);
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(255, 236, 214, 0.8)";
  ctx.shadowBlur = solid.charge > 0.35 ? 3 + solid.charge * 6 : 0;
  ctx.beginPath();
  for (const [from, to] of model.edges) {
    const start = model.verts[from];
    const end = model.verts[to];
    if (!start || !end) continue;
    const a = projectPoint(turnPoint(start, solid.tilt, angle), solid.x, solid.y, solid.size * scale);
    const b = projectPoint(turnPoint(end, solid.tilt, angle), solid.x, solid.y, solid.size * scale);
    const startAt = mapPoint(a.x, a.y);
    const endAt = mapPoint(b.x, b.y);
    ctx.moveTo(startAt.x, startAt.y);
    ctx.lineTo(endAt.x, endAt.y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSolids(
  ctx: CanvasRenderingContext2D,
  presence: number,
  held: number,
  dt: number,
  still: boolean,
): void {
  const keep: Solid[] = [];
  const boxes = blockedBoxes(window.innerWidth || 1, window.innerHeight || 1);
  for (const solid of solids) {
    solid.age += dt;
    if (!still) {
      solid.x += solid.vx * dt;
      solid.y += solid.vy * dt;
    }
    const evolved = solid.evolved;
    const swell = evolved ? 1 : 1 + (solid.age / solid.span) ** 2 * solid.charge * 1.35;
    shoveOffAll(solid, shapeReach(solid.size, swell), boxes);
    if (evolved) {
      if (solid.age >= 1.15) {
        if (!still) burstSolid(solid);
        continue;
      }
      const alpha = Math.min(1, solid.age / 0.16) * Math.min(1, 0.35 + held) * presence;
      strokeSolid(ctx, solid, 1, alpha, still, undefined, suckMap);
      keep.push(solid);
      continue;
    }
    if (solid.age >= solid.span) continue;
    const life = Math.sin((solid.age / solid.span) * Math.PI);
    const alpha = life * Math.min(1, 0.2 + held * 0.85 + solid.charge * 0.15) * presence;
    strokeSolid(ctx, solid, swell, alpha, still, undefined, suckMap);
    keep.push(solid);
  }
  solids = keep;
}

/** One icosahedron from 120 steady answers, one dodecahedron from 180. Both leave when momentum falls back under the gate. */
function drawPlatonic(
  ctx: CanvasRenderingContext2D,
  presence: number,
  earned: number,
  width: number,
  height: number,
  dt: number,
  still: boolean,
): void {
  if (platonic.length === 0) {
    platonic = [
      { mesh: ICOSAHEDRON, gate: 120, x: width * 0.22, y: height * 0.3, vx: 16, vy: 11, size: 76, spin: 0.6, tilt: 0.7 },
      { mesh: DODECAHEDRON, gate: 180, x: width * 0.78, y: height * 0.68, vx: -14, vy: -9, size: 82, spin: 1.4, tilt: 0.85 },
    ];
  }
  const boxes = blockedBoxes(width, height);
  for (const guest of platonic) {
    if (!still) {
      guest.x += guest.vx * dt;
      guest.y += guest.vy * dt;
      guest.spin += dt * 0.4;
    }
    const reach = shapeReach(guest.size);
    if (guest.x < reach) {
      guest.x = reach;
      guest.vx = Math.abs(guest.vx);
    }
    if (guest.x > width - reach) {
      guest.x = width - reach;
      guest.vx = -Math.abs(guest.vx);
    }
    if (guest.y < reach) {
      guest.y = reach;
      guest.vy = Math.abs(guest.vy);
    }
    if (guest.y > height - reach) {
      guest.y = height - reach;
      guest.vy = -Math.abs(guest.vy);
    }
    const carrier: Solid = {
      kind: 0,
      x: guest.x,
      y: guest.y,
      vx: guest.vx,
      vy: guest.vy,
      size: guest.size,
      age: 0,
      span: 1,
      spin: guest.spin,
      tilt: guest.tilt,
      charge: 0.45,
      evolved: false,
    };
    shoveOffAll(carrier, reach, boxes);
    guest.x = carrier.x;
    guest.y = carrier.y;
    guest.vx = carrier.vx;
    guest.vy = carrier.vy;
    if (earned < guest.gate * momentumScale) continue;
    strokeSolid(ctx, carrier, 1, presence * 0.9, still, guest.mesh, suckMap);
  }
}

function drawEmbers(ctx: CanvasRenderingContext2D, dt: number, still: boolean): void {
  const keep: Ember[] = [];
  for (const ember of embers) {
    ember.age += dt;
    if (ember.age >= ember.span) continue;
    if (!still) {
      ember.x += ember.vx * dt;
      ember.y += ember.vy * dt;
      ember.vy += 36 * dt;
    }
    const life = 1 - ember.age / ember.span;
    const red = Math.round(255);
    const green = Math.round(244 - ember.warm * 70);
    const blue = Math.round(220 - ember.warm * 140);
    ctx.save();
    ctx.globalAlpha = Math.max(0, life);
    ctx.strokeStyle = `rgb(${red}, ${green}, ${blue})`;
    ctx.lineWidth = 1.2;
    const head = suckMap(ember.x, ember.y);
    const tail = suckMap(ember.x - ember.vx * 0.04, ember.y - ember.vy * 0.04);
    ctx.beginPath();
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(tail.x, tail.y);
    ctx.stroke();
    ctx.restore();
    keep.push(ember);
  }
  embers = keep;
}

/** A plate under one label. Narrower than the text, centered on it. */
function layoutHudPlate(plate: HTMLDivElement, node: Element | null): void {
  if (!(node instanceof HTMLElement) || Number.parseFloat(getComputedStyle(node).opacity) < 0.08) {
    plate.style.opacity = "0";
    return;
  }
  const rect = node.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) {
    plate.style.opacity = "0";
    return;
  }
  const width = rect.width * 0.5;
  const left = rect.left + (rect.width - width) / 2;
  plate.style.opacity = "1";
  plate.style.left = `${left}px`;
  plate.style.top = `${rect.top}px`;
  plate.style.width = `${width}px`;
  plate.style.height = `${rect.height}px`;
}

/** Score and sound plates sit under the ring canvas. Phones never had this cutout. */
function syncHudPlates(): void {
  if (phoneCanvas()) return;
  if (!scorePlate) {
    scorePlate = document.createElement("div");
    scorePlate.className = "hud-plate";
    scorePlate.setAttribute("aria-hidden", "true");
    document.body.prepend(scorePlate);
  }
  if (!soundPlate) {
    soundPlate = document.createElement("div");
    soundPlate.className = "hud-plate";
    soundPlate.setAttribute("aria-hidden", "true");
    document.body.prepend(soundPlate);
  }
  layoutHudPlate(scorePlate, document.querySelector(".status"));
  layoutHudPlate(soundPlate, document.querySelector("#mute"));
}

function clearHudPlates(): void {
  scorePlate?.remove();
  soundPlate?.remove();
  scorePlate = null;
  soundPlate = null;
}

function paintAmbient(now: number): void {
  const canvas = ambientCanvas;
  if (!canvas) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ctx = prepareBitmap(canvas, width, height);
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);
  const still = prefersStill();
  const later = ambientLevel >= 2;
  const dt = ambientStamp === 0 ? 0.016 : Math.min(0.05, (now - ambientStamp) / 1000);
  ambientStamp = now;
  const elapsed = ambientSince === 0 ? 0 : (now - ambientSince) / 1000;
  const presence = appearAmount(elapsed);
  const seen = presence >= 0.08;
  if (ambientSteady <= 0) stageAnchor = seen ? 0 : -1;
  else if (seen && stageAnchor < 0) stageAnchor = steadyPinned ? 0 : ambientSteady;
  const earned = stageAnchor < 0 ? 0 : Math.max(0, ambientSteady - stageAnchor);
  if (steadyPinned || still) shown = earned;
  else {
    const rising = earned > shown;
    shown += (earned - shown) * (1 - Math.exp(-dt / (rising ? 0.85 : 3.2)));
  }
  const stage = ringStage(shown);
  if (steadyPinned || still) {
    surge = stage.surge ? 1 : 0;
    thirdIn = stage.third ? 1 : 0;
    fourthIn = stage.fourth ? 1 : 0;
    fifthIn = stage.fifth ? 1 : 0;
  } else {
    surge = stepSurge(surge, stage.surge, dt);
    const ringsGlowing = stage.third && presence > 0.65 && surge > 0.2;
    const stepped = stepThird(thirdIn, glowHold, ringsGlowing, dt);
    thirdIn = stepped.third;
    glowHold = stepped.hold;
    const fourthReady = stage.fourth && presence > 0.65 && surge > 0.2;
    const fourthStep = stepThird(fourthIn, fourthHold, fourthReady, dt);
    fourthIn = fourthStep.third;
    fourthHold = fourthStep.hold;
    const fifthReady = stage.fifth && presence > 0.65 && surge > 0.2;
    const fifthStep = stepThird(fifthIn, fifthHold, fifthReady, dt);
    fifthIn = fifthStep.third;
    fifthHold = fifthStep.hold;
  }
  if (!still) {
    // Same clock in normal play and in the steady preview. Reduced motion leaves it frozen.
    ringSpin += dt * (0.06 + stage.white * 0.12 + stage.teeth * 0.4 + stage.glow * 0.9 + Math.min(surge, 3) * 0.8);
    gyroRoll += dt * (0.22 + stage.white * 1.35 + stage.glow * 2.4 + Math.min(surge, 3) * 1.4);
    gyroWobble += dt * (0.18 + stage.white * 0.9 + stage.glow * 1.5);
    solidBudget += (stage.shapes * 0.28 + Math.min(surge, 2) * 0.35) * dt;
    const room = Math.min(18, 6 + Math.floor(surge * 3));
    while (solidBudget >= 1 && solids.length < room) {
      spawnSolid(width, height, surge, thirdIn > 0.22);
      solidBudget -= 1;
    }
  }
  ctx.save();
  ctx.globalAlpha = presence;
  if (later) {
    // Screen-space sky. It is not a ring sample, so a suck would leave it lit
    // across the canvas after every mapped point has reached the center.
    if (!(ambientSuck > 0)) {
      const wash = ctx.createRadialGradient(width * 0.5, 0, 8, width * 0.5, height * 0.15, Math.max(width, height) * 0.75);
      wash.addColorStop(0, `rgba(90, 150, 210, ${Math.min(0.22, 0.02 + ambientEnergy * 0.08 + ambientLevel * 0.006)})`);
      wash.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, height);
    }
    const drift = 0.35 + ambientEnergy * 1.35;
    for (const mote of motes) {
      if (!still) {
        mote.y -= mote.v * drift;
        mote.x += Math.sin(now / 900 + mote.hue) * (0.12 + ambientEnergy * 0.2);
        if (mote.y < -8) {
          mote.y = height + 8;
          mote.x = Math.random() * width;
        }
      }
      const moteAt = suckMap(mote.x, mote.y);
      ctx.fillStyle = `hsla(${mote.hue}, 70%, 76%, ${0.08 + ambientEnergy * 0.22})`;
      ctx.beginPath();
      ctx.arc(moteAt.x, moteAt.y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (!still) {
    const sparkStage = ringStage(shown);
    const rate = presence * (0.08 + sparkStage.glow * 1.05);
    sparkBudget += rate * dt;
    while (sparkBudget >= 1 && sparks.length < 180) {
      burstSpark(width, height, sparkStage.glow);
      sparkBudget -= 1;
    }
    const keep: Spark[] = [];
    for (const spark of sparks) {
      spark.life -= dt;
      if (spark.life <= 0) continue;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vx *= 0.985;
      spark.vy *= 0.985;
      const alpha = (spark.life / spark.max) * 0.8;
      const light = spark.sat < 20 ? 94 : 70;
      ctx.strokeStyle = `hsla(${spark.hue}, ${spark.sat}%, ${light}%, ${alpha})`;
      ctx.lineWidth = spark.width;
      const sparkAt = suckMap(spark.x, spark.y);
      const sparkTail = suckMap(spark.x - spark.vx * spark.tail, spark.y - spark.vy * spark.tail);
      ctx.beginPath();
      ctx.moveTo(sparkAt.x, sparkAt.y);
      ctx.lineTo(sparkTail.x, sparkTail.y);
      ctx.stroke();
      keep.push(spark);
    }
    sparks = keep;
  }
  ctx.restore();
  const stageNow = ringStage(shown);
  if (splitRings(ambientLevel)) {
    const layout = sideRingLayout(width, height);
    const lifted = dockedCenterY(height);
    if (lifted !== null) {
      layout.left.y = lifted;
      layout.right.y = lifted;
    }
    const sideBound = layout.reach / 0.4;
    const sideRadius = layout.reach * 0.42;
    drawMomentumRings(
      ctx,
      layout.left.x,
      layout.left.y,
      sideRadius,
      presence,
      stageNow.white,
      stageNow.teeth,
      ringSpin,
      still,
      stageNow.glow,
      surge,
      thirdIn,
      fourthIn,
      fifthIn,
      sideBound,
      layout.halo,
      shown,
      layout.reach,
    );
    paintGyro(ctx, {
      cx: layout.right.x,
      cy: layout.right.y,
      reach: layout.reach,
      presence,
      white: stageNow.white,
      teeth: stageNow.teeth,
      glow: stageNow.glow,
      surge,
      roll: gyroRoll,
      wobble: gyroWobble,
      third: thirdIn,
      fourth: fourthIn,
      fifth: fifthIn,
      still,
      suck: ambientSuck,
    });
  } else {
    const bound = Math.min(width, height);
    const clock = makeSuckClock(width, height);
    const cx = clock.centerX;
    const docked = dockedCenterY(height);
    // The suck clock center, so the rings fall into their own middle.
    // A phone keypad lifts that center. A computer does not.
    const cy = docked ?? clock.centerY;
    // A fifth larger than the old cap, but not past the far corner of the screen.
    const planar = 1.2;
    const viewport = Math.hypot(cx, Math.max(cy, height - cy));
    // Teeth jut about 16% past the stroke. On a computer the cluster sits on the
    // page center, so that ink has to stay on the page. A phone keeps the full
    // reach and the lift above the keypad.
    const pageRoom = Math.min(cx, cy, width - cx, height - cy);
    const fit = docked === null ? Math.max(80, (pageRoom - 18) / 1.16) : viewport;
    const ringBound = Math.min(bound * planar, viewport / 0.4, fit / 0.4);
    const scale = ringBound / Math.max(bound, 1);
    const radius = bound * (0.2 + stageNow.white * 0.015 + stageNow.glow * 0.012) * scale;
    const edgeCap = docked === null ? Math.min(pageRoom - 2, fit * 1.21) : viewport;
    const edgeRoom = Math.min(Math.min(width * 0.46, height * 0.9) * planar, viewport, edgeCap);
    drawMomentumRings(
      ctx,
      cx,
      cy,
      radius,
      presence,
      stageNow.white,
      stageNow.teeth,
      ringSpin,
      still,
      stageNow.glow,
      surge,
      thirdIn,
      fourthIn,
      fifthIn,
      ringBound,
      130,
      shown,
      edgeRoom,
    );
  }
  drawSolids(ctx, presence, Math.max(stageNow.shapes, stageNow.glow * 0.35), still ? 0 : dt, still);
  drawPlatonic(ctx, presence, earned, width, height, still ? 0 : dt, still);
  drawEmbers(ctx, still ? 0 : dt, still);
  syncHudPlates();
}

export function syncAmbient(level: number, driveEnergy = 0, awake = false, driveSteady = 0): void {
  ambientLevel = level;
  ambientEnergy = Math.min(1, Math.max(0, driveEnergy));
  ambientSteady = Math.max(0, driveSteady);
  ambientAwake = awake;
  if (!ambientAwake) {
    ambientStopped = true;
    ambientPaused = false;
    cancelAnimationFrame(ambientFrame);
    ambientCanvas?.remove();
    ambientCanvas = null;
    clearHudPlates();
    motes = [];
    sparks = [];
    sparkBudget = 0;
    shown = 0;
    stageAnchor = -1;
    ambientSteady = 0;
    surge = 0;
    thirdIn = 0;
    glowHold = 0;
    fourthIn = 0;
    fourthHold = 0;
    fifthIn = 0;
    fifthHold = 0;
    ringSpin = 0;
    gyroRoll = 0;
    gyroWobble = 0;
    solidBudget = 0;
    solids = [];
    platonic = [];
    embers = [];
    ambientSince = 0;
    ambientStamp = 0;
    return;
  }
  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  const count = level >= 2 ? Math.round(6 + ambientEnergy * 20 + Math.max(0, level - 1) * 2) : 0;
  if (level >= 2) {
    sparks = [];
    sparkBudget = 0;
  }
  if (!ambientCanvas) {
    ambientSince = performance.now();
    ambientCanvas = document.createElement("canvas");
    ambientCanvas.className = "ambient";
    ambientCanvas.setAttribute("aria-hidden", "true");
    const host = document.getElementById("app") ?? document.body;
    host.prepend(ambientCanvas);
    ambientStopped = false;
    const loop = (now: number) => {
      if (ambientStopped || !ambientCanvas) return;
      ambientFrame = requestAnimationFrame(loop);
      // Paused covers the tease card. Suck frames come from setAmbientSuckProgress.
      if (document.hidden || ambientPaused) return;
      paintAmbient(now);
    };
    ambientFrame = requestAnimationFrame(loop);
  }
  if (count === 0) motes = [];
  while (motes.length < count) motes.push(makeMote(width, height));
  if (motes.length > count) motes.length = count;
}
