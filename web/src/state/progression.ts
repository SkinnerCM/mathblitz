import type { TierId } from "../types";

export const SCORE_STEP = 100;

export interface Tier {
  id: TierId;
  level: number;
  title: string;
  minScore: number;
  summary: string;
}

export interface Progress {
  score: number;
  highWater: number;
  /** Correct answers on each topic. A later topic stays locked until the one before it has enough of these. */
  solved: Partial<Record<TierId, number>>;
}

export interface Scored {
  progress: Progress;
  delta: number;
  unlocked: Tier[];
}

const TOPIC_BASE: readonly Omit<Tier, "minScore">[] = [
  { id: "arithmetic", level: 1, title: "Arithmetic", summary: "Addition, subtraction, multiplication, and division." },
  { id: "roots", level: 2, title: "Roots & Exponents", summary: "Square roots, cube roots, and integer powers." },
  { id: "pre-algebra", level: 3, title: "Pre-algebra", summary: "Evaluate, combine like terms, and one-step equations." },
  { id: "algebra-1", level: 4, title: "Algebra 1", summary: "Linear equations, slope, and function values." },
  { id: "algebra-2", level: 5, title: "Algebra 2", summary: "Quadratics, logarithms, and exponent rules." },
  { id: "geometry", level: 6, title: "Geometry", summary: "Area, perimeter, circles, and right triangles." },
  { id: "trigonometry", level: 7, title: "Trigonometry", summary: "Special angles and right-triangle ratios." },
  { id: "precalculus", level: 8, title: "Pre-calculus", summary: "Sequences, composition, and average rate of change." },
  { id: "calculus", level: 9, title: "Calculus", summary: "Derivatives, integrals, limits, and series." },
  { id: "linear-algebra", level: 10, title: "Linear Algebra", summary: "Matrices, determinants, and vectors." },
  { id: "multivariable", level: 11, title: "Multivariable Calculus", summary: "Partial derivatives, gradients, limits, and multiple integrals." },
  { id: "vector-calculus", level: 12, title: "Vector Calculus", summary: "Normals, divergence, curl, and line integrals." },
  { id: "differential-equations", level: 13, title: "Differential Equations", summary: "First-order ODEs, characteristic roots, and slope fields." },
  { id: "probability", level: 14, title: "Probability", summary: "Counting, conditional probability, and expectation." },
  { id: "intermediate-linear-algebra", level: 15, title: "Intermediate Linear Algebra", summary: "Orthogonal complements, Gram-Schmidt, rank-nullity, and the spectral theorem." },
  { id: "convex-optimization", level: 16, title: "Convex Optimization", summary: "Convexity, gradient steps, and simple constraints." },
  { id: "statistics", level: 17, title: "Statistics", summary: "Standard errors, intervals, and hypothesis tests." },
  { id: "tensors", level: 18, title: "Tensors", summary: "Order, outer products, contraction, and Kronecker products." },
  { id: "matrix-calculus", level: 19, title: "Matrix Calculus", summary: "Gradients, Jacobians, and derivatives of det and trace." },
  { id: "point-set-topology", level: 20, title: "Point-set Topology", summary: "Open sets, continuity, connectedness, and compactness." },
  { id: "abstract-algebra-groups", level: 21, title: "Abstract Algebra: Groups", summary: "Cayley tables, orders, cosets, and small symmetric groups." },
];

/** Arithmetic stays at 100. Each later topic is worth double the one before it. */
export function pointsFor(level: number): number {
  const step = Math.min(TOPIC_BASE.length, Math.max(1, Math.round(level)));
  return SCORE_STEP * 2 ** (step - 1);
}

/**
 * Correct answers required on this topic before the next one may open.
 * Arithmetic asks for six, so the session can wake on the third correct answer
 * and Roots & Exponents waits for three more. After that, each topic asks for two more than the last.
 */
export function clearsToAdvance(level: number): number {
  const step = Math.min(TOPIC_BASE.length - 1, Math.max(1, Math.round(level)));
  if (step === 1) return 6;
  return 4 + 2 * (step - 1);
}

function withThresholds(): Tier[] {
  let score = 0;
  return TOPIC_BASE.map((topic) => {
    const tier: Tier = { ...topic, minScore: score };
    if (topic.level < TOPIC_BASE.length) score += pointsFor(topic.level) * clearsToAdvance(topic.level);
    return tier;
  });
}

export const TIERS: readonly Tier[] = withThresholds();

export function freshProgress(): Progress {
  return { score: 0, highWater: 0, solved: {} };
}

export function tierById(id: TierId): Tier {
  const tier = TIERS.find((item) => item.id === id);
  if (!tier) throw new Error(`Unknown tier ${id}`);
  return tier;
}

function solvedCount(progress: Progress, id: TierId): number {
  const value = progress.solved?.[id] ?? 0;
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value));
}

function scoreOf(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/** Tier 1 is always open. Each later tier needs the previous topic's solves and the best-score bar. */
export function tierIsOpen(progress: Progress, tier: Tier): boolean {
  if (tier.level === 1) return true;
  const prev = TIERS[tier.level - 2];
  if (!prev || !tierIsOpen(progress, prev)) return false;
  const proved = solvedCount(progress, prev.id) >= clearsToAdvance(prev.level);
  return proved && scoreOf(progress.highWater) >= tier.minScore;
}

export function unlockedTiers(progress: Progress): Tier[] {
  return TIERS.filter((tier) => tierIsOpen(progress, tier));
}

export function highestUnlocked(progress: Progress): Tier {
  const open = unlockedTiers(progress);
  return open[open.length - 1] ?? TIERS[0];
}

function copySolved(solved: Progress["solved"] | undefined): Progress["solved"] {
  const next: Progress["solved"] = {};
  if (!solved) return next;
  for (const tier of TIERS) {
    const count = solvedCount({ score: 0, highWater: 0, solved }, tier.id);
    if (count > 0) next[tier.id] = count;
  }
  return next;
}

export function applyResult(progress: Progress, correct: boolean, tierId: TierId): Scored {
  const tier = tierById(tierId);
  const prevScore = scoreOf(progress.score);
  const prevHigh = scoreOf(progress.highWater);
  const delta = (correct ? 1 : -1) * pointsFor(tier.level);
  const score = prevScore + delta;
  const highWater = Math.max(prevHigh, score);
  const solved = copySolved(progress.solved);
  if (correct) solved[tier.id] = solvedCount(progress, tier.id) + 1;
  const next: Progress = { score, highWater, solved };
  const before = new Set(unlockedTiers(progress).map((item) => item.id));
  const unlocked = unlockedTiers(next).filter((item) => !before.has(item.id));
  return { progress: next, delta, unlocked };
}

/** Open every topic. Used by test mode and the unlock-all command. */
export function withFullUnlock(progress: Progress): Progress {
  const solved = copySolved(progress.solved);
  for (const tier of TIERS) {
    if (tier.level < TIERS.length) {
      solved[tier.id] = Math.max(solved[tier.id] ?? 0, clearsToAdvance(tier.level));
    }
  }
  const top = TIERS[TIERS.length - 1]?.minScore ?? 0;
  return {
    score: Math.max(scoreOf(progress.score), top),
    highWater: Math.max(scoreOf(progress.highWater), top),
    solved,
  };
}
