import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import { bandFor } from "./support";

const TIER = "combinatorics" as const;

export function factorial(n: number): number {
  let value = 1;
  for (let i = 2; i <= n; i += 1) value *= i;
  return value;
}

export function permutations(n: number, k: number): number {
  let value = 1;
  for (let i = 0; i < k; i += 1) value *= n - i;
  return value;
}

export function combinations(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  const small = Math.min(k, n - k);
  let value = 1;
  for (let i = 1; i <= small; i += 1) value = Math.floor((value * (n - small + i)) / i);
  return value;
}

/** Smallest flock that puts at least `atLeast` pigeons in one of `holes` holes. */
export function pigeonhole(atLeast: number, holes: number): number {
  return (atLeast - 1) * holes + 1;
}

function ask(problem: Omit<Problem, "tierId" | "tolerance">): Problem {
  return buildProblem({ ...problem, tolerance: 0, tierId: TIER });
}

function factorialProblem(rng: Rng): Problem {
  const n = rng.int(3, 8);
  return ask({
    prompt: `Factorial. What is ${n}!?`,
    answer: factorial(n),
    formatHint: HINT_INT,
    given: [n],
    tex: `${n}! = ?`,
  });
}

function permutationProblem(rng: Rng): Problem {
  const n = rng.int(4, 9);
  const k = rng.int(2, Math.min(4, n));
  return ask({
    prompt: `Permutations. How many ordered arrangements of ${k} items can you make from ${n}?`,
    answer: permutations(n, k),
    formatHint: HINT_INT,
    given: [n, k],
    tex: `P(${n}, ${k}) = ?`,
  });
}

function combinationProblem(rng: Rng): Problem {
  const n = rng.int(5, 12);
  const k = rng.int(2, Math.min(5, n - 1));
  return ask({
    prompt: `Combinations. How many ways can you choose ${k} items from ${n}?`,
    answer: combinations(n, k),
    formatHint: HINT_INT,
    given: [n, k],
    tex: `\\binom{${n}}{${k}} = ?`,
  });
}

function pigeonholeProblem(rng: Rng): Problem {
  const atLeast = rng.int(2, 6);
  const holes = rng.int(2, 9);
  return ask({
    prompt: `Pigeonhole. What is the smallest number of pigeons that guarantees at least ${atLeast} share one of ${holes} holes?`,
    answer: pigeonhole(atLeast, holes),
    formatHint: HINT_INT,
    given: [atLeast, holes],
    tex: `\\text{at least } ${atLeast} \\text{ in one of } ${holes} \\text{ holes} = ?`,
  });
}

export function makeCombinatorics(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([factorialProblem, permutationProblem])(rng);
  if (band === "mid") return combinationProblem(rng);
  return pigeonholeProblem(rng);
}
