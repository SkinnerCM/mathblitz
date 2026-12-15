import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import { bandFor } from "./support";

const TIER = "discrete-math" as const;

export function unionSize(left: number, right: number, both: number): number {
  return left + right - both;
}

export function differenceSize(left: number, both: number): number {
  return left - both;
}

export function powerSize(n: number): number {
  return 2 ** n;
}

export function completeEdges(n: number): number {
  return (n * (n - 1)) / 2;
}

export function edgeCount(degrees: readonly number[]): number {
  return degrees.reduce((sum, degree) => sum + degree, 0) / 2;
}

export function modAdd(left: number, right: number, modulus: number): number {
  return (left + right) % modulus;
}

export function modMul(left: number, right: number, modulus: number): number {
  return (left * right) % modulus;
}

function ask(problem: Omit<Problem, "tierId" | "tolerance">): Problem {
  return buildProblem({ ...problem, tolerance: 0, tierId: TIER });
}

function listAnd(values: readonly number[]): string {
  if (values.length <= 1) return String(values[0] ?? "");
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, and ${values[values.length - 1]}`;
}

function unionProblem(rng: Rng): Problem {
  const left = rng.int(4, 18);
  const right = rng.int(4, 18);
  const both = rng.int(0, Math.min(left, right));
  return ask({
    prompt: `Set union. |A| = ${left}, |B| = ${right}, and |A ∩ B| = ${both}. What is |A ∪ B|?`,
    answer: unionSize(left, right, both),
    formatHint: HINT_INT,
    given: [left, right, both],
    tex: `|A| = ${left},\\ |B| = ${right},\\ |A \\cap B| = ${both}\n|A \\cup B| = ?`,
  });
}

function differenceProblem(rng: Rng): Problem {
  const left = rng.int(5, 20);
  const both = rng.int(0, left);
  return ask({
    prompt: `Set difference. |A| = ${left} and |A ∩ B| = ${both}. How many elements are in A but not in B?`,
    answer: differenceSize(left, both),
    formatHint: HINT_INT,
    given: [left, both],
    tex: `|A| = ${left},\\ |A \\cap B| = ${both}\n|A \\setminus B| = ?`,
  });
}

function powerProblem(rng: Rng): Problem {
  const n = rng.int(2, 8);
  return ask({
    prompt: `Power set. A set has ${n} elements. How many subsets does it have?`,
    answer: powerSize(n),
    formatHint: HINT_INT,
    given: [n],
    tex: `|\\mathcal{P}(A)| = 2^{${n}} = ?`,
  });
}

function completeProblem(rng: Rng): Problem {
  const n = rng.int(3, 12);
  return ask({
    prompt: `Complete graph. How many edges does the complete graph on ${n} vertices have?`,
    answer: completeEdges(n),
    formatHint: HINT_INT,
    given: [n],
    tex: `|E(K_{${n}})| = ?`,
  });
}

/** Degrees of a random simple graph, so the handshaking sum is even and realisable. */
function degreeList(rng: Rng): number[] {
  const count = rng.int(3, 6);
  const degrees = Array.from({ length: count }, () => 0);
  for (let left = 0; left < count; left += 1) {
    for (let right = left + 1; right < count; right += 1) {
      if (rng.int(0, 1) === 1) {
        degrees[left] += 1;
        degrees[right] += 1;
      }
    }
  }
  return degrees;
}

function handshakingProblem(rng: Rng): Problem {
  const degrees = degreeList(rng);
  return ask({
    prompt: `Handshaking. The vertex degrees are ${listAnd(degrees)}. How many edges does the graph have?`,
    answer: edgeCount(degrees),
    formatHint: HINT_INT,
    given: degrees,
    tex: `\\deg = (${degrees.join(", ")}),\\quad |E| = ?`,
  });
}

function modSumProblem(rng: Rng): Problem {
  const modulus = rng.int(2, 12);
  const left = rng.int(0, 30);
  const right = rng.int(0, 30);
  return ask({
    prompt: `Mod sum. What is (${left} + ${right}) mod ${modulus}?`,
    answer: modAdd(left, right, modulus),
    formatHint: HINT_INT,
    given: [left, right, modulus],
    tex: `(${left} + ${right}) \\bmod ${modulus} = ?`,
  });
}

function modProductProblem(rng: Rng): Problem {
  const modulus = rng.int(2, 12);
  const left = rng.int(0, 20);
  const right = rng.int(0, 20);
  return ask({
    prompt: `Mod product. What is (${left} * ${right}) mod ${modulus}?`,
    answer: modMul(left, right, modulus),
    formatHint: HINT_INT,
    given: [left, right, modulus],
    tex: `(${left} \\cdot ${right}) \\bmod ${modulus} = ?`,
  });
}

function booleanAnd(rng: Rng): Problem {
  const left = rng.int(0, 1);
  const right = rng.int(0, 1);
  return ask({
    prompt: `Boolean AND. p = ${left} and q = ${right}. What is p AND q, with true as 1 and false as 0?`,
    answer: left & right,
    formatHint: HINT_INT,
    given: [left, right],
    tex: `p = ${left},\\ q = ${right},\\ p \\wedge q = ?`,
  });
}

function booleanOr(rng: Rng): Problem {
  const left = rng.int(0, 1);
  const right = rng.int(0, 1);
  return ask({
    prompt: `Boolean OR. p = ${left} and q = ${right}. What is p OR q, with true as 1 and false as 0?`,
    answer: left | right,
    formatHint: HINT_INT,
    given: [left, right],
    tex: `p = ${left},\\ q = ${right},\\ p \\vee q = ?`,
  });
}

function booleanNot(rng: Rng): Problem {
  const value = rng.int(0, 1);
  return ask({
    prompt: `Boolean NOT. p = ${value}. What is NOT p, with true as 1 and false as 0?`,
    answer: 1 - value,
    formatHint: HINT_INT,
    given: [value],
    tex: `p = ${value},\\ \\neg p = ?`,
  });
}

export function makeDiscreteMath(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([unionProblem, differenceProblem, powerProblem])(rng);
  if (band === "mid") return rng.pick([completeProblem, handshakingProblem])(rng);
  return rng.pick([modSumProblem, modProductProblem, booleanAnd, booleanOr, booleanNot])(rng);
}
