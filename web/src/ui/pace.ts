import { TIERS } from "../state/progression";
import type { TierId } from "../types";

export interface PaceSnapshot {
  energy: number;
  awake: boolean;
  /** 0 is a slow line, 1 is a fast one. This eases toward the latest pace. */
  tempo: number;
  /** The circles and the music have begun their fade. */
  bloom: boolean;
  /** Right answers in a row at a steady pace, counted after the rings appear. */
  steady: number;
}

/** What the player is solving. Digit count matters as much as the topic. */
export interface PaceLoad {
  tierId: TierId;
  op?: "add" | "sub" | "mul" | "div";
  digits?: number;
  dividendDigits?: number;
  divisorDigits?: number;
}

export interface PaceWindow {
  /** A fluent answer at this gap is full tempo. */
  fastMs: number;
  /** A gap this long is a stop. */
  slowMs: number;
  /** Correct answers inside this gap keep a quick run alive. */
  quickMs: number;
  /** Thinking shorter than this does not drain the tempo. */
  idleMs: number;
}

/** Easy trims a miss. Medium and hard still clear the streak. */
export type PaceMomentum = "easy" | "medium" | "hard";

let paceMomentum: PaceMomentum = "medium";
/**
 * Phone taps take longer than a keyboard answer. Stretch every window by this
 * much while touch input is on, so a normal solve still brightens the rings.
 */
const TOUCH_PACE_SCALE = 2.6;
let paceTouch = false;
let stamps: number[] = [];
let energy = 0;
let awake = false;
let tempo = 0;
let tempoTarget = 0;
let solved = 0;
let bloom = false;
let steady = 0;
let paceGap = 0;
let lastTick = 0;
let activeLevel = 1;
let load: PaceLoad | null = null;
/** Set while the singularity holds the clock. Null means the clock is running. */
let paceFrozenAt: number | null = null;
/** Test mode climbs and never retreats. */
let paceTesting = false;
/** Steady already lost in the current idle pause. Caps one pause. */
let decayLost = 0;

/** Idle grace before the rings start backing off, in milliseconds. */
const IDLE_GRACE_MS = 2000;
/** Steady answers per second at the instant the grace ends. */
const DECAY_R0 = 3.8;
/** How fast that rate tapers, in seconds. */
const DECAY_TAU = 2.2;
/** One pause can shed about this many steady answers, then it stops. */
const DECAY_CAP = DECAY_R0 * DECAY_TAU;
/** Each correct answer in test mode counts as this many steady steps. */
const TEST_CLIMB = 4;

export function resetPace(): void {
  stamps = [];
  energy = 0;
  awake = false;
  tempo = 0;
  tempoTarget = 0;
  solved = 0;
  bloom = false;
  steady = 0;
  paceGap = 0;
  lastTick = 0;
  activeLevel = 1;
  load = null;
  paceFrozenAt = null;
  paceMomentum = "medium";
  paceTesting = false;
  decayLost = 0;
}

export function setPaceTesting(on: boolean): void {
  paceTesting = on;
}

/** Dev preview. In memory only. Does not change how a normal answer is scored. */
export function seekSteady(value: number): number {
  const n = Number.isFinite(value) ? value : 0;
  steady = Math.max(0, Math.min(1_000_000, n));
  if (steady > 0) {
    bloom = true;
    awake = true;
  }
  return steady;
}

export function setPaceMomentum(level: PaceMomentum): void {
  paceMomentum = level;
}

/** Widen the fluent window while the on-screen keypad is the input. */
export function setPaceTouch(on: boolean): void {
  paceTouch = on;
}

/**
 * Hold tempo and the steady-answer clock. `thawPace` shifts every stored
 * timestamp forward by the paused span, so the gap is not a stall.
 */
export function freezePace(now: number): PaceSnapshot {
  if (paceFrozenAt === null) paceFrozenAt = now;
  return snapshot();
}

/** Release a freeze started at an earlier `now`. A second call is a no-op. */
export function thawPace(now: number): PaceSnapshot {
  if (paceFrozenAt === null) return snapshot();
  const delta = now - paceFrozenAt;
  paceFrozenAt = null;
  if (delta > 0) {
    for (let index = 0; index < stamps.length; index += 1) stamps[index] += delta;
    if (lastTick > 0) lastTick += delta;
  }
  return snapshot();
}

/**
 * Momentum fields the song picker can put back.
 * `stamps` is a copy. Callers treat the object as a snapshot, not a live view.
 */
export interface MomentumClock {
  energy: number;
  tempo: number;
  tempoTarget: number;
  steady: number;
  paceGap: number;
  decayLost: number;
  stamps: number[];
  lastTick: number;
}

export function readMomentumClock(): MomentumClock {
  return {
    energy,
    tempo,
    tempoTarget,
    steady,
    paceGap,
    decayLost,
    stamps: stamps.slice(),
    lastTick,
  };
}

/**
 * Put the clock back to a saved answer, then forgive the wait since that answer.
 * The last stamp lands on `now`, so idle decay does not resume at the old gap.
 * Pair with `freezePace` while a menu is open and `thawPace` when it closes.
 */
export function writeMomentumClock(snapshot: MomentumClock, now: number): void {
  energy = snapshot.energy;
  tempo = snapshot.tempo;
  tempoTarget = snapshot.tempoTarget;
  steady = snapshot.steady;
  paceGap = snapshot.paceGap;
  decayLost = snapshot.decayLost;
  const saved = snapshot.stamps.slice();
  if (saved.length > 0 && Number.isFinite(now)) {
    const delta = now - saved[saved.length - 1];
    stamps = saved.map((stamp) => stamp + delta);
  } else {
    stamps = saved;
  }
  lastTick = Number.isFinite(now) ? now : snapshot.lastTick;
}

/** Remember the problem on screen so a hard one can be fluent without being fast. */
export function setPaceLoad(next: PaceLoad): void {
  load = next;
}

function clampDigits(value: number | undefined, lo: number, hi: number): number {
  const digits = Math.round(value ?? lo);
  if (digits < lo) return lo;
  if (digits > hi) return hi;
  return digits;
}

/**
 * Clock time for a fluent answer.
 * One-digit addition is the quick reference. Two-digit work, and especially
 * multiplication, gets more time. Roots stay quick because the answers are short.
 */
export function fastGapMs(next: PaceLoad): number {
  if (next.tierId === "arithmetic") {
    const op = next.op ?? "add";
    if (op === "div") {
      const dividend = clampDigits(next.dividendDigits, 2, 8);
      const divisor = clampDigits(next.divisorDigits, 1, dividend);
      return 1000 + (dividend - 2) * 850 + (divisor - 1) * 700;
    }
    const digits = clampDigits(next.digits, 1, op === "mul" ? 7 : 8);
    if (op === "mul") return 850 + (digits - 1) * 1500;
    return 700 + (digits - 1) * 950;
  }
  const byTier: Record<Exclude<TierId, "arithmetic">, number> = {
    roots: 1050,
    "number-foundations": 1600,
    "number-sets": 1800,
    "pre-algebra": 2300,
    "algebra-1": 3400,
    "algebra-2": 4600,
    geometry: 4200,
    trigonometry: 3200,
    precalculus: 5400,
    calculus: 7000,
    "linear-algebra": 8200,
    multivariable: 9400,
    "vector-calculus": 10200,
    "differential-equations": 10200,
    probability: 11400,
    "intermediate-linear-algebra": 12600,
    "convex-optimization": 13800,
    statistics: 15000,
    "stochastic-processes": 15600,
    tensors: 16200,
    "tensor-calculus": 16800,
    "matrix-calculus": 17400,
    "point-set-topology": 18600,
    "general-topology": 19000,
    "differential-topology": 19400,
    "abstract-algebra-groups": 19800,
    "algebraic-geometry": 20200,
    "quantum-mechanics": 20600,
    "algebraic-topology": 20800,
    "real-analysis": 20900,
    "partial-differential-equations": 20950,
    combinatorics: 21000,
    "discrete-math": 22200,
    "differential-geometry": 23400,
    "complex-analysis": 24600,
  };
  return byTier[next.tierId];
}

function laterTopic(next: PaceLoad): boolean {
  return (
    next.tierId !== "arithmetic" &&
    next.tierId !== "roots" &&
    next.tierId !== "number-foundations" &&
    next.tierId !== "number-sets"
  );
}

/**
 * One-digit addition is still the reference. Harder problems stretch by the same
 * ratio. Pre-algebra and later get a longer fluent window: those answers take
 * longer, and a streak still has to hold before it fills.
 */
export function paceWindow(next: PaceLoad): PaceWindow {
  const base = fastGapMs(next);
  const later = laterTopic(next);
  const fastMs = base * (later ? 3.05 : 1.75);
  const span = fastMs * (later ? 9.2 : 4025 / 700);
  return {
    fastMs,
    slowMs: fastMs + span,
    quickMs: Math.max(3500, base * (later ? 4.8 : 2.5)),
    idleMs: Math.max(1200, fastMs * (later ? 2.6 : 1.5)),
  };
}

function loadFromLevel(level: number): PaceLoad {
  const step = Math.min(14, Math.max(1, Math.round(level)));
  const tier = TIERS.find((item) => item.level === step);
  if (!tier || tier.id === "arithmetic") return { tierId: "arithmetic", op: "add", digits: 1 };
  return { tierId: tier.id };
}

function scaleWindow(window: PaceWindow): PaceWindow {
  if (!paceTouch) return window;
  return {
    fastMs: window.fastMs * TOUCH_PACE_SCALE,
    slowMs: window.slowMs * TOUCH_PACE_SCALE,
    quickMs: window.quickMs * TOUCH_PACE_SCALE,
    idleMs: window.idleMs * TOUCH_PACE_SCALE,
  };
}

function currentWindow(level = activeLevel): PaceWindow {
  return scaleWindow(paceWindow(load ?? loadFromLevel(level)));
}

/** Later topics, and harder arithmetic, get more time before an answer counts as slow. */
export function quickWindowMs(level: number): number {
  return paceWindow(loadFromLevel(level)).quickMs;
}

function clamp(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function snapshot(): PaceSnapshot {
  return { energy, awake, tempo, bloom, steady };
}

/** Ring gates, in steady answers on medium. Easy and hard scale them. */
const STAGE_MARKS = [14, 24, 34, 40, 42, 84, 126];

function momentumScale(): number {
  if (paceMomentum === "easy") return 0.7;
  if (paceMomentum === "hard") return 1.1;
  return 1;
}

/**
 * How many steps a slow gap costs, before the per-answer stage cap.
 * A second or two past the current pace costs nothing. Each wider band
 * costs another step.
 */
function slowSteps(gap: number, reference: number): number {
  const easy = paceMomentum === "easy";
  const slack = Math.max(easy ? 3500 : 2000, reference * (easy ? 0.85 : 0.4));
  if (gap <= reference + slack) return 0;
  const overshoot = gap - reference - slack;
  const band = Math.max(easy ? 12000 : 8000, reference * (easy ? 2.2 : 3.2));
  return Math.max(1, Math.ceil(overshoot / band));
}

/**
 * Step the streak back. Below the first ring, each step is one answer.
 * Once a ring stage is on, one answer drops at most one stage on easy
 * and two on medium or hard, so a lapse cannot shed three or four at once.
 */
function retreatSteady(steps: number): void {
  const scale = momentumScale();
  const cap = paceMomentum === "easy" ? 1 : 2;
  let gates = 0;
  for (let step = 0; step < steps && steady > 0; step += 1) {
    let gate = 0;
    for (const mark of STAGE_MARKS) {
      const at = mark * scale;
      if (steady + 1e-9 >= at) gate = at;
    }
    if (gate === 0) {
      steady = Math.max(0, steady - 1);
      continue;
    }
    if (gates >= cap) break;
    steady = Math.max(0, gate - 0.05);
    gates += 1;
  }
}

/**
 * Count a right answer only after the rings are already up.
 * The first measured gap sets the pace, unless it is already a stop.
 * A short hesitation keeps building. A longer gap steps the rings down,
 * and a still longer one steps once more.
 */
function noteSteady(gap: number): void {
  if (paceTesting) {
    steady += TEST_CLIMB;
    paceGap = paceGap === 0 ? gap : paceGap * 0.65 + gap * 0.35;
    return;
  }
  if (paceGap === 0) {
    const scored = paceTempo(gap, load ?? loadFromLevel(activeLevel));
    if (scored < 0.16) {
      steady = 0;
      return;
    }
    steady = 1;
    paceGap = gap;
    return;
  }
  const steps = slowSteps(gap, paceGap);
  if (steps === 0) {
    steady += 1;
    paceGap = paceGap * 0.65 + gap * 0.35;
    return;
  }
  retreatSteady(steps);
  if (steady === 0) paceGap = 0;
  else paceGap = paceGap * 0.65 + gap * 0.35;
}

/** Buildup takes longer than a slowdown. Neither one jumps. */
function easeTempo(dt: number): void {
  if (dt <= 0) return;
  const rising = tempoTarget > tempo;
  const tau = rising ? 5.82 : 2.4;
  const blend = 1 - Math.exp(-dt / tau);
  tempo = clamp(tempo + (tempoTarget - tempo) * blend);
}

/** Map one gap onto a musical tempo for this problem. Fluent is 1. A long stall is 0. */
export function paceTempo(gap: number, next: PaceLoad): number {
  const window = scaleWindow(paceWindow(next));
  return clamp(1 - (gap - window.fastMs) / (window.slowMs - window.fastMs));
}

/** How many of the latest correct answers arrived inside the quick window. */
function quickRun(windowMs: number): number {
  if (stamps.length === 0) return 0;
  let run = 1;
  for (let index = stamps.length - 1; index > 0; index -= 1) {
    const gap = stamps[index] - stamps[index - 1];
    if (gap > windowMs) break;
    run += 1;
  }
  return run;
}

export function noteAnswer(correct: boolean, level: number, now: number): PaceSnapshot {
  activeLevel = level;
  const window = currentWindow(level);
  const dt = lastTick === 0 ? 0 : Math.min(0.5, (now - lastTick) / 1000);
  if (correct) {
    const prev = stamps.length > 0 ? stamps[stamps.length - 1] : undefined;
    const ringsUp = bloom;
    stamps.push(now);
    solved += 1;
    if (solved >= 2) bloom = true;
    if (stamps.length > 6) stamps.shift();
    if (prev !== undefined) {
      const speed = clamp(1 - (now - prev) / (window.quickMs * 1.5));
      energy = clamp(energy * 0.62 + speed * 0.5 + 0.08);
      tempoTarget = paceTempo(now - prev, load ?? loadFromLevel(level));
      if (ringsUp) noteSteady(now - prev);
    }
    if (!awake && quickRun(window.quickMs) >= 3) awake = true;
    decayLost = 0;
  } else {
    const easy = paceMomentum === "easy";
    energy = clamp(energy - (easy ? 0.14 : 0.22));
    tempoTarget = clamp(tempoTarget - (easy ? 0.22 : 0.35));
    if (!paceTesting) {
      if (easy) steady = Math.max(0, steady - 3);
      else retreatSteady(1);
      if (steady === 0) paceGap = 0;
    }
    decayLost = 0;
    if (stamps.length > 0) stamps.pop();
  }
  easeTempo(dt);
  lastTick = now;
  return snapshot();
}

/** Ease energy down during a pause. Once awake, the session stays awake. */
export function tickPace(now: number): PaceSnapshot {
  if (paceFrozenAt !== null) return snapshot();
  const last = stamps.length > 0 ? stamps[stamps.length - 1] : undefined;
  const dt = lastTick === 0 ? 0 : Math.min(0.5, (now - lastTick) / 1000);
  const window = currentWindow();
  lastTick = now;
  if (last !== undefined && now - last > window.idleMs) {
    const drain = activeLevel >= 3 ? 0.08 : 0.24;
    tempoTarget = clamp(tempoTarget - dt * drain);
  }
  easeTempo(dt);
  if (last !== undefined && now - last > Math.max(6000, window.fastMs * 3)) {
    energy = clamp(energy - dt * 0.07);
  }
  if (last !== undefined) decaySteady(now - last, dt);
  return snapshot();
}

/**
 * After two quiet seconds, steady falls quickly and then the rate dies away.
 * One pause sheds at most DECAY_CAP answers, so a long sit cannot rewind
 * the run back to the first ring.
 */
function decaySteady(idleMs: number, dt: number): void {
  if (paceTesting || dt <= 0 || steady <= 0) return;
  if (idleMs <= IDLE_GRACE_MS) {
    decayLost = 0;
    return;
  }
  const seconds = (idleMs - IDLE_GRACE_MS) / 1000;
  const rate = DECAY_R0 * Math.exp(-seconds / DECAY_TAU);
  const applied = Math.min(rate * dt, Math.max(0, DECAY_CAP - decayLost));
  if (applied <= 0) return;
  decayLost += applied;
  steady = Math.max(0, steady - applied);
  if (steady === 0) paceGap = 0;
}

export function paceNow(): PaceSnapshot {
  return snapshot();
}
