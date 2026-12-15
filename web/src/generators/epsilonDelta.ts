import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, buildProblem, linearExpr } from "./format";
import { type Band, yesNo } from "./support";

const TIER = "calculus" as const;
const YES = "Enter yes (y) or no (n).";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function gcd(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a || 1;
}

function rational(numerator: number, denominator: number): { value: number; text: string; integer: boolean } {
  const divisor = gcd(numerator, denominator);
  const num = numerator / divisor;
  const den = denominator / divisor;
  if (den === 1) return { value: num, text: String(num), integer: true };
  if (den === -1) return { value: -num, text: String(-num), integer: true };
  const negative = num * den < 0;
  return { value: num / den, text: `${negative ? "-" : ""}${Math.abs(num)}/${Math.abs(den)}`, integer: false };
}

function linear(rng: Rng, fractional: boolean): { slope: number; point: number; intercept: number; limit: number; epsNum: number; epsDen: number } {
  const slope = fractional ? rng.pick([2, 3, 4, -2, -3]) : rng.pick([1, 2, -1, -2]);
  const point = rng.int(1, 5);
  const intercept = rng.int(-3, 3);
  const scale = Math.abs(slope);
  const epsDen = fractional ? rng.int(2, 5) : 1;
  const epsNum = fractional ? 1 : scale * rng.int(1, 4);
  return { slope, point, intercept, limit: slope * point + intercept, epsNum, epsDen };
}

function lineText(slope: number, intercept: number, point: number, limit: number, epsilon: string): string {
  return `Epsilon. Let f(x) = ${linearExpr(slope, intercept)}. As x approaches ${point}, the limit is ${limit}. The slope is ${slope}. Epsilon is ${epsilon}.`;
}

function numeric(result: { value: number; text: string; integer: boolean }, given: number[], tex: string, prompt: string): Problem {
  return ask({
    prompt,
    answer: result.value,
    formatHint: result.integer ? HINT_INT : HINT_FRAC,
    accept: result.integer ? undefined : [result.text],
    given,
    tex,
  });
}

function largest(rng: Rng, fractional: boolean): Problem {
  const row = linear(rng, fractional);
  const scale = Math.abs(row.slope);
  const epsilon = rational(row.epsNum, row.epsDen);
  const delta = rational(row.epsNum, row.epsDen * scale);
  return numeric(
    delta,
    [row.slope, row.point, row.epsNum, row.epsDen],
    "\\delta = ?",
    `${lineText(row.slope, row.intercept, row.point, row.limit, epsilon.text)} What is the largest delta?`,
  );
}

function half(rng: Rng): Problem {
  const row = linear(rng, true);
  const scale = Math.abs(row.slope);
  const epsilon = rational(row.epsNum, row.epsDen);
  const delta = rational(row.epsNum, row.epsDen * 2 * scale);
  return numeric(
    delta,
    [row.slope, row.point, row.epsNum, row.epsDen],
    "\\delta = ?",
    `${lineText(row.slope, row.intercept, row.point, row.limit, epsilon.text)} A delta that works is epsilon divided by twice the absolute slope. What is that delta?`,
  );
}

function verify(rng: Rng, fractional: boolean): Problem {
  const row = linear(rng, fractional);
  const scale = Math.abs(row.slope);
  const epsilon = rational(row.epsNum, row.epsDen);
  const works = rng.next() < 0.5;
  const candidate = works
    ? rational(row.epsNum, row.epsDen * scale)
    : rational(row.epsNum + row.epsDen * scale, row.epsDen * scale);
  return ask({
    prompt: `${lineText(row.slope, row.intercept, row.point, row.limit, epsilon.text)} The candidate delta is ${candidate.text}. Does this delta work?`,
    answer: [],
    formatHint: YES,
    choice: yesNo(works ? "yes" : "no"),
    given: [row.slope, row.epsNum, row.epsDen, works ? 1 : 0],
    tex: "\\text{Does this delta work?}",
  });
}

function quadratic(rng: Rng): Problem {
  const center = rng.int(1, 4);
  const bound = 2 * center + 1;
  const epsDen = rng.next() < 0.5 ? 1 : rng.int(2, 4);
  const epsNum = rng.int(1, bound + 1);
  const epsilon = rational(epsNum, epsDen);
  const fits = epsNum >= epsDen * bound;
  const delta = fits ? { value: 1, text: "1", integer: true } : rational(epsNum, epsDen * bound);
  return numeric(
    delta,
    [center, bound, epsNum, epsDen],
    "\\delta = ?",
    `Epsilon. Let f(x) = x^2. As x approaches ${center}, the limit is ${center * center}. The bound on the other factor is ${bound}. Epsilon is ${epsilon.text}. Delta is the minimum of 1 and epsilon divided by that bound. What is that delta?`,
  );
}

function sequence(rng: Rng): Problem {
  const coefficient = rng.int(1, 5);
  const parts = rng.int(2, 6);
  return ask({
    prompt: `Epsilon. The sequence terms are ${coefficient}/n and the limit is 0. Epsilon is 1/${parts}. What is the smallest integer N such that the absolute value of a term is less than epsilon for every n > N?`,
    answer: coefficient * parts,
    formatHint: HINT_INT,
    given: [coefficient, parts],
    tex: "N = ?",
  });
}

export function makeEpsilonDelta(rng: Rng, band: Band): Problem {
  if (band === "early") return rng.next() < 0.5 ? largest(rng, false) : verify(rng, false);
  if (band === "mid") {
    const topic = rng.int(0, 2);
    if (topic === 0) return half(rng);
    if (topic === 1) return largest(rng, true);
    return verify(rng, true);
  }
  return rng.next() < 0.5 ? quadratic(rng) : sequence(rng);
}
