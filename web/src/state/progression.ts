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
  { id: "number-foundations", level: 2, title: "Number Foundations", summary: "Repeating decimals, factor lists, greatest common factors, and least common multiples." },
  { id: "number-sets", level: 3, title: "Number Sets", summary: "Classifying numbers as natural, whole, integer, rational, irrational, real, or complex." },
  { id: "roots", level: 4, title: "Roots & Exponents", summary: "Square roots, cube roots, integer and negative powers, rational exponents, and simplified radicals." },
  { id: "pre-algebra", level: 5, title: "Pre-algebra", summary: "Evaluate, combine like terms, and one-step equations." },
  { id: "algebra-1", level: 6, title: "Algebra 1", summary: "Linear equations, slope, function values, and systems of lines." },
  { id: "algebra-2", level: 7, title: "Algebra 2", summary: "Quadratics, vertices and intercepts, logarithms, exponent rules, the remainder theorem, and nonlinear systems." },
  { id: "geometry", level: 8, title: "Geometry", summary: "Area, perimeter, circles, right triangles, and angles formed by a transversal." },
  { id: "trigonometry", level: 9, title: "Trigonometry", summary: "Special angles, sine waves, identities, triangle side laws, and trig equations." },
  { id: "precalculus", level: 10, title: "Pre-calculus", summary: "Sequences, composition, average rate of change, complex numbers, and conic sections." },
  { id: "discrete-math", level: 11, title: "Discrete Math", summary: "Sets, graph degree, modular arithmetic, and Boolean values." },
  { id: "combinatorics", level: 12, title: "Combinatorics", summary: "Permutations, combinations, binomial coefficients, and the pigeonhole principle." },
  { id: "calculus", level: 13, title: "Calculus", summary: "Derivatives, integrals, the fundamental theorem, trigonometric substitution, u-substitution, integration by parts, epsilon-delta limits, series, continuity, even and odd symmetry, related rates, optimization, concavity, and increasing and decreasing intervals." },
  { id: "linear-algebra", level: 14, title: "Linear Algebra", summary: "Matrices, determinants, vectors, singular values, orthogonal matrices, and projections." },
  { id: "multivariable", level: 15, title: "Multivariable Calculus", summary: "Partial derivatives, gradients, limits, and multiple integrals." },
  { id: "vector-calculus", level: 16, title: "Vector Calculus", summary: "Normals, divergence, curl, and line integrals." },
  { id: "differential-geometry", level: 17, title: "Differential Geometry", summary: "Curvature, plane tangent and normal vectors, and the Frenet frame." },
  { id: "differential-equations", level: 18, title: "Differential Equations", summary: "First-order ODEs, characteristic roots, slope fields, and Fourier coefficients, values, frequencies, Parseval averages, and sine or cosine symmetry." },
  { id: "complex-analysis", level: 19, title: "Complex Analysis", summary: "Complex arithmetic, modulus, conjugates, De Moivre, and contour integrals." },
  { id: "probability", level: 20, title: "Probability", summary: "Counting, conditional probability, and expectation." },
  { id: "intermediate-linear-algebra", level: 21, title: "Intermediate Linear Algebra", summary: "Orthogonal complements, Gram-Schmidt, rank-nullity, and the spectral theorem." },
  { id: "convex-optimization", level: 22, title: "Convex Optimization", summary: "Convexity, gradient steps, and simple constraints." },
  { id: "statistics", level: 23, title: "Statistics", summary: "Standard errors, intervals, hypothesis tests, degrees of freedom, correlation, and regression." },
  { id: "stochastic-processes", level: 24, title: "Stochastic Processes", summary: "Transition probabilities, steady states, absorption times, random walks, Poisson counts, and martingale checks." },
  { id: "tensors", level: 25, title: "Tensors", summary: "Order, outer products, contraction, and Kronecker products." },
  { id: "tensor-calculus", level: 26, title: "Tensor Calculus", summary: "Covariant derivatives, Christoffel symbols, Ricci scalars, index raising and lowering, and the divergence theorem." },
  { id: "matrix-calculus", level: 27, title: "Matrix Calculus", summary: "Gradients, Jacobians, and derivatives of det and trace." },
  { id: "point-set-topology", level: 28, title: "Point-set Topology", summary: "Open sets, continuity, connectedness, and compactness." },
  { id: "general-topology", level: 29, title: "General Topology", summary: "Separation axioms, finer and coarser topologies, products, maps, bases, and subbases on finite spaces." },
  { id: "differential-topology", level: 30, title: "Differential Topology", summary: "Tangent vectors, Hessian critical points, height functions, regularity, degree, and zeros of vector fields." },
  { id: "abstract-algebra-groups", level: 31, title: "Abstract Algebra: Groups", summary: "Cayley tables, orders, cosets, small symmetric groups, rings, and fields." },
  { id: "algebraic-geometry", level: 32, title: "Algebraic Geometry", summary: "Points on curves, degree, ideal membership, Bezout counts, and singular points." },
  { id: "quantum-mechanics", level: 33, title: "Quantum Mechanics", summary: "State norms and probabilities, Pauli commutators, expectation values, energy eigenvalues, simple time evolution, and two-spin states." },
  { id: "algebraic-topology", level: 34, title: "Algebraic Topology", summary: "Homology Betti numbers and torsion, Euler characteristic, boundary image and kernel ranks, free fundamental-group rank, Jones values, and covering-sheet counts." },
  { id: "real-analysis", level: 35, title: "Real Analysis", summary: "Countability of the integers, rationals, and algebraic numbers, diagonal listings, bijections, power sets, and equinumerous finite sets." },
  { id: "partial-differential-equations", level: 36, title: "Partial Differential Equations", summary: "Classification, Laplace sine coefficients, heat decay, wave frequencies, and separation constants." },
];

/** Arithmetic stays at 100. Each later topic is worth double the one before it. */
export function pointsFor(level: number): number {
  const step = Math.min(TOPIC_BASE.length, Math.max(1, Math.round(level)));
  return SCORE_STEP * 2 ** (step - 1);
}

/**
 * Correct answers required on this topic before the next one may open.
 * Arithmetic asks for fifty. Roots & Exponents asks for six, and each topic
 * after that asks for two more than the last.
 */
export function clearsToAdvance(level: number): number {
  const step = Math.min(TOPIC_BASE.length - 1, Math.max(1, Math.round(level)));
  if (step === 1) return 50;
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

/** True when any topic later in the curriculum already has a solve. */
function laterSolved(progress: Progress, tier: Tier): boolean {
  return TIERS.some((other) => other.level > tier.level && solvedCount(progress, other.id) > 0);
}

/** The previous topic's advance gate: a full clear, or any solve on a later topic. */
function gateCleared(progress: Progress, tier: Tier): boolean {
  return solvedCount(progress, tier.id) >= clearsToAdvance(tier.level) || laterSolved(progress, tier);
}

/**
 * Tier 1 is always open.
 * A topic opens at once when it has a solve, or when any later topic does.
 * Otherwise the previous topic must be open, its advance gate must be met, and the score bar must be reached.
 */
export function tierIsOpen(progress: Progress, tier: Tier): boolean {
  if (tier.level === 1) return true;
  if (solvedCount(progress, tier.id) > 0 || laterSolved(progress, tier)) return true;
  const prev = TIERS[tier.level - 2];
  if (!prev || !tierIsOpen(progress, prev)) return false;
  return gateCleared(progress, prev) && scoreOf(progress.highWater) >= tier.minScore;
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
