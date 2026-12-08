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
}

export interface Scored {
  progress: Progress;
  delta: number;
  unlocked: Tier[];
}

export const TIERS: readonly Tier[] = [
  { id: "arithmetic", level: 1, title: "Arithmetic", minScore: 0, summary: "Addition, subtraction, multiplication, and division." },
  { id: "roots", level: 2, title: "Roots & Exponents", minScore: 400, summary: "Square roots, cube roots, and integer powers." },
  { id: "pre-algebra", level: 3, title: "Pre-algebra", minScore: 800, summary: "Evaluate, combine like terms, and one-step equations." },
  { id: "algebra-1", level: 4, title: "Algebra 1", minScore: 1300, summary: "Linear equations, slope, and function values." },
  { id: "algebra-2", level: 5, title: "Algebra 2", minScore: 1800, summary: "Quadratics, logarithms, and exponent rules." },
  { id: "geometry", level: 6, title: "Geometry", minScore: 2400, summary: "Area, perimeter, circles, and right triangles." },
  { id: "trigonometry", level: 7, title: "Trigonometry", minScore: 3000, summary: "Special angles and right-triangle ratios." },
  { id: "precalculus", level: 8, title: "Pre-calculus", minScore: 3700, summary: "Sequences, composition, and average rate of change." },
  { id: "calculus", level: 9, title: "Calculus", minScore: 4500, summary: "Derivatives, integrals, limits, and series." },
  { id: "linear-algebra", level: 10, title: "Linear Algebra", minScore: 5400, summary: "Matrices, determinants, and vectors." },
  { id: "multivariable", level: 11, title: "Multivariable Calculus", minScore: 6400, summary: "Partial derivatives, gradients, limits, and multiple integrals." },
  { id: "vector-calculus", level: 12, title: "Vector Calculus", minScore: 7500, summary: "Normals, divergence, curl, and line integrals." },
  { id: "differential-equations", level: 13, title: "Differential Equations", minScore: 8700, summary: "First-order ODEs, characteristic roots, and slope fields." },
  { id: "probability", level: 14, title: "Probability", minScore: 10000, summary: "Counting, conditional probability, and expectation." },
];

export function freshProgress(): Progress {
  return { score: 0, highWater: 0 };
}

export function tierById(id: TierId): Tier {
  const tier = TIERS.find((item) => item.id === id);
  if (!tier) throw new Error(`Unknown tier ${id}`);
  return tier;
}

/** Tier 1 is always open. Later tiers open from the best score, not the current score. */
export function unlockedTiers(highWater: number): Tier[] {
  const best = Number.isFinite(highWater) ? highWater : 0;
  return TIERS.filter((tier) => tier.level === 1 || best >= tier.minScore);
}

export function highestUnlocked(progress: Progress): Tier {
  const open = unlockedTiers(progress.highWater);
  return open[open.length - 1] ?? TIERS[0];
}

export function applyResult(progress: Progress, correct: boolean): Scored {
  const prevScore = Number.isFinite(progress.score) ? progress.score : 0;
  const prevHigh = Number.isFinite(progress.highWater) ? progress.highWater : 0;
  const delta = correct ? SCORE_STEP : -SCORE_STEP;
  const score = prevScore + delta;
  const highWater = Math.max(prevHigh, score);
  const before = new Set(unlockedTiers(prevHigh).map((tier) => tier.id));
  const unlocked = unlockedTiers(highWater).filter((tier) => !before.has(tier.id));
  return { progress: { score, highWater }, delta, unlocked };
}
