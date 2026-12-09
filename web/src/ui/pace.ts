import { TIERS } from "../state/progression";
import type { TierId } from "../types";

export interface PaceSnapshot {
  energy: number;
  awake: boolean;
  /** 0 is a slow line, 1 is a fast one. This eases toward the latest pace. */
  tempo: number;
  /** The circles and the music have begun their fade. */
  bloom: boolean;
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

let stamps: number[] = [];
let energy = 0;
let awake = false;
let tempo = 0;
let tempoTarget = 0;
let solved = 0;
let bloom = false;
let lastTick = 0;
let activeLevel = 1;
let load: PaceLoad | null = null;

export function resetPace(): void {
  stamps = [];
  energy = 0;
  awake = false;
  tempo = 0;
  tempoTarget = 0;
  solved = 0;
  bloom = false;
  lastTick = 0;
  activeLevel = 1;
  load = null;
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
  };
  return byTier[next.tierId];
}

/**
 * One-digit addition is still the reference. Harder problems stretch by the same
 * ratio. The bar stays within reach of a strong player who is not a sprinter,
 * and a streak still has to hold before it fills.
 */
export function paceWindow(next: PaceLoad): PaceWindow {
  const base = fastGapMs(next);
  const fastMs = base * 1.75;
  const span = fastMs * (4025 / 700);
  return {
    fastMs,
    slowMs: fastMs + span,
    quickMs: Math.max(3500, base * 2.5),
    idleMs: Math.max(1200, fastMs * 1.5),
  };
}

function loadFromLevel(level: number): PaceLoad {
  const step = Math.min(14, Math.max(1, Math.round(level)));
  const tier = TIERS.find((item) => item.level === step);
  if (!tier || tier.id === "arithmetic") return { tierId: "arithmetic", op: "add", digits: 1 };
  return { tierId: tier.id };
}

function currentWindow(level = activeLevel): PaceWindow {
  return paceWindow(load ?? loadFromLevel(level));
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
  return { energy, awake, tempo, bloom };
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
  const window = paceWindow(next);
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
    stamps.push(now);
    solved += 1;
    if (solved >= 2) bloom = true;
    if (stamps.length > 6) stamps.shift();
    if (prev !== undefined) {
      const speed = clamp(1 - (now - prev) / (window.quickMs * 1.5));
      energy = clamp(energy * 0.62 + speed * 0.5 + 0.08);
      tempoTarget = paceTempo(now - prev, load ?? loadFromLevel(level));
    }
    if (!awake && quickRun(window.quickMs) >= 3) awake = true;
  } else {
    energy = clamp(energy - 0.22);
    tempoTarget = clamp(tempoTarget - 0.35);
    if (stamps.length > 0) stamps.pop();
  }
  easeTempo(dt);
  lastTick = now;
  return snapshot();
}

/** Ease energy down during a pause. Once awake, the session stays awake. */
export function tickPace(now: number): PaceSnapshot {
  const last = stamps.length > 0 ? stamps[stamps.length - 1] : undefined;
  const dt = lastTick === 0 ? 0 : Math.min(0.5, (now - lastTick) / 1000);
  const window = currentWindow();
  lastTick = now;
  if (last !== undefined && now - last > window.idleMs) {
    tempoTarget = clamp(tempoTarget - dt * 0.24);
  }
  easeTempo(dt);
  if (last !== undefined && now - last > Math.max(6000, window.fastMs * 3)) {
    energy = clamp(energy - dt * 0.07);
  }
  return snapshot();
}

export function paceNow(): PaceSnapshot {
  return snapshot();
}
